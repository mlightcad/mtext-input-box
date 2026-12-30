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
    MTextAttachmentPoint: { TopLeft: 1 },
    MTextFlowDirection: { LEFT_TO_RIGHT: 1 },
    LINE_SPACING_SCALE_FACTOR: 5,
    resolveMTextWrapWidth: ({ width }: { width: number }) => width,
    estimateMTextWrapWidth: (_text: string, height: number) =>
      Math.max(1, height * 1.5)
  };
});

let MTextInputBox: any;

beforeAll(async () => {
  ({ MTextInputBox } = await import('../src/viewer/viewer'));
});

describe('MTextInputBox mesh glyph output mode', () => {
  test('createMTextData requests merge so editor scene keeps Mesh children', () => {
    const proto = MTextInputBox.prototype as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    const fake = {
      mtextString: '技术要求',
      declaredWidth: 150,
      defaultTextStyle: { fixedTextHeight: 3.5, widthFactor: 0.667 },
      position: new THREE.Vector3(0, 0, 0),
      editorAttachmentPoint: 1,
      editorTextJustification: false,
      editorDrawingDirection: 1,
      editorDirectionVector: undefined,
      editorRotation: 0,
      editorLineSpaceFactor: 1.15,
      editorLineSpaceStyle: 1
    };
    const data = proto.createMTextData.call(fake) as {
      meshGlyphOutputMode?: string;
      collectCharBoxes?: boolean;
      width?: number;
    };
    expect(data.meshGlyphOutputMode).toBe('merge');
    expect(data.collectCharBoxes).toBe(true);
    expect(data.width).toBe(150);
  });
});
