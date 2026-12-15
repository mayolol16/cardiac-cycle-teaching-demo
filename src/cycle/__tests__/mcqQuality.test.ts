import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const TARGET_FILES = [
  'src/modules/CycleOrientationModule.tsx',
  'src/cycle/catalog.ts',
  'src/cycle/murmursData.ts',
  'src/cycle/step1Physiology.ts',
];

const ALLOWED_ACRO_CAPS = new Set(['ESPVR', 'EDPVR', 'LVEDP', 'SERCA', 'NSAID', 'HFREF', 'HFPEF', 'LVOTO']);

function extractMcqBlocks(fileRel: string): Array<{ file: string; line: number; key: string; choices: string[] }> {
  const full = path.resolve(__dirname, '../../..', fileRel);
  const txt = fs.readFileSync(full, 'utf8');
  const re =
    /(exploreChoices|effectChoices|compChoices|effectCurveChoices|compMechanismChoices|choices):\s*\[([\s\S]*?)\]/g;
  const blocks: Array<{ file: string; line: number; key: string; choices: string[] }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(txt)) !== null) {
    const body = m[2];
    const items: string[] = [];
    const strRe = /(['"])((?:\\.|(?!\1).)*)\1/g;
    let sm: RegExpExecArray | null;
    while ((sm = strRe.exec(body)) !== null) items.push(sm[2]);
    if (items.length !== 4) continue;
    blocks.push({
      file: fileRel,
      line: txt.slice(0, m.index).split('\n').length,
      key: m[1],
      choices: items,
    });
  }
  return blocks;
}

describe('MCQ Psychometric Parity & Zero Shape-Giveaway Audit', () => {
  it('enforces balanced length, zero unique shape punctuation, and zero ALL-CAPS giveaways across all MCQ banks', () => {
    const allBlocks = TARGET_FILES.flatMap(extractMcqBlocks);
    expect(allBlocks.length).toBeGreaterThanOrEqual(80);

    const violations: string[] = [];

    for (const b of allBlocks) {
      const label = `${b.file}:${b.line} [${b.key}]`;
      if (new Set(b.choices).size !== 4) {
        violations.push(`${label} duplicate choices`);
      }

      const lens = b.choices.map((c) => c.length);
      const minL = Math.min(...lens);
      const maxL = Math.max(...lens);
      if (maxL > 35 && maxL / Math.max(1, minL) > 1.32) {
        violations.push(`${label} length ratio ${(maxL / minL).toFixed(2)} (${JSON.stringify(lens)})`);
      }
      if (maxL <= 35 && maxL - minL > 12) {
        violations.push(`${label} short choice spread ${maxL - minL} (${JSON.stringify(lens)})`);
      }

      for (const c of b.choices) {
        const capsWords = c.match(/\b[A-Z]{5,}\b/g) ?? [];
        for (const w of capsWords) {
          if (!ALLOWED_ACRO_CAPS.has(w)) {
            violations.push(`${label} non-acronym ALL-CAPS "${w}"`);
          }
        }
        if (/\b(entirely|wildly|effortlessly|infinitely|deletes)\b/i.test(c)) {
          violations.push(`${label} giveaway absolute word in "${c}"`);
        }
      }

      const shapeChecks: Array<[string, RegExp]> = [
        ['parens', /[()]/],
        ['arrow', /[→↑↓↔]/],
        ['emdash', /—/],
        ['colon', /:/],
        ['semicolon', /;/],
      ];
      for (const [name, rx] of shapeChecks) {
        const hits = b.choices.filter((c) => rx.test(c)).length;
        if (hits === 1) {
          violations.push(`${label} unique ${name} in only 1 choice`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
