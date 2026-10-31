import {
  riverCenter,
  riverWidth,
  pierX,
  bridgeZ,
  type RiverView,
} from "./riverModel";
export type PatrolId = "bank" | "debris" | "outfall" | "pier";
export type PatrolStatus =
  "pending" | "recorded" | "dispatched" | "treated" | "closed";
export const patrolStages: readonly PatrolStatus[] = [
  "pending",
  "recorded",
  "dispatched",
  "treated",
  "closed",
];
export const patrolPoints: ReadonlyArray<{
  id: PatrolId;
  code: string;
  zh: string;
  en: string;
  detailZh: string;
  detailEn: string;
  view: RiverView;
  position: [number, number, number];
}> = [
  {
    id: "bank",
    code: "B-01",
    zh: "岸坡破损",
    en: "Bank erosion",
    detailZh: "护岸缺口与松动块石，核查岸坡和步道边缘。",
    detailEn: "Inspect the missing revetment and loose stones beside the path.",
    view: "bank",
    position: [riverCenter(215) + riverWidth(215) + 8, 3, 215],
  },
  {
    id: "debris",
    code: "F-02",
    zh: "漂浮物聚集",
    en: "Debris accumulation",
    detailZh: "浅滩回水区漂浮物堆积，安排拦截清理。",
    detailEn:
      "Arrange debris interception and removal in the shallow backwater.",
    view: "bank",
    position: [riverCenter(202) + 20, 1.1, 202],
  },
  {
    id: "outfall",
    code: "O-03",
    zh: "排口核查",
    en: "Outfall check",
    detailZh: "检查排口栅栏、出流与近岸水色；水色不作为水质检测结论。",
    detailEn:
      "Inspect the grate, discharge and nearshore color; color alone does not establish water quality.",
    view: "outfall",
    position: [riverCenter(100) + riverWidth(100) - 4, 2, 100],
  },
  {
    id: "pier",
    code: "P-02",
    zh: "桥墩冲刷",
    en: "Pier scour",
    detailZh: "水下查看基础裸露、河床凹陷与护底块石，处置后复核。",
    detailEn:
      "Check the exposed foundation, bed depression and protective stones, then verify the repair.",
    view: "pier",
    position: [pierX + 4, -5.8, bridgeZ + 2],
  },
];
export interface PatrolEvent {
  status: PatrolStatus;
  time: number;
}
export interface PatrolCase {
  status: PatrolStatus;
  events: PatrolEvent[];
}
export function createPatrolCases(): Record<PatrolId, PatrolCase> {
  const item = (): PatrolCase => ({ status: "pending", events: [] });
  return { bank: item(), debris: item(), outfall: item(), pier: item() };
}
export function advancePatrol(
  item: PatrolCase,
  writable: boolean,
  now: number,
): boolean {
  const index = patrolStages.indexOf(item.status);
  if (!writable || index >= patrolStages.length - 1 || !Number.isFinite(now))
    return false;
  item.status = patrolStages[index + 1];
  item.events.push({ status: item.status, time: now });
  return true;
}
