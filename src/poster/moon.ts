/**
 * SVG path of the lit part of the Moon, drawn with the bright limb on the +x
 * side (rotate the result to point it at the Sun).
 * `phaseAngle`: 0 = new, 90 = first quarter, 180 = full, 270 = last quarter.
 */
export function moonLitPath(r: number, phaseAngle: number): string {
  const a = ((phaseAngle % 360) + 360) % 360;
  const waxing = a <= 180;
  // Illuminated fraction k = (1 - cos a) / 2; terminator ellipse semi-axis = r |cos a|.
  const rx = Math.abs(Math.cos((a * Math.PI) / 180)) * r;
  const gibbous = a > 90 && a < 270;
  const f = (v: number) => Math.round(v * 1000) / 1000;
  // Lit limb is a semicircle on the right (waxing) or left (waning) side.
  const limbSweep = waxing ? 1 : 0;
  // Terminator goes back from the bottom to the top.
  const termSweep = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1;
  if (a < 0.5 || a > 359.5) return '';
  return `M0 ${f(-r)}A${f(r)} ${f(r)} 0 0 ${limbSweep} 0 ${f(r)}A${f(rx)} ${f(r)} 0 0 ${termSweep} 0 ${f(-r)}Z`;
}
