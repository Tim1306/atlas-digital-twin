import { riverPreset, type RiverView } from "./riverModel";
export type TourStatus = "idle" | "playing" | "paused" | "complete";
export const riverTourStages: ReadonlyArray<{
  view: RiverView;
  duration: number;
  zh: string;
  en: string;
}> = [
  {
    view: "overview",
    duration: 7,
    zh: "沿河谷开始本次巡检",
    en: "Begin the river valley inspection",
  },
  {
    view: "shallows",
    duration: 10,
    zh: "浅滩：观察透底砂石与细密水纹",
    en: "Shallows: inspect visible gravel and fine ripples",
  },
  {
    view: "pool",
    duration: 10,
    zh: "深潭：观察深色水体与宽缓波纹",
    en: "Deep pool: inspect dark water and broader ripples",
  },
  {
    view: "underwater",
    duration: 12,
    zh: "进入深潭，观察光线衰减与河床",
    en: "Dive into the pool and observe light attenuation",
  },
  {
    view: "pier",
    duration: 12,
    zh: "检查桥墩周边河床，可手动记录观察",
    en: "Inspect the pier bed; observations can be recorded manually",
  },
  {
    view: "overview",
    duration: 7,
    zh: "返回全景，本次巡检播放结束",
    en: "Return to the valley overview to finish the tour",
  },
];
export const riverTourDuration = riverTourStages.reduce(
  (sum, s) => sum + s.duration,
  0,
);
function shot(index: number, elapsed: number, level: number) {
  const stage = riverTourStages[index],
    pose = riverPreset(stage.view, level),
    s = Math.min(1, elapsed / stage.duration);
  const drift =
    stage.view === "overview"
      ? 7
      : stage.view === "underwater"
        ? 2
        : stage.view === "pier"
          ? 1.3
          : 4;
  pose.eye[0] += Math.sin(s * Math.PI * 0.5) * drift;
  pose.eye[2] -= s * drift * 0.5;
  pose.target[2] -= s * drift * 0.3;
  return pose;
}
export function riverTourPose(time: number, level: number) {
  const clamped = Math.max(
    0,
    Math.min(riverTourDuration, Number.isFinite(time) ? time : 0),
  );
  let index = 0,
    start = 0;
  while (
    index < riverTourStages.length - 1 &&
    clamped >= start + riverTourStages[index].duration
  ) {
    start += riverTourStages[index++].duration;
  }
  const elapsed = clamped - start,
    pose = shot(index, elapsed, level);
  if (index > 0 && elapsed < 3.5) {
    const previous = shot(
        index - 1,
        riverTourStages[index - 1].duration,
        level,
      ),
      t = elapsed / 3.5,
      ease = t * t * (3 - 2 * t);
    for (let i = 0; i < 3; i++) {
      pose.eye[i] = previous.eye[i] + (pose.eye[i] - previous.eye[i]) * ease;
      pose.target[i] =
        previous.target[i] + (pose.target[i] - previous.target[i]) * ease;
    }
  }
  return { ...pose, index, view: riverTourStages[index].view };
}
export class RiverTour {
  status: TourStatus = "idle";
  time = 0;
  play() {
    if (this.status === "complete" || this.status === "idle") this.time = 0;
    this.status = "playing";
  }
  pause() {
    if (this.status === "playing") this.status = "paused";
  }
  restart() {
    this.time = 0;
    this.status = "playing";
  }
  stop() {
    this.time = 0;
    this.status = "idle";
  }
  seek(time: number) {
    if (!Number.isFinite(time)) return;
    this.time = Math.max(0, Math.min(riverTourDuration, time));
    this.status = this.time === riverTourDuration ? "complete" : "paused";
  }
  advance(delta: number) {
    if (this.status !== "playing" || !Number.isFinite(delta) || delta <= 0)
      return;
    this.time = Math.min(riverTourDuration, this.time + delta);
    if (this.time === riverTourDuration) this.status = "complete";
  }
}
