import { phases, scenarios } from "./scenarios";
import type { Domain, Phase } from "./scenarios";
export interface RunRecord {
  phase: Phase;
  elapsed: number;
  at: number;
  value: number;
}
const durations = [7, 4, 3, 12, 4, 0];
/** 演示时间驱动效果，操作记录使用独立的实际时钟。 */
export class ScenarioRun {
  index = -1;
  elapsed = 0;
  local = 0;
  playing = false;
  manual = false;
  speed = 1;
  records: RunRecord[] = [];
  history: number[] = [];
  peak: number;
  constructor(
    readonly domain: Domain,
    private clock = Date.now,
  ) {
    this.peak = scenarios[domain].baseline;
  }
  get phase(): Phase {
    return phases[Math.max(0, this.index)];
  }
  get started() {
    return this.index >= 0;
  }
  get closed() {
    return this.phase === "closed";
  }
  get waiting() {
    return (
      this.started &&
      this.manual &&
      ["alert", "confirmed", "verify"].includes(this.phase)
    );
  }
  get fraction() {
    return Math.min(1, this.local / (durations[this.index] || 1));
  }
  get value() {
    const s = scenarios[this.domain];
    if (!this.started) return s.baseline;
    if (this.index === 0)
      return s.baseline + (s.peak - s.baseline) * this.fraction;
    if (this.index < 3) return s.peak;
    if (this.index === 3) return s.peak + (s.safe - s.peak) * this.fraction;
    return s.safe;
  }
  play() {
    if (this.closed || this.waiting) return;
    if (!this.started) this.enter(0);
    this.playing = true;
  }
  pause() {
    this.playing = false;
  }
  advance(delta: number) {
    if (!this.playing || !Number.isFinite(delta) || delta < 0) return;
    let remaining = delta * this.speed;
    while (remaining > 0 && this.playing) {
      const slice = Math.min(remaining, durations[this.index] - this.local);
      this.local += slice;
      this.elapsed += slice;
      remaining -= slice;
      this.peak = Math.max(this.peak, this.value);
      this.history.push(this.value);
      this.history = this.history.slice(-720);
      if (this.local >= durations[this.index]) this.enter(this.index + 1);
    }
  }
  respond() {
    if (!this.waiting) return false;
    this.enter(this.index + 1);
    this.playing = !this.waiting && !this.closed;
    return true;
  }
  skip() {
    if (this.manual || this.closed) return;
    this.peak = Math.max(this.peak, this.value);
    if (this.index === 0) this.peak = scenarios[this.domain].peak;
    if (this.index >= 0) this.elapsed += durations[this.index] - this.local;
    this.enter(this.index + 1);
  }
  reset() {
    this.index = -1;
    this.elapsed = 0;
    this.local = 0;
    this.playing = false;
    this.records = [];
    this.history = [];
    this.peak = scenarios[this.domain].baseline;
  }
  private enter(index: number) {
    this.index = Math.min(index, phases.length - 1);
    this.local = 0;
    this.records.push({
      phase: this.phase,
      elapsed: this.elapsed,
      at: this.clock(),
      value: this.value,
    });
    if (this.index === 1) this.peak = scenarios[this.domain].peak;
    if (this.waiting || this.closed) this.pause();
  }
}
