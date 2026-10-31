// 波群平滑迁移，避免逐帧随机数导致表面闪烁；渲染与浸没判断共享参数。
const waves = [
  [0.52, 0.11, 0.18, 1.4],
  [0.25, 0.29, -0.16, 2.2],
  [0.13, 0.41, 0.32, 2.8],
] as const;
export function waveField(x: number, z: number, time: number): number {
  const pool = Math.exp(-(((z + 120) / 85) ** 2));
  const center = 32 * Math.sin(z * 0.007) + 15 * Math.sin(z * 0.016);
  const width = 32 + 7 * Math.sin(z * 0.009);
  const bank = 0.35 + 0.65 * Math.exp(-(((x - center) / width) ** 4));
  const group =
    0.85 +
    0.4 *
      Math.sin(x * 0.055 + z * 0.027 - time * 0.27) *
      Math.sin(z * 0.043 + x * 0.021 - time * 0.19);
  return (
    bank *
    (0.55 + 0.6 * pool) *
    group *
    waves.reduce(
      (height, [a, kx, kz, speed]) =>
        height + a * Math.sin(x * kx + z * kz - time * speed),
      0,
    )
  );
}
export const waveFieldGlsl = /* glsl */ `
float waveField(vec2 p,float t){
 float pool=exp(-pow(abs((p.y+120.)/85.),2.));
 float center=32.*sin(p.y*.007)+15.*sin(p.y*.016);
 float width=32.+7.*sin(p.y*.009);
 float bank=.35+.65*exp(-pow(abs((p.x-center)/width),4.));
 float group=.85+.4*sin(p.x*.055+p.y*.027-t*.27)*sin(p.y*.043+p.x*.021-t*.19);
 return bank*(.55+.6*pool)*group*(${waves.map(([a, x, z, speed]) => `${a}*sin(p.x*${x}+p.y*(${z})-t*${speed.toFixed(1)})`).join("+")});
}
`;
