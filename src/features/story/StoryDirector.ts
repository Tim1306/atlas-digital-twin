import type { StoryStep } from "../../types/domain";
export interface ExecutionRecord {
  stepId: string;
  scenarioTime: number;
  executedAt: number;
}
export class StoryDirector {
  time = 0;
  speed = 1;
  playing = false;
  index = -1;
  records: ExecutionRecord[] = [];
  constructor(
    readonly steps: StoryStep[],
    private execute: (step: StoryStep) => void,
    private clock: () => number = Date.now,
  ) {
    if (
      steps.some(
        (step, i) =>
          step.time < 0 ||
          !Number.isFinite(step.time) ||
          (i > 0 && step.time < steps[i - 1].time),
      )
    )
      throw new Error("Invalid story timeline");
  }
  get duration() {
    return this.steps.at(-1)?.time ?? 0;
  }
  play() {
    if (this.time >= this.duration && this.index >= 0) return;
    this.playing = true;
    this.apply();
  }
  pause() {
    this.playing = false;
  }
  setSpeed(speed: number) {
    if ([0.5, 1, 2].includes(speed)) this.speed = speed;
  }
  advance(delta: number) {
    if (!this.playing || !Number.isFinite(delta) || delta < 0) return;
    this.time = Math.min(this.duration, this.time + delta * this.speed);
    this.apply();
    if (this.time >= this.duration) this.pause();
  }
  skip() {
    if (this.index + 1 >= this.steps.length) return;
    this.time = this.steps[this.index + 1].time;
    this.apply();
    if (this.time >= this.duration) this.pause();
  }
  reset() {
    this.time = 0;
    this.index = -1;
    this.playing = false;
    this.records = [];
  }
  private apply() {
    while (
      this.index + 1 < this.steps.length &&
      this.steps[this.index + 1].time <= this.time
    ) {
      const step = this.steps[++this.index];
      this.records.push({
        stepId: step.id,
        scenarioTime: step.time,
        executedAt: this.clock(),
      });
      this.execute(step);
    }
  }
}
