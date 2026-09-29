import type { Localized, Metric } from "../../types/domain";
export type Domain = "flood" | "fire" | "phm" | "basin" | "district-fire";
export type Phase =
  "monitor" | "alert" | "confirmed" | "handling" | "verify" | "closed";
export const phases: Phase[] = [
  "monitor",
  "alert",
  "confirmed",
  "handling",
  "verify",
  "closed",
];
export const words = (zh: string, en: string): Localized => ({ zh, en });
export const phaseNames: Record<Phase, Localized> = {
  monitor: words("态势监测", "Monitoring"),
  alert: words("异常告警", "Alert"),
  confirmed: words("确认与研判", "Acknowledged"),
  handling: words("联动处置", "Response"),
  verify: words("恢复验证", "Verification"),
  closed: words("事件闭环", "Resolved"),
};
interface Scenario {
  title: Localized;
  subtitle: Localized;
  asset: string;
  deviceId: string;
  zoneId: string;
  accent: string;
  metric: Metric;
  metricName: Localized;
  unit: string;
  baseline: number;
  peak: number;
  threshold: number;
  safe: number;
  action: Localized;
  owner: Localized;
  outcome: Localized;
  narration: Record<Phase, Localized>;
}
export const scenarios: Record<Domain, Scenario> = {
  flood: {
    title: words("防汛 · 水域调度", "Flood · Water command"),
    subtitle: words(
      "滨水城区 / 外江顶托 / 泵闸强排 / 公园调蓄",
      "Waterfront city / River backwater / Pump drainage / Park storage",
    ),
    asset: "WATERFRONT / INNER WATER NETWORK",
    deviceId: "device-1",
    zoneId: "zone-1",
    accent: "#54e7ef",
    metric: "water_level",
    metricName: words("内河水位", "Inner canal level"),
    unit: "m",
    baseline: 1.2,
    peak: 4.8,
    threshold: 3.5,
    safe: 1.4,
    action: words("执行防汛联合调度", "Execute joint flood response"),
    owner: words("防汛值班组", "Flood response team"),
    outcome: words(
      "内河回落、通道退水，60人转移清点完成；停止排水，外江仍高，防倒灌闸保持关闭。",
      "The canal and passage recover; all 60 people are accounted for. Pumps stop and the backflow gate stays closed while the outer river remains high.",
    ),
    narration: {
      monitor: words(
        "暴雨入流叠加外江水位上涨，监测调蓄湖、内河及低洼通道，防倒灌闸自动关闭。",
        "Storm inflow coincides with a rising outer river. Monitor the lake, canal and low passage as the backflow gate closes automatically.",
      ),
      alert: words(
        "内河超过警戒水位，通道出现积水；封闭入口并确认受影响人员。",
        "The canal crosses its warning level and the low passage floods. Close access and account for affected people.",
      ),
      confirmed: words(
        "确认闸门隔离状态，选择泵闸强排或调蓄协同方案，部署移动排水车与安置点。",
        "Confirm gate isolation, choose pump-led drainage or storage coordination, and deploy mobile drainage and assembly support.",
      ),
      handling: words(
        "三套泵组依次强排至外江，移动排水车抽排低洼通道；调蓄方案同步启用下沉公园，转移60人。",
        "Three pumps discharge to the outer river while mobile drainage clears the passage. The storage plan also fills the sunken park; relocate 60 people.",
      ),
      verify: words(
        "复核内河水位、通道积水与60人清点；泵组停止，公园保留调蓄水，外江闸维持关闭。",
        "Verify the canal, dry passage and 60-person count. Pumps stop, stored park water remains, and the outer gate stays closed.",
      ),
      closed: words(
        "防汛事件关闭，保存本轮水位曲线和处置记录。",
        "Flood incident closed. Level history and response records are retained for review.",
      ),
    },
  },
  fire: {
    title: words("消防 · 应急指挥", "Fire · Emergency command"),
    subtitle: words(
      "烟温复合告警 / 分区联动 / 疏散复核",
      "Heat & smoke alert / Zoned suppression / Evacuation check",
    ),
    asset: "LOGISTICS / F-03",
    deviceId: "device-7",
    zoneId: "zone-3",
    accent: "#ffac6b",
    metric: "temperature",
    metricName: words("热点温度", "Hotspot temperature"),
    unit: "°C",
    baseline: 28,
    peak: 108,
    threshold: 60,
    safe: 32,
    action: words("启动消防联动", "Activate fire response"),
    owner: words("消防应急班组", "Fire response crew"),
    outcome: words(
      "火源已熄灭，24 人到达集合点，烟温复核通过。",
      "Flames extinguished; 24 people at assembly point; smoke and heat checks passed.",
    ),
    narration: {
      monitor: words(
        "物流中心正常运行，楼层烟温探测器持续巡检。",
        "The logistics hub is operating normally; floor sensors monitor heat and smoke.",
      ),
      alert: words(
        "二层库区出现烟温异常，锁定热点并显示危险区域。",
        "Heat and smoke detected on level 2. The hotspot and hazard zone are located.",
      ),
      confirmed: words(
        "确认火情，隔离风险分区；疏散路线与消防通道已标明。",
        "Incident acknowledged; hazard zone isolated. Evacuation and response routes are highlighted.",
      ),
      handling: words(
        "喷淋投入、消防车沿通道到场，人员沿安全路线撤离。",
        "Sprinklers engage, the fire engine arrives and occupants follow the evacuation route.",
      ),
      verify: words(
        "火焰消退，复核剩余烟温与集合点人数后解除响应。",
        "Flames subside. Check residual smoke, temperature and assembly count before release.",
      ),
      closed: words(
        "消防事件闭环，记录响应时间、疏散结果与恢复指标。",
        "Fire incident closed. Response times, evacuation outcome and recovery metrics recorded.",
      ),
    },
  },
  phm: {
    title: words("设备 · 健康诊断", "Equipment · Health diagnostics"),
    subtitle: words(
      "振动监测 / 故障定位 / 检修复测",
      "Vibration monitoring / Fault isolation / Repair & retest",
    ),
    asset: "POWER / GT-07",
    deviceId: "device-13",
    zoneId: "zone-1",
    accent: "#b69bff",
    metric: "vibration",
    metricName: words("轴承振动", "Bearing vibration"),
    unit: "mm/s",
    baseline: 1.6,
    peak: 9.2,
    threshold: 4.5,
    safe: 1.8,
    action: words("停机并执行检修", "Stop and repair"),
    owner: words("设备检修班组", "Maintenance crew"),
    outcome: words(
      "故障轴承已更换，装配复位，复测振动达标并关闭工单。",
      "Faulty bearing replaced, assembly restored and vibration retested; work order closed.",
    ),
    narration: {
      monitor: words(
        "透视机组运行状态，连续采集主轴与轴承振动。",
        "Inspect the running assembly and monitor shaft and bearing vibration.",
      ),
      alert: words(
        "驱动端轴承振动超限，故障部位高亮，生成待确认检修事件。",
        "Drive-end bearing vibration exceeds the limit. The fault is highlighted and a repair event is created.",
      ),
      confirmed: words(
        "检修班组接单，确认轴承位置、停机窗口与检修范围。",
        "Maintenance accepts the order and confirms bearing location, shutdown window and repair scope.",
      ),
      handling: words(
        "机组停转，外壳展开，定位并更换故障轴承。",
        "The rotor stops; casing sections separate to expose and replace the faulty bearing.",
      ),
      verify: words(
        "装配复位并试运行，振动回到正常范围，等待复测确认。",
        "Reassemble and test-run. Vibration returns to normal; retest awaits confirmation.",
      ),
      closed: words(
        "检修工单关闭，保留故障峰值、复测结果与完整执行记录。",
        "Work order closed. Peak vibration, retest result and execution history are retained.",
      ),
    },
  },
  basin: {
    title: words("流域防洪 · 联合调度", "Basin · Flood coordination"),
    subtitle: words(
      "山地流域 / 梯级水库 / 沿江城市 / 分洪蓄滞",
      "Mountain catchment / Cascade reservoirs / Riverside city / Flood storage",
    ),
    asset: "NORTH RIVER / CASCADE SYSTEM",
    deviceId: "device-1",
    zoneId: "zone-1",
    accent: "#57dbe9",
    metric: "water_level",
    metricName: words("水库水位", "Reservoir elevation"),
    unit: "m",
    baseline: 188,
    peak: 196,
    threshold: 193.5,
    safe: 189,
    action: words("执行调度与转移", "Execute release and evacuation"),
    owner: words("流域防汛指挥组", "Basin response command"),
    outcome: words(
      "梯级水库完成调度，沿江城区积水消退，120 名模拟转移对象到达安置点。",
      "Cascade dispatch completed, city flooding receded and 120 simulated evacuees reached shelter.",
    ),
    narration: {
      monitor: words(
        "上游暴雨增强，水库水位持续抬升，联合监测下游河道与城镇。",
        "Upstream rainfall intensifies. Monitor reservoir elevation, downstream river and town.",
      ),
      alert: words(
        "水库超过汛限水位，下游低洼道路开始积水，标记受影响片区。",
        "Reservoir exceeds the flood limit; low roads begin flooding and affected areas are marked.",
      ),
      confirmed: words(
        "研判上下游风险，选择提前预泄、梯级错峰或启用下游滞洪区。",
        "Assess the cascade and city; choose advance release, staggered dispatch or downstream storage.",
      ),
      handling: words(
        "执行泄洪，观察洪水向下游演进；封闭积水道路、启动泵站并转移人员。",
        "Release water and follow the flood downstream; close flooded roads, start pumping and evacuate.",
      ),
      verify: words(
        "库区水位下降，核验城镇积水消退与120名人员转移结果。",
        "Check reservoir recovery, town drainage and completion of the 120-person evacuation.",
      ),
      closed: words(
        "防洪任务闭环，记录所选方案、水位峰值、淹没变化与实际操作耗时。",
        "Close the operation and review the selected plan, peak level, inundation changes and actual durations.",
      ),
    },
  },
  "district-fire": {
    title: words("片区消防 · 协同救援", "District · Fire coordination"),
    subtitle: words(
      "城市综合体 / 双站增援 / 举高救援 / 疏散清点",
      "Urban complex / Joint response / Aerial rescue / Accountability",
    ),
    asset: "CENTRAL DISTRICT / COMPLEX-12",
    deviceId: "device-7",
    zoneId: "zone-3",
    accent: "#ffb075",
    metric: "temperature",
    metricName: words("起火楼层温度", "Incident floor temperature"),
    unit: "°C",
    baseline: 26,
    peak: 112,
    threshold: 60,
    safe: 30,
    action: words("启动片区联合救援", "Dispatch joint response"),
    owner: words("片区消防指挥中心", "District fire command"),
    outcome: words(
      "四辆救援车辆到场，180人完成清点，12层搜查完毕；停止出水并留守复核。",
      "Four response vehicles arrived, 180 people were accounted for and all 12 floors searched. Water streams stop while crews maintain scene watch.",
    ),
    narration: {
      monitor: words(
        "巡查城市综合体与周边住宅、商业街，双消防站和医院待命。",
        "Monitor the complex, residential blocks and commercial streets; two stations and the hospital stand by.",
      ),
      alert: words(
        "C-12综合体六层出现烟温异常，定位火场、建立警戒区并启动无人机侦察。",
        "Smoke and heat on level 6 of C-12; locate the incident, establish the perimeter and start aerial observation.",
      ),
      confirmed: words(
        "核实180人疏散任务，确认主攻、举高、供水保障及医疗接应路线。",
        "Confirm the 180-person evacuation and routes for the engine, aerial ladder, water support and medical unit.",
      ),
      handling: words(
        "四车沿街道到场，展开举高车与双路供水，控制火势并组织疏散和逐层搜查。",
        "Four vehicles follow the streets; deploy the aerial ladder and dual streams, suppress the fire, evacuate and search each floor.",
      ),
      verify: words(
        "复核六层烟温、12层搜查结果及180人清点；停止出水，车辆留守。",
        "Verify level 6 heat, all 12 searched floors and 180 accounted occupants. Stop water streams and maintain scene watch.",
      ),
      closed: words(
        "片区消防事件关闭，生成到场、疏散与恢复的演练复盘。",
        "Close the district incident and review crew arrival, evacuation and recovery.",
      ),
    },
  },
};
