import { describe, expect, it } from 'vitest';
import { MTextContext, MTextLineAlignment } from '@mlightcad/mtext-parser';
import { buildMTextFromAst, parseMTextToAst } from '../src/model/ast';
import { MTextDocument } from '../src/model/document';
import { contextToStyle } from '../src/model/style';

function styleBaseline(overrides: {
  font?: string;
  widthFactor?: number;
  oblique?: number;
  capHeight?: number;
}): MTextContext {
  const ctx = new MTextContext();
  ctx.fontFace.family = overrides.font ?? 'txt';
  ctx.fontFace.style = 'Regular';
  ctx.fontFace.weight = 400;
  ctx.capHeight = {
    value: overrides.capHeight ?? 3.5,
    isRelative: false
  };
  ctx.align = MTextLineAlignment.BOTTOM;
  ctx.widthFactor = {
    value: overrides.widthFactor ?? 0.7,
    isRelative: false
  };
  ctx.oblique = overrides.oblique ?? 0;
  return ctx;
}

describe('MTEXT serialize against TEXTSTYLE baseline', () => {
  it('does not emit inherited widthFactor/font/oblique as inline codes', () => {
    const baseline = styleBaseline({
      font: 'txt',
      widthFactor: 0.7,
      oblique: 15,
      capHeight: 3.5
    });
    const ast = parseMTextToAst('剪力墙身表', baseline);
    const serialized = buildMTextFromAst(ast, baseline);

    expect(serialized).toBe('剪力墙身表');
    expect(serialized).not.toMatch(/\\W/i);
    expect(serialized).not.toMatch(/\\f/i);
    expect(serialized).not.toMatch(/\\Q/i);
    expect(serialized).not.toMatch(/\\H/i);
  });

  it('still emits true inline widthFactor overrides relative to the baseline', () => {
    const baseline = styleBaseline({ widthFactor: 0.7, font: 'txt' });
    const ast = parseMTextToAst('{\\W0.5;窄}正常', baseline);
    const serialized = buildMTextFromAst(ast, baseline);

    expect(serialized).toMatch(/\\W0\.5/);
    // Trailing run that matches the TEXTSTYLE baseline stays bare.
    expect(serialized.endsWith('正常')).toBe(true);
  });

  it('round-trips plain CJK through MTextDocument without inventing \\W', () => {
    const baseline = styleBaseline({ widthFactor: 0.6669999957084656 });
    const doc = MTextDocument.fromMText('剪力墙身表', baseline);
    expect(doc.toMText(baseline)).toBe('剪力墙身表');
    // Without a baseline, inherited widthFactor is incorrectly treated as an override.
    expect(doc.toMText()).toMatch(/\\W/);
  });

  it('keeps baseline style equality helper aligned with contextToStyle', () => {
    const baseline = styleBaseline({ widthFactor: 0.8, font: 'isocp' });
    const style = contextToStyle(baseline);
    const ast = parseMTextToAst('AB', baseline);
    expect(ast.nodes).toHaveLength(2);
    expect(buildMTextFromAst(ast, style)).toBe('AB');
  });
});
