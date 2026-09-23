import type {
  CameraCommand,
  Localized,
  StoryAction,
  StoryStep,
} from "../../types/domain";
export type Domain = "flood" | "fire" | "phm";
const text = (zh: string, en: string): Localized => ({ zh, en });
const parameter = (key: string, value: number): StoryAction => ({
  type: "parameter",
  key,
  value,
});
const telemetry = (
  metric: "water_level" | "temperature" | "vibration",
  value: number,
): StoryAction => ({ type: "telemetry", metric, value });
const particle = (
  kind: "rain" | "fire" | "smoke" | "water",
  enabled: boolean,
): StoryAction => ({ type: "particle", kind, enabled });
const incident = (
  status: "occurred" | "ack" | "handling" | "resolved",
): StoryAction => ({ type: "incident", status });
const step = (
  id: string,
  time: number,
  zh: string,
  en: string,
  actions: StoryAction[],
  camera?: CameraCommand,
): StoryStep => ({
  id,
  time,
  text: text(zh, en),
  actions,
  ...(camera ? { camera } : {}),
});
export const overviewCamera: CameraCommand = {
  position: [28, 25, 32],
  target: [0, 1, 0],
};
const views = {
  overview: overviewCamera,
  floodResponse: { position: [23, 11, 12], target: [13, 1, 0] },
  fireResponse: { position: [-18, 16, 17], target: [-5, 1, 0] },
  phmResponse: { position: [4.5, 8, 8], target: [4, 1, 1] },
  flood: { position: [24, 15, 18], target: [12, 0, 0] },
  fire: { position: [-19, 13, 14], target: [-7, 2, -2] },
  phm: { position: [4.5, 11, 12], target: [4, 1, 1] },
} satisfies Record<string, CameraCommand>;

