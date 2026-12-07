// The designer's mark in the poster's lower-right corner: "Designed by …" with the
// name in a hand-written face, and an optional small seal.
//  - Chinese/Japanese/Korean names get a square seal carved with the name, read
//    top-to-bottom, right-to-left, padded to four characters the way seals are
//    (张三之印, 段云逸印; Hangul 홍길동인). Its face is regular script (楷书).
//  - Other names get a round monogram with the initials (e.g. "CK").
// The seal takes the poster's accent colour unless cinnabar red is chosen.

import type { ResolvedStyle, SealColor } from './config';
import type { Layout } from './layout';
import { posterWords, type Lang } from '../i18n';

const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]/;
const HAN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const HANGUL = /[\uac00-\ud7af]/;
const f2 = (v: number) => Math.round(v * 100) / 100;
const CINNABAR = '#b23a2b';
const SCRIPT = "'Pinyon Script', 'Cormorant Garamond', 'Noto Serif SC', serif";

/** Regular-script (楷书) web font for the seal and the CJK signature, per poster language. */
export function sealFont(lang: Lang): string {
  if (lang === 'zh-Hant') return 'LXGW WenKai TC';
  if (lang === 'ja') return 'Klee One';
  if (lang === 'ko') return 'Gowun Batang';
  return 'Ma Shan Zheng';
}
/** Google Fonts family spec for `sealFont`. */
const SEAL_SPECS: Record<string, string> = {
  'LXGW WenKai TC': 'LXGW+WenKai+TC:wght@400',
  'Klee One': 'Klee+One:wght@600',
  'Gowun Batang': 'Gowun+Batang:wght@700',
  'Ma Shan Zheng': 'Ma+Shan+Zheng',
};
export const sealFontSpec = (lang: Lang): string => SEAL_SPECS[sealFont(lang)] ?? 'Ma+Shan+Zheng';

/**
 * The characters a seal carries. Seals read as four characters, so short names are
 * padded: 1 → X印, 2 → XX之印, 3 → XXX印 (Hangul: XXX인). Kana and mixed names are
 * carved as written.
 */
export function sealText(name: string): string[] {
  const chars = Array.from(name.replace(/\s+/g, '')).filter((c) => CJK.test(c));
  const allHan = chars.every((c) => HAN.test(c));
  const allHangul = chars.every((c) => HANGUL.test(c));
  if (allHan && chars.length === 1) return [...chars, '印'];
  if (allHan && chars.length === 2) return [...chars, '之', '印'];
  if (allHan && chars.length === 3) return [...chars, '印'];
  if (allHangul && chars.length === 3) return [...chars, '인'];
  return chars.slice(0, 4);
}

/** Initials for a Latin monogram: first letters of the first and last words. */
export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = Array.from(words[0] ?? '')[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}

/** Seal characters laid out right column first, top to bottom. */
function sealChars(name: string): { ch: string; x: number; y: number; size: number }[] {
  const chars = sealText(name);
  const s = 34;
  if (chars.length === 1) return [{ ch: chars[0], x: 0, y: 0, size: s * 0.72 }];
  if (chars.length === 2) return chars.map((ch, i) => ({ ch, x: 0, y: (i - 0.5) * s * 0.44, size: s * 0.4 }));
  const pos = [
    [0.22, -0.22],
    [0.22, 0.22],
    [-0.22, -0.22],
    [-0.22, 0.22],
  ];
  return chars.map((ch, i) => ({ ch, x: pos[i][0] * s, y: pos[i][1] * s, size: s * 0.4 }));
}

