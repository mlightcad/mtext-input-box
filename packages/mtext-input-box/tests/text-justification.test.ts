import { beforeAll, describe, expect, test, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@mlightcad/text-box-cursor', () => {
  class TextBoxCursor {}
  class CursorRenderer {}
  class ThreeJsRendererAdapter {}
  return {
    TextBoxCursor,
    CursorRenderer,
    ThreeJsRendererAdapter
  };
});

vi.mock('@mlightcad/mtext-parser', () => {
  class MTextContext {}
  return {
    MTextContext,
    MTextColor: class MTextColor {
      constructor(public aci = 256) {}
    },
    MTextLineAlignment: {
      TOP: 1,
      MIDDLE: 2,
      BOTTOM: 3
    },
    MTextParagraphAlignment: {
      DEFAULT: 0,
      LEFT: 1,
      RIGHT: 2,
      CENTER: 3
    }
  };
});

vi.mock('@mlightcad/mtext-renderer', () => {
  class UnifiedRenderer {}
  return {
    getColorByIndex: () => 0xffffff,
    UnifiedRenderer,
    MTextAttachmentPoint: {
      TopLeft: 1,
      TopCenter: 2,
      TopRight: 3,
      MiddleLeft: 4,
      MiddleCenter: 5,
      MiddleRight: 6,
      BottomLeft: 7,
      BottomCenter: 8,
      BottomRight: 9,
      BaselineLeft: 10,
      BaselineCenter: 11,
      BaselineRight: 12,
      BaselineMid: 21
    },
    MTextFlowDirection: { LEFT_TO_RIGHT: 1, BOTTOM_TO_TOP: 2 },
    MTextLineSpacingStyle: { AtLeast: 1, Exact: 2 },
    LINE_SPACING_SCALE_FACTOR: 5,
    resolveMTextWrapWidth: ({ width }: { width: number }) => width,
    estimateMTextWrapWidth: (_text: string, height: number) => Math.max(1, height * 1.5)
  };
});

let MTextInputBox: any;

beforeAll(async () => {
  ({ MTextInputBox } = await import('../src/viewer/viewer'));
});

function createMTextDataFake(overrides: Record<string, unknown> = {}) {
  return {
    mtextString: 'AV',
    declaredWidth: 0,
    defaultTextStyle: { fixedTextHeight: 24, widthFactor: 1 },
    position: new THREE.Vector3(0, 0, 0),
    editorAttachmentPoint: 21,
    editorTextJustification: false,
    editorDrawingDirection: 2,
    editorDirectionVector: undefined,
    editorRotation: 0,
    editorLineSpaceFactor: null,
    editorLineSpaceStyle: null,
    ...overrides
  };
}

describe('TEXT justification and BaselineMid attachment', () => {
  test('createMTextData omits textJustification for ordinary MTEXT', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const data = proto.createMTextData.call(
      createMTextDataFake({
        declaredWidth: 120,
        editorAttachmentPoint: 1,
        editorDrawingDirection: 1
      })
    ) as { textJustification?: boolean; attachmentPoint?: number };

    expect(data.textJustification).toBeUndefined();
    expect(data.attachmentPoint).toBe(1);
  });

  test('createMTextData forwards textJustification for single-line TEXT', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const data = proto.createMTextData.call(
      createMTextDataFake({ editorTextJustification: true })
    ) as { textJustification?: boolean; attachmentPoint?: number; width?: number };

    expect(data.textJustification).toBe(true);
    expect(data.attachmentPoint).toBe(21);
    expect(data.width).toBe(0);
  });

  test('fallback layout centers BaselineMid on the insertion point', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: any[]) => any>;
    const createFallbackCharBoxes = proto.createFallbackCharBoxes as (this: any) => {
      containerBox: { x: number; y: number; width: number; height: number };
      charBoxes: Array<{ x: number; y: number; width: number; height: number }>;
    };
    const context = {
      width: 120,
      declaredWidth: 120,
      editorAttachmentPoint: 21,
      currentFormat: { fontSize: 10 },
      enableWordWrap: true,
      getChars: () => ['A'],
      getFallbackLineAdvance: () => 15,
      attachmentVerticalOffsetForLocalBox: proto.attachmentVerticalOffsetForLocalBox
    };

    const result = createFallbackCharBoxes.call(context);

    expect(result.containerBox).toEqual({ x: -60, y: -7.5, width: 120, height: 15 });
    expect(result.charBoxes[0]).toMatchObject({ x: -60, y: 0, height: 15 });
  });

  test('BaselineMid anchors to the layout-box midpoint', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: any[]) => any>;
    const computeAttachmentAnchorOnBounds = proto.computeAttachmentAnchorOnBounds as (
      this: any,
      left: number,
      right: number,
      bottom: number,
      top: number,
      point: number
    ) => THREE.Vector3;
    const context = { position: new THREE.Vector3(0, 0, 3) };

    const anchor = computeAttachmentAnchorOnBounds.call(context, 10, 50, -8, 12, 21);

    expect(anchor.toArray()).toEqual([30, 2, 3]);
  });

  test('ribbon shows MC for BaselineMid while getMTextAttachmentPoint stays 21', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: any[]) => any>;
    const context = {
      editorAttachmentPoint: 21,
      attachmentPointToRibbonCode: proto.attachmentPointToRibbonCode
    };

    expect(proto.getAttachmentPointCode.call(context)).toBe('MC');
    expect(proto.getMTextAttachmentPoint.call(context)).toBe(21);
  });

  test('re-selecting the displayed MC code keeps BaselineMid', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: any[]) => any>;
    const context = {
      editorAttachmentPoint: 21,
      layoutContainer: { x: -60, y: -7.5, width: 120, height: 15 },
      position: new THREE.Vector3(0, 0, 0),
      cursorRenderer: { setViewTransform: vi.fn() },
      mapRibbonAttachmentCode: proto.mapRibbonAttachmentCode,
      attachmentPointToRibbonCode: proto.attachmentPointToRibbonCode,
      computeAttachmentAnchorOnBounds: proto.computeAttachmentAnchorOnBounds,
      relayout: vi.fn(),
      emit: vi.fn()
    };

    proto.setAttachmentPoint.call(context, 'MC');

    expect(context.editorAttachmentPoint).toBe(21);
    expect(context.relayout).not.toHaveBeenCalled();
    expect(context.emit).not.toHaveBeenCalled();
  });

  test('re-selecting the displayed BL code keeps BaselineLeft', () => {
    const proto = MTextInputBox.prototype as unknown as Record<string, (...args: any[]) => any>;
    const context = {
      editorAttachmentPoint: 10,
      layoutContainer: { x: 0, y: 0, width: 120, height: 15 },
      position: new THREE.Vector3(0, 0, 0),
      cursorRenderer: { setViewTransform: vi.fn() },
      mapRibbonAttachmentCode: proto.mapRibbonAttachmentCode,
      attachmentPointToRibbonCode: proto.attachmentPointToRibbonCode,
      computeAttachmentAnchorOnBounds: proto.computeAttachmentAnchorOnBounds,
      relayout: vi.fn(),
      emit: vi.fn()
    };

    proto.setAttachmentPoint.call(context, 'BL');

    expect(context.editorAttachmentPoint).toBe(10);
    expect(context.relayout).not.toHaveBeenCalled();
  });
});
