import { waveField } from "./riverWaveField";
export type RiverView =
  | "overview"
  | "surface"
  | "underwater"
  | "pier"
  | "shallows"
  | "pool"
  | "bank"
  | "outfall"
  | "station";
export interface RiverSettings {
  level: number;
  flow: number;
  waves: number;
  uneven: boolean;
  turbidity: number;
}
export const riverDefaults: Readonly<RiverSettings> = {
  level: 0,
  flow: 1,
  waves: 1,
  uneven: false,
  turbidity: 0.25,
};
export const riverCenter = (z: number) =>
  32 * Math.sin(z * 0.007) + 15 * Math.sin(z * 0.016);
export const riverWidth = (z: number) => 32 + 7 * Math.sin(z * 0.009);
export const bridgeZ = 52;
export const pierX = riverCenter(bridgeZ) + 10;
export function groundNoise(x: number, z: number): number {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz;
  const h = (a: number, b: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const a = fx * fx * (3 - 2 * fx),
    b = fz * fz * (3 - 2 * fz);
  return (
    (h(ix, iz) * (1 - a) + h(ix + 1, iz) * a) * (1 - b) +
    (h(ix, iz + 1) * (1 - a) + h(ix + 1, iz + 1) * a) * b
  );
}
export function riverBed(x: number, z: number): number {
  const d = Math.abs(x - riverCenter(z)),
    w = riverWidth(z);
  const pool = 9 * Math.exp(-(((z + 120) / 85) ** 2));
  const depth = 5 + pool - 3.1 * Math.exp(-(((z - 215) / 85) ** 2));
  const t = Math.min(1, d / (w + 16));
  const channel = -depth + (depth + 5) * t ** 3;
  const foothill = Math.max(0, d - w - 16),
    envelope = 1 - Math.exp(-foothill / 75);
  const ridge = 1 - Math.abs(groundNoise(x * 0.016, z * 0.012) * 2 - 1);
  const hills =
    foothill * 0.25 +
    envelope * (18 + ridge * 52 + groundNoise(x * 0.032, z * 0.025) * 24) +
    envelope * (groundNoise(x * 0.085, z * 0.08) - 0.5) * 9;
  const bank = Math.min(1, Math.max(0, (d - w + 6) / 36));
  const detail =
    (groundNoise(x * 0.07, z * 0.07) - 0.5) * 5 * bank +
    (groundNoise(x * 0.22, z * 0.22) - 0.5) * 0.75 +
    (groundNoise(x * 0.6, z * 0.6) - 0.5) * 0.2;
  const scour =
    3.2 * Math.exp(-(((x - pierX) / 7) ** 2) - ((z - bridgeZ) / 10) ** 2);
  return channel + hills + detail - scour;
}
export function riverWave(
  x: number,
  z: number,
  time: number,
  strength: number,
  uneven = false,
): number {
  if (uneven) return strength * waveField(x, z, time);
  return (
    strength *
    (0.55 + 0.6 * Math.exp(-(((z + 120) / 85) ** 2))) *
    (0.27 * Math.sin(x * 0.14 + z * 0.22 - time * 1.8) +
      0.165 * Math.sin(x * 0.37 - z * 0.19 - time * 2.5) +
      0.075 * Math.sin(x * 0.69 + z * 0.48 - time * 3.1))
  );
}
export function immersion(cameraY: number, surfaceY: number): number {
  const t = Math.max(0, Math.min(1, (surfaceY - cameraY + 0.25) / 0.5));
  return t * t * (3 - 2 * t);
}
export function riverPreset(
  view: RiverView,
  level: number,
): { eye: [number, number, number]; target: [number, number, number] } {
  if (view === "bank") {
    const x = riverCenter(215) + riverWidth(215);
    return { eye: [x - 27, level + 18, 246], target: [x + 8, 3, 213] };
  }
  if (view === "outfall") {
    const x = riverCenter(100) + riverWidth(100);
    return { eye: [x - 28, level + 10, 123], target: [x, 1.5, 100] };
  }
  if (view === "station") {
    const x = riverCenter(145) + riverWidth(145);
    return { eye: [x - 23, level + 16, 166], target: [x + 9, 4, 145] };
  }
  if (view === "overview")
    return { eye: [122, 112, 275], target: [riverCenter(50), 0, 50] };
  if (view === "shallows")
    return {
      eye: [riverCenter(220) + 8, level + 4.8, 238],
      target: [riverCenter(213) - 2, -0.8, 213],
    };
  if (view === "pool")
    return {
      eye: [riverCenter(-100) + 20, level + 7, -76],
      target: [riverCenter(-125), level - 1.5, -125],
    };
  if (view === "surface")
    return {
      eye: [riverCenter(140) + 10, level + 2.8, 140],
      target: [riverCenter(92) - 8, level - 0.5, 92],
    };
  if (view === "underwater")
    return {
      eye: [riverCenter(-90) + 8, level - 3.2, -90],
      target: [riverCenter(-112) - 6, level - 5.7, -112],
    };
  return {
    eye: [pierX + 7, level - 3.2, bridgeZ + 15],
    target: [pierX, -7.5, bridgeZ],
  };
}
