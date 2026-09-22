export type Quality = "high" | "medium" | "low";
export const qualityProfiles = {
  high: { particles: 2400, ratio: 1.5, shadows: true, bloom: true },
  medium: { particles: 1000, ratio: 1, shadows: false, bloom: false },
  low: { particles: 300, ratio: 0.7, shadows: false, bloom: false },
};
export class QualitySampler {
  elapsed = 0;
  frames = 0;
  lowSeconds = 0;
  sampled = false;
  private windowSeconds = 0;
  private windowFrames = 0;
  update(
    delta: number,
    current: Quality,
    enabled: boolean,
    dpr: number,
    webgl2: boolean,
  ): Quality {
    if (!enabled || delta <= 0 || !Number.isFinite(delta)) {
      this.lowSeconds = 0;
      this.windowSeconds = 0;
      this.windowFrames = 0;
      return current;
    }
    this.elapsed += delta;
    this.frames++;
    if (!this.sampled && this.elapsed >= 4) {
      this.sampled = true;
      const fps = this.frames / this.elapsed;
      const measured: Quality =
        !webgl2 || fps < 25 ? "low" : fps < 45 || dpr > 2 ? "medium" : "high";
      return ["low", "medium", "high"].indexOf(measured) <
        ["low", "medium", "high"].indexOf(current)
        ? measured
        : current;
    }
    if (!this.sampled) return current;
    this.windowSeconds += delta;
    this.windowFrames++;
    if (this.windowSeconds >= 1) {
      this.lowSeconds =
        this.windowFrames / this.windowSeconds < 30
          ? this.lowSeconds + this.windowSeconds
          : 0;
      this.windowSeconds = 0;
      this.windowFrames = 0;
    }
    if (this.lowSeconds >= 5) {
      this.lowSeconds = 0;
      return current === "high" ? "medium" : "low";
    }
    return current;
  }
}
