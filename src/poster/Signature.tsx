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

export function Signature({ name, L, rs, lang, serifCjk }: { name: string; L: Layout; rs: ResolvedStyle; lang: Lang; serifCjk: string }) {
  const n = name.trim();
  if (!n) return null;
  const c = rs.palette;
  const [before, after] = posterWords(lang).designedBy.split('{{name}}');
  const cjkName = CJK.test(n);
  // Rough rendered width of the name (script capitals are wide, so 0.5 em per Latin glyph).
  const nameW = cjkName ? Array.from(n).length * (15 + 3) : n.length * 22 * 0.42;

  const sx = L.W - L.inset - 62; // seal centre
  const sy = L.H - L.inset - 58;
  const tx = sx - 32; // text right edge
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
      {cjkName ? (
        <g transform={`translate(${sx} ${sy}) rotate(-2)`}>
          <rect x={-17} y={-17} width={34} height={34} rx={3} fill={VERMILION} />
          <rect x={-14.5} y={-14.5} width={29} height={29} rx={1.5} fill="none" stroke={c.paper === '#ffffff' ? '#ffffff' : '#f6e6dc'} strokeWidth={0.8} opacity={0.85} />
          <g fill="#f6e6dc" fontFamily={`'${serifCjk}', 'Noto Serif SC', serif`} fontWeight={600} textAnchor="middle">
            {sealChars(n).map((g, i) => (
              <text key={i} x={f2(g.x)} y={f2(g.y)} dy="0.36em" fontSize={f2(g.size)}>
                {g.ch}
              </text>
            ))}
          </g>
        </g>
      ) : (
        <g transform={`translate(${sx} ${sy})`}>
          <circle r={17} fill="none" stroke={c.accent} strokeWidth={rs.stroke(0.9)} />
          <circle r={14} fill="none" stroke={c.accent} strokeWidth={rs.stroke(0.5)} strokeDasharray="0.8 2.2" strokeLinecap="round" />
          <text y={1} dy="0.33em" textAnchor="middle" fontFamily={SCRIPT} fontSize={22} fill={c.accent}>
            {Array.from(n)[0].toLocaleUpperCase()}
          </text>
          <path d="M0 -21.5L0.8 -19.8L2.5 -19L0.8 -18.2L0 -16.5L-0.8 -18.2L-2.5 -19L-0.8 -19.8Z" fill={c.accent} />
        </g>
      )}
    </g>
  );
}