export const scripts: Record<Domain, StoryStep[]> = {
  flood: [
    step(
      "occurred",
      0,
      "持续降雨，监测河道与地下空间水位。",
      "Persistent rain: monitor the river and underground spaces.",
      [
        incident("occurred"),
        particle("rain", true),
        telemetry("water_level", 2.8),
      ],
    ),
    step(
      "rise",
      6,
      "水位上升至警戒线，驾驶舱同步显示趋势。",
      "Water reaches the warning level; the dashboard follows the trend.",
      [telemetry("water_level", 4.3), parameter("water", 1.3)],
    ),
    step(
      "alarm",
      12,
      "B2 告警：地下空间存在进水风险。",
      "B2 alarm: water ingress risk in underground spaces.",
      [
        {
          type: "alarm",
          level: "B2",
          title: text("地下空间水位超限", "Underground water level exceeded"),
        },
        telemetry("water_level", 5.4),
        parameter("water", 2),
      ],
    ),
    step(
      "ack",
      18,
      "值班员确认告警，定位园区受影响区域。",
      "Operator acknowledges the alarm and locates the affected area.",
      [incident("ack")],
      views.flood,
    ),
    step(
      "flood",
      24,
      "积水蔓延，准备联动闸门和排水泵。",
      "Floodwater spreads. Prepare the discharge gate and pumps.",
      [parameter("water", 3), telemetry("water_level", 6.2)],
    ),
    step(
      "handling",
      30,
      "开闸放水，排水泵启动，水柱持续排出。",
      "Open the gate and start pumps; discharge jets are active.",
      [
        incident("handling"),
        parameter("gate", 1),
        particle("water", true),
        telemetry("water_level", 4.1),
      ],
      views.floodResponse,
    ),
    step(
      "recovery",
      38,
      "排水生效，水位回落至安全区间。",
      "Drainage is effective; water returns to a safe range.",
      [
        parameter("water", 0.3),
        telemetry("water_level", 2.4),
        particle("rain", false),
      ],
    ),
    step(
      "resolved",
      46,
      "防汛处置完成，回顾响应与处置时间。",
      "Flood response completed. Review response and resolution times.",
      [incident("resolved"), particle("water", false)],
      views.overview,
    ),
  ],
  fire: [
    step(
      "occurred",
      0,
      "热力异常：生产楼温度持续上升。",
      "Thermal anomaly: temperature is rising in the production building.",
      [
        incident("occurred"),
        telemetry("temperature", 48),
        parameter("heat", 1),
      ],
    ),
    step(
      "alarm",
      6,
      "B1 紧急告警，通知值班员与消防班组。",
      "B1 emergency: notify the operator and fire crew.",
      [
        {
          type: "alarm",
          level: "B1",
          title: text(
            "生产楼温度与烟雾异常",
            "Production building heat and smoke anomaly",
          ),
        },
        {
          type: "message",
          text: text("消防班组已收到通知", "Fire crew notified"),
        },
        telemetry("temperature", 78),
      ],
    ),
    step(
      "ack",
      12,
      "确认火情，镜头定位起火楼栋。",
      "Confirm the incident and focus on the affected building.",
      [incident("ack")],
      views.fire,
    ),
    step(
      "fire",
      18,
      "火焰上升，烟雾扩散，隔离危险区域。",
      "Flames rise and smoke spreads. Isolate the hazard area.",
      [
        particle("fire", true),
        particle("smoke", true),
        telemetry("temperature", 96),
      ],
    ),
    step(
      "handling",
      24,
      "启动喷淋联动，消防车进入园区。",
      "Activate sprinklers; the fire engine enters the campus.",
      [
        incident("handling"),
        particle("water", true),
        parameter("vehicle", 1),
        telemetry("temperature", 68),
      ],
      views.fireResponse,
    ),
    step(
      "arrival",
      30,
      "消防人员到场，持续降温并检查残余火源。",
      "Firefighters arrive, cool the site and check for remaining ignition sources.",
      [parameter("crew", 1), telemetry("temperature", 42)],
    ),
    step(
      "controlled",
      38,
      "火势受控，烟雾逐渐消散。",
      "Fire is under control; smoke dissipates.",
      [
        particle("fire", false),
        particle("smoke", false),
        parameter("heat", 0),
        telemetry("temperature", 28),
      ],
    ),
    step(
      "resolved",
      46,
      "消防事件闭环，查看实际执行时间线。",
      "Fire incident closed. Review the actual execution timeline.",
      [incident("resolved"), particle("water", false)],
      views.overview,
    ),
  ],
  phm: [
    step(
      "occurred",
      0,
      "设备振动与温度趋势异常。",
      "Equipment vibration and temperature trends are abnormal.",
      [
        incident("occurred"),
        telemetry("vibration", 5.8),
        telemetry("temperature", 54),
      ],
    ),
    step(
      "prediction",
      6,
      "振动超阈值且温度升高，预测轴承劣化风险。",
      "Vibration exceeds the threshold with rising temperature: bearing degradation risk.",
      [telemetry("vibration", 8.1), telemetry("temperature", 72)],
    ),
    step(
      "alarm",
      12,
      "生成检修工单，记录设备与影响范围。",
      "Create a maintenance order with the asset and affected area.",
      [
        {
          type: "alarm",
          level: "B2",
          title: text("轴承劣化风险", "Bearing degradation risk"),
        },
        parameter("order", 1),
      ],
    ),
    step(
      "ack",
      18,
      "工单派发给检修人员，确认接单。",
      "Assign the work order to a technician and acknowledge receipt.",
      [incident("ack"), parameter("order", 2), parameter("crew", 1)],
      views.phm,
    ),
    step(
      "handling",
      24,
      "停机检修，展开装配体检查转子与轴承。",
      "Stop for maintenance; explode the assembly to inspect the rotor and bearings.",
      [incident("handling"), parameter("order", 3), parameter("explode", 1)],
      views.phmResponse,
    ),
    step(
      "retest",
      34,
      "装配复位后复测，振动与温度恢复正常。",
      "Reassemble and retest: vibration and temperature return to normal.",
      [
        parameter("explode", 0),
        telemetry("vibration", 1.9),
        telemetry("temperature", 27),
      ],
    ),
    step(
      "resolved",
      44,
      "检修工单关闭，生成设备健康闭环报表。",
      "Close the maintenance order and review the equipment health report.",
      [incident("resolved"), parameter("order", 4)],
      views.overview,
    ),
  ],
};
