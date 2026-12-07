// The designer's mark in the poster's lower-right corner: a small seal beside a
// "Designed by …" line with the name in a script hand.
//  - Chinese/Japanese/Korean names get a square vermilion seal (印章) carved with
//    the name, read top-to-bottom, right-to-left, the way traditional seals are.
//  - Other names get a round wax-style monogram with the first letter.

import type { ResolvedStyle } from './config';
import type { Layout } from './layout';
import { posterWords, type Lang } from '../i18n';

const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]/;
const f2 = (v: number) => Math.round(v * 100) / 100;
const VERMILION = '#b53a2c';
const SCRIPT = "'Pinyon Script', 'Cormorant Garamond', 'Noto Serif SC', serif";

/** Up to four characters of a CJK name laid out as a seal: right column first, top to bottom. */
function sealChars(name: string): { ch: string; x: number; y: number; size: number }[] {
  let chars = Array.from(name.replace(/\s+/g, '')).filter((c) => CJK.test(c));
  if (chars.length === 3) chars = [...chars, '印'];
  chars = chars.slice(0, 4);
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

export function Signature({ name, seal, L, rs, lang, serifCjk }: { name: string; seal: boolean; L: Layout; rs: ResolvedStyle; lang: Lang; serifCjk: string }) {
  const n = name.trim();
  if (!n) return null;
  const c = rs.palette;
  const [before, after] = posterWords(lang).designedBy.split('{{name}}');
  const cjkName = CJK.test(n);
  // Rough rendered width of the name (script capitals are wide, so 0.5 em per Latin glyph).
  const nameW = cjkName ? Array.from(n).length * (15 + 3) : n.length * 22 * 0.52;

  const sx = L.W - L.inset - 60; // seal centre
  const sy = L.H - L.inset - 58;
  const tx = seal ? sx - 26 : sx + 14; // text right edge
  const label = (before.trim() || after.trim());
  const labelFirst = !!before.trim(); // "Designed by NAME" (label above) vs "NAME 设计" (label below)

  const nameText = (
    <text
      x={tx}
      y={sy + 12}
      textAnchor="end"
      fontFamily={cjkName ? `'${serifCjk}', 'Noto Serif SC', serif` : SCRIPT}
      fontSize={rs.type(cjkName ? 15 : 22)}
      letterSpacing={cjkName ? 3 : 0.3}
      fill={c.accent}
    >
      {n}
    </text>
  );
  const labelText = (
    <text x={tx} y={labelFirst ? sy - 9 : sy + 27} textAnchor="end" fontFamily="'Jost', 'Noto Sans SC', sans-serif" fontSize={rs.type(7)} letterSpacing={2.4} fill={c.ink} opacity={0.65}>
      {label.toLocaleUpperCase()}
    </text>
  );

  return (
    <g>
      {/* hairline flourish leading into the mark */}
      <path d={`M${f2(tx - nameW - 66)} ${sy + 6}H${f2(tx - nameW - 12)}`} stroke={c.accent} strokeWidth={rs.stroke(0.5)} opacity={0.5} />
      {labelText}
      {nameText}
      {seal &&
        (cjkName ? (
          // A fine-line seal (朱文): thin vermilion border and strokes, no solid block.
          <g transform={`translate(${sx} ${sy})`} opacity={0.92}>
            <rect x={-14} y={-14} width={28} height={28} rx={1.2} fill={VERMILION} fillOpacity={0.06} stroke={VERMILION} strokeWidth={rs.stroke(1)} />
            <rect x={-11.8} y={-11.8} width={23.6} height={23.6} fill="none" stroke={VERMILION} strokeWidth={rs.stroke(0.4)} opacity={0.6} />
            <g fill={VERMILION} fontFamily={`'${serifCjk}', 'Noto Serif SC', serif`} fontWeight={500} textAnchor="middle">
              {sealChars(n).map((g, i) => (
                <text key={i} x={f2(g.x * 0.78)} y={f2(g.y * 0.78)} dy="0.36em" fontSize={f2(g.size * 0.78)}>
                  {g.ch}
                </text>
              ))}
            </g>
          </g>
        ) : (
          <g transform={`translate(${sx} ${sy})`}>
            <circle r={15} fill="none" stroke={c.accent} strokeWidth={rs.stroke(0.7)} />
            <circle r={12.5} fill="none" stroke={c.accent} strokeWidth={rs.stroke(0.4)} strokeDasharray="0.6 2" strokeLinecap="round" opacity={0.8} />
            <text y={1} dy="0.33em" textAnchor="middle" fontFamily={SCRIPT} fontSize={19} fill={c.accent}>
              {Array.from(n)[0].toLocaleUpperCase()}
            </text>
          </g>
        ))}
    </g>
  );
}