export function Signature({ name, seal, sealColor, sealPaths, L, rs, lang }: {
  name: string;
  seal: boolean;
  sealColor: SealColor;
  /** Seal-script outlines for `sealText(name)`; regular script is used when absent. */
  sealPaths?: string[] | null;
  L: Layout;
  rs: ResolvedStyle;
  lang: Lang;
}) {
  const n = name.trim();
  if (!n) return null;
  const c = rs.palette;
  const [before, after] = posterWords(lang).designedBy.split('{{name}}');
  const cjkName = CJK.test(n);
  const kai = `'${sealFont(lang)}', 'Ma Shan Zheng', 'Noto Serif SC', serif`;
  const ink = sealColor === 'cinnabar' ? CINNABAR : c.accent;
  // Rough rendered width of the name, to place the hairline flourish before it.
  const nameW = cjkName ? Array.from(n).length * 19 : n.length * 22 * 0.52;

  const sx = L.W - L.inset - 60; // seal centre
  const sy = L.H - L.inset - 58;
  const tx = seal ? sx - 26 : sx + 14; // text right edge
  const label = before.trim() || after.trim();
  const labelFirst = !!before.trim(); // "Designed by NAME" (label above) vs "NAME 设计" (label below)

  return (
    <g>
      <path d={`M${f2(tx - nameW - 66)} ${sy + 6}H${f2(tx - nameW - 12)}`} stroke={c.accent} strokeWidth={rs.stroke(0.5)} opacity={0.5} />
      <text
        x={tx}
        y={labelFirst ? sy - 9 : sy + 27}
        textAnchor="end"
        fontFamily="'Jost', 'Noto Sans SC', sans-serif"
        fontSize={rs.type(7)}
        letterSpacing={2.4}
        fill={c.ink}
        opacity={0.65}
      >
        {label.toLocaleUpperCase()}
      </text>
      <text
        x={tx}
        y={sy + 12}
        textAnchor="end"
        fontFamily={cjkName ? kai : SCRIPT}
        fontSize={rs.type(cjkName ? 18 : 22)}
        letterSpacing={cjkName ? 2 : 0.3}
        fill={c.accent}
      >
        {n}
      </text>
      {seal &&
        (cjkName ? (
          // Fine-line seal (朱文): thin border and strokes in the seal colour.
          <g transform={`translate(${sx} ${sy})`}>
            <rect x={-14} y={-14} width={28} height={28} rx={1.6} fill={ink} fillOpacity={0.07} stroke={ink} strokeWidth={rs.stroke(1)} />
            <rect x={-11.8} y={-11.8} width={23.6} height={23.6} fill="none" stroke={ink} strokeWidth={rs.stroke(0.4)} opacity={0.55} />
            {sealPaths && sealPaths.length === sealText(n).length ? (
              // Small seal script (崇羲篆體), drawn as outlines.
              <g fill={ink}>
                {sealChars(n).map((g, i) => (
                  <path key={i} d={sealPaths[i]} transform={`translate(${f2(g.x * 0.78)} ${f2(g.y * 0.78)}) scale(${f2((g.size * 1.12) / 100)})`} />
                ))}
              </g>
            ) : (
              <g fill={ink} fontFamily={kai} textAnchor="middle">
                {sealChars(n).map((g, i) => (
                  <text key={i} x={f2(g.x * 0.78)} y={f2(g.y * 0.78)} dy="0.36em" fontSize={f2(g.size * 0.82)}>
                    {g.ch}
                  </text>
                ))}
              </g>
            )}
          </g>
        ) : (
          <g transform={`translate(${sx} ${sy})`}>
            <circle r={15} fill="none" stroke={ink} strokeWidth={rs.stroke(0.7)} />
            <circle r={12.5} fill="none" stroke={ink} strokeWidth={rs.stroke(0.4)} strokeDasharray="0.6 2" strokeLinecap="round" opacity={0.8} />
            <text y={1} dy="0.33em" textAnchor="middle" fontFamily={SCRIPT} fontSize={monogram(n).length > 1 ? 11.5 : 17} letterSpacing={-0.3} fill={ink}>
              {monogram(n)}
            </text>
          </g>
        ))}
    </g>
  );
}
