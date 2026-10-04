import { Colors, semanticColors, reviewColors } from '../packages/theme/src/tokens.ts';

function rgba(value) {
  if (value.startsWith('#')) {
    let hex = value.slice(1);
    if (hex.length === 3) hex = [...hex].map(c => c + c).join('');
    return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)).concat(1);
  }
  return value.match(/[\d.]+/g).map(Number);
}
function luminance(rgb) {
  return rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function ratio(fg, bg, canvas = Colors.light.surface) {
  const base = rgba(canvas), rawBack = rgba(bg), front = rgba(fg);
  const back = rawBack.slice(0, 3).map((value, i) => value * rawBack[3] + base[i] * (1 - rawBack[3]));
  const painted = front.slice(0, 3).map((v, i) => v * front[3] + back[i] * (1 - front[3]));
  const a = luminance(painted), b = luminance(back.slice(0, 3));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
const c = Colors.light;
const pairs = [
  ['body / cream', c.text, c.background],
  ['body / white', c.text, c.surface],
  ['secondary / cream', c.textSecondary, c.background],
  ['secondary / white', c.textSecondary, c.surface],
  ['muted / cream', c.textMuted, c.background],
  ['muted / white', c.textMuted, c.surface],
  ['primary label / primary', c.primaryForeground, c.primary],
  ['header text / header', c.textOnNavy, c.header],
  ['active nav / header', c.accent, c.header],
  ['inactive nav / header', c.tabBarInactive, c.header],
  ['action label / action', c.textOnAccent, c.accent],
  ['danger / danger surface', c.error, c.errorSoft],
  ['danger label / danger', c.textOnNavy, c.error],
  ['success label / success', c.textOnTeal, c.success],
  ['success / white', c.success, c.surface],
  ['success / success badge', semanticColors.success, semanticColors['success-soft']],
  ['warning / white', c.warning, c.surface],
  ['warning / warning badge', semanticColors['warning-foreground'], semanticColors['warning-soft']],
  ['info / info surface', semanticColors.info, semanticColors['info-soft']],
  ['review secondary / white', reviewColors.textSecondary, c.surface],
  ['review muted / white', reviewColors.textMuted, c.surface],
  ['review warning / warning surface', reviewColors.warning, reviewColors.warningSurface],
  ['review danger / danger surface', reviewColors.danger, reviewColors.dangerSurface],
];
let failures = 0;
for (const [name, fg, bg] of pairs) {
  const value = ratio(fg, bg);
  const pass = value >= 4.5;
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'REVIEW'} ${name}: ${value.toFixed(2)}:1 (AA 4.5:1)`);
}
console.log(`${pairs.length} pairs, ${failures} require human decision; reference colors preserved`);
if (process.argv.includes('--strict') && failures) process.exitCode = 1;
export { ratio };
