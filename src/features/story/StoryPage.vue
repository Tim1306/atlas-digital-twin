<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { useCampusStore } from "../../stores/campus";
import { useAuthStore } from "../../stores/auth";
import { repositories, dataSource } from "../../api/repositories";
import { basinImpact, fireDeployment, releasePlans } from "./regional";
import type { ReleasePlan } from "./regional";
import { waterDispatch, waterPlans } from "./waterDispatch";
import type { WaterPlan } from "./waterDispatch";
import { ScenarioRun } from "./ScenarioRun";
import { scenarios, phases, phaseNames } from "./scenarios";
import type { Domain } from "./scenarios";
import type { Localized } from "../../types/domain";
import type { Quality } from "./quality";
import StoryScene from "./StoryScene.vue";
import "./operations.css";
const domain = useRoute().params.domain as Domain,
  config = scenarios[domain];
const { locale } = useI18n(),
  campus = useCampusStore(),
  auth = useAuthStore();
const L = (text: Localized) => text[locale.value === "en" ? "en" : "zh"];
const C = (zh: string, en: string) => (locale.value === "en" ? en : zh);
const run = reactive(new ScenarioRun(domain));
const floodFamily = domain === "flood" || domain === "basin";
const fireFamily = domain === "fire" || domain === "district-fire";
const releasePlan = ref<ReleasePlan>("staged"),
  cutaway = ref(false);
const basin = computed(() =>
  basinImpact(run.phase, run.fraction, releasePlan.value),
);
const waterPlan = ref<WaterPlan>("balanced");
const waveSpeed = ref(2);
const water = computed(() =>
  waterDispatch(run.phase, run.fraction, waterPlan.value),
);
const deployment = computed(() => fireDeployment(run.phase, run.fraction));
const districtTask = computed(() => {
  const tasks: Record<string, [string, string]> = {
    standby: ["态势研判 · 双站待命", "Assessment · Stations ready"],
    dispatch: ["车辆出动 · 封控通道", "Dispatch · Secure access"],
    supply: ["力量到场 · 建立供水", "Arrival · Establish water"],
    rescue: ["双路控火 · 举高与疏散", "Suppression · Rescue and evacuation"],
    overhaul: ["逐层搜查 · 人员清点", "Floor search · Accountability"],
    complete: ["搜查完成 · 等待复核", "Search complete · Verification"],
  };
  return closed.value
    ? C("事件关闭 · 现场留守", "Incident closed · Scene watch")
    : C(...tasks[deployment.value.task]);
});
const quality = ref<Quality>("high"),
  autoQuality = ref(true),
  fps = ref(0),
  settings = ref(false),
  error = ref(""),
  busy = ref(false),
  view = ref("overview"),
  viewRevision = ref(0),
  sceneKey = ref(0);
const authorized = computed(() => auth.allows(["admin", "operator"]));
const severity = computed(() =>
  Math.max(
    0,
    Math.min(
      1,
      (run.value - config.baseline) / (config.peak - config.baseline),
    ),
  ),
);
const closed = computed(() => run.closed && !error.value);
const action = computed(() =>
  run.phase === "alert"
    ? C("确认告警", "Acknowledge incident")
    : run.phase === "confirmed"
      ? L(config.action)
      : C("确认复测并关闭", "Verify and close"),
);
const trend = computed(() => {
  const points = run.history.length
    ? run.history
    : [config.baseline, config.baseline];
  return points
    .map(
      (value, i) =>
        `${((i / Math.max(1, points.length - 1)) * 240).toFixed(1)},${(48 - (value / config.peak) * 40).toFixed(1)}`,
    )
    .join(" ");
});
const secondary = computed(() =>
  domain === "basin"
    ? {
        label: C("排水泵站", "Drainage station"),
        value:
          run.phase === "handling"
            ? C("运行中", "Running")
            : C("待机", "Standby"),
        unit: "PS-01",
      }
    : floodFamily
      ? {
          label: C("排水泵组", "Drainage pumps"),
          value: `${water.value.pumps} / 3`,
          unit: C("运行", "running"),
        }
      : domain === "district-fire"
        ? {
            label: C("任务目标", "Mission"),
            value: C("六层火情", "Level 6 incident"),
            unit: "C-12",
          }
        : fireFamily
          ? {
              label: C("集合点人数", "Assembly count"),
              value:
                run.index < 3
                  ? "0 / 24"
                  : `${run.index > 3 ? 24 : Math.floor(run.fraction * 24)} / 24`,
              unit: C("人", "people"),
            }
          : {
              label: C("检修工单", "Work order"),
              value: closed.value
                ? C("已关闭", "Closed")
                : run.index >= 3
                  ? C("检修 / 复测", "Repair / retest")
                  : run.index >= 1
                    ? C("待处理", "Open")
                    : C("未创建", "None"),
              unit: "WO / GT-07",
            },
);
let queue = Promise.resolve(),
  disposed = false,
  runId = crypto.randomUUID(),
  processed = 0;
function focus(id: string) {
  view.value = id;
  viewRevision.value++;
}
watch(
  () => run.records.length,
  () => {
    const records = run.records.slice(processed);
    processed = run.records.length;
    for (const record of records) {
      if (record.phase === "alert" && domain === "district-fire")
        cutaway.value = true;
      if (record.phase === "alert")
        focus(floodFamily ? "reservoir" : fireFamily ? "hotspot" : "bearing");
      if (record.phase === "handling")
        focus(floodFamily ? "pump" : fireFamily ? "response" : "overview");
      if (record.phase === "closed") focus("overview");
      if (!authorized.value || dataSource !== "mock") continue;
      const id = `${domain}-${runId}`,
        actor = auth.role ?? "operator";
      const title = { zh: config.title.zh, en: config.title.en };
      queue = queue
        .then(async () => {
          if (disposed) return;
          if (record.phase === "alert")
            await repositories.alarms.inject({
              id,
              level: fireFamily ? "B1" : "B2",
              type: domain,
              deviceId: config.deviceId,
              zoneId: config.zoneId,
              title,
              ts: record.at,
              status: "open",
              timeline: [{ ts: record.at, action: "open" }],
            });
          if (record.phase === "confirmed" || record.phase === "closed")
            await repositories.alarms.update(
              id,
              record.phase === "closed" ? "resolved" : "ack",
              record.at,
              actor,
            );
          if (!disposed) campus.alarms = await repositories.alarms.list();
        })
        .catch((cause: unknown) => {
          if (disposed) return;
          error.value = cause instanceof Error ? cause.message : String(cause);
          run.pause();
        });
    }
  },
);
function play() {
  if (dataSource !== "mock" || error.value || busy.value) return;
  run.playing ? run.pause() : run.play();
}
function respond() {
  if (!authorized.value || dataSource !== "mock" || busy.value || error.value)
    return;
  run.respond();
}
function skip() {
  if (dataSource === "mock" && !busy.value && !error.value) run.skip();
}
async function reset() {
  busy.value = true;
  run.pause();
  await queue;
  if (disposed) return;
  run.reset();
  releasePlan.value = "staged";
  cutaway.value = false;
  waterPlan.value = "balanced";
  processed = 0;
  runId = crypto.randomUUID();
  repositories.telemetry.reset();
  error.value = "";
  focus("overview");
  busy.value = false;
}
async function retry() {
  await reset();
  if (!disposed) sceneKey.value++;
}
let previous = performance.now(),
  lastInject = 0;
const timer = setInterval(() => {
  const now = performance.now(),
    delta = Math.min((now - previous) / 1000, 0.3);
  previous = now;
  if (document.hidden || busy.value || dataSource !== "mock") return;
  run.advance(delta);
  if (run.started && now - lastInject > 300) {
    lastInject = now;
    campus.story = domain;
    campus.inject(config.metric, run.value);
  }
}, 100);
onBeforeUnmount(() => {
  disposed = true;
  clearInterval(timer);
  run.pause();
  repositories.telemetry.reset();
});
function duration(a: number, b: number) {
  const first = run.records[a],
    last = run.records[b];
  return first && last ? ((last.at - first.at) / 1000).toFixed(1) + " s" : "—";
}
</script>
<template>
  <section
    class="ops-page"
    :class="{
      'ops-basin': domain === 'basin',
      'ops-district': domain === 'district-fire',
      'ops-water-city': domain === 'flood',
    }"
    :style="{ '--ops-accent': config.accent }"
  >
    <header class="ops-heading">
      <div>
        <p class="ops-kicker">ATLAS / OPERATIONS THEATER</p>
        <h1>{{ L(config.title) }}</h1>
        <p>{{ L(config.subtitle) }}</p>
      </div>
      <nav
        class="ops-domain-tabs"
        :aria-label="C('业务场景', 'Business scenarios')"
      >
        <RouterLink
          v-for="(item, id) in scenarios"
          :key="id"
          :to="'/story/' + id"
          :class="{ active: domain === id }"
          >{{
            C(item.title.zh.split(" · ")[0], item.title.en.split(" · ")[0])
          }}</RouterLink
        >
      </nav>
    </header>
    <div v-if="dataSource !== 'mock'" class="ops-notice">
      {{
        C(
          "当前数据源不支持模拟演练。",
          "The current data source does not support simulated exercises.",
        )
      }}
    </div>
    <div v-if="error" class="ops-notice" role="alert">
      {{ error }}
      <button :disabled="busy" @click="retry">
        {{ C("重置并加载场景", "Reset and reload scene") }}
      </button>
    </div>
    <div class="ops-workspace">
      <div class="ops-stage">
        <StoryScene
          :key="sceneKey"
          :domain="domain"
          :phase="run.phase"
          :started="run.started"
          :progress="run.fraction"
          :value="run.value"
          :severity="severity"
          :quality="quality"
          :auto-quality="autoQuality"
          :view="view"
          :view-revision="viewRevision"
          :strategy="releasePlan"
          :water-plan="waterPlan"
          :wave-speed="waveSpeed"
          :cutaway="cutaway"
          @fps="fps = $event"
          @quality="quality = $event"
          @failure="
            error = $event;
            run.pause();
          "
          @inspect="focus"
        />
        <div class="ops-scene-heading">
          <span class="ops-live-dot"></span> {{ config.asset }}
          <small>{{ C("交互式三维演练", "INTERACTIVE 3D EXERCISE") }}</small>
        </div>
        <div class="ops-views">
          <template v-if="domain === 'flood'">
            <button
              :class="{ active: view === 'underpass' }"
              @click="focus('underpass')"
            >
              {{ C("低洼通道", "Low-lying passage") }}
            </button>
            <button
              :class="{ active: view === 'retention' }"
              @click="focus('retention')"
            >
              {{ C("调蓄公园", "Storage park") }}
            </button>
          </template>
          <template v-if="domain === 'district-fire'">
            <button
              :class="{ active: view === 'response' }"
              @click="focus('response')"
            >
              {{ C("灭火救援", "Fireground") }}
            </button>
            <button
              :class="{ active: view === 'assembly' }"
              @click="focus('assembly')"
            >
              {{ C("疏散广场", "Assembly plaza") }}
            </button>
          </template>
          <template v-if="domain === 'basin'">
            <button :class="{ active: view === 'pump' }" @click="focus('pump')">
              {{ C("沿江城区", "Riverside city") }}
            </button>
            <button
              :class="{ active: view === 'retention' }"
              @click="focus('retention')"
            >
              {{ C("滞洪区", "Flood storage area") }}
            </button>
          </template>
          <button
            v-if="domain === 'district-fire'"
            :aria-pressed="cutaway"
            @click="cutaway = !cutaway"
          >
            {{ C("建筑剖切", "Building cutaway") }}
          </button>
          <button
            :class="{ active: view === 'overview' }"
            @click="focus('overview')"
          >
            {{ C("全景", "Overview") }}</button
          ><button :class="{ active: view === 'top' }" @click="focus('top')">
            {{ C("俯视", "Top") }}</button
          ><button
            @click="
              focus(
                floodFamily ? 'reservoir' : fireFamily ? 'hotspot' : 'bearing',
              )
            "
          >
            {{ C("事件特写", "Incident focus") }}
          </button>
        </div>
        <div class="ops-telemetry">
          <span>{{ L(config.metricName) }}</span>
          <div>
            <strong>{{ run.value.toFixed(1) }}</strong
            ><b>{{ config.unit }}</b>
          </div>
          <p>
            <i :class="{ danger: run.value > config.threshold }"></i
            >{{
              run.value > config.threshold
                ? C("超过警戒阈值", "Above warning threshold")
                : C("安全区间", "Safe range")
            }}
            <small>/ {{ config.threshold }} {{ config.unit }}</small>
          </p>
          <svg
            viewBox="0 0 240 56"
            role="img"
            :aria-label="C('本轮指标曲线', 'Run metric history')"
          >
            <line
              x1="0"
              x2="240"
              :y1="48 - (config.threshold / config.peak) * 40"
              :y2="48 - (config.threshold / config.peak) * 40"
              stroke="#cb9967"
              stroke-dasharray="3 4"
              opacity=".6"
            />
            <polyline
              :points="trend"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
            />
          </svg>
        </div>
        <div class="ops-legend">
          <span>{{
            C(
              "拖动旋转 · 滚轮缩放 · 点击标注定位",
              "Drag to orbit · Scroll to zoom · Select labels to focus",
            )
          }}</span
          ><small>{{
            C("模拟演练 / 非真实控制", "SIMULATION / NO LIVE CONTROL")
          }}</small>
        </div>
        <div class="ops-narration">
          <span>{{ String(Math.max(1, run.index + 1)).padStart(2, "0") }}</span>
          <p>
            {{
              run.started
                ? L(config.narration[run.phase])
                : C(
                    "从全景进入事件现场，启动播放或切换手动处置。",
                    "Explore the scene, then start playback or switch to manual response.",
                  )
            }}
          </p>
        </div>
      </div>
      <aside class="ops-command">
        <div class="ops-panel-title">
          <span>{{ C("事件指挥", "INCIDENT COMMAND") }}</span
          ><b>{{
            run.started
              ? phaseNames[run.phase][locale === "en" ? "en" : "zh"]
              : C("待开始", "Ready")
          }}</b>
        </div>
        <p class="ops-asset">{{ config.asset }}</p>
        <h2>
          {{
            run.index >= 1
              ? C("事件处置任务", "Response task")
              : C("准备开始演练", "Ready for an exercise")
          }}
        </h2>
        <dl class="ops-facts">
          <div>
            <dt>{{ C("责任班组", "Assigned team") }}</dt>
            <dd>{{ L(config.owner) }}</dd>
          </div>
          <div>
            <dt>{{ secondary.label }}</dt>
            <dd>
              {{ secondary.value }} <small>{{ secondary.unit }}</small>
            </dd>
          </div>
          <div>
            <dt>{{ C("恢复目标", "Recovery target") }}</dt>
            <dd>≤ {{ config.threshold }} {{ config.unit }}</dd>
          </div>
        </dl>
        <div v-if="domain === 'flood'" class="ops-regional">
          <label
            >{{ C("调度方案", "Dispatch plan")
            }}<select
              v-model="waterPlan"
              :disabled="run.index >= 3 || !authorized || dataSource !== 'mock'"
              :aria-label="C('调度方案', 'Dispatch plan')"
            >
              <option v-for="(plan, key) in waterPlans" :key="key" :value="key">
                {{ L(plan) }}
              </option>
            </select></label
          >
          <p>
            {{
              C(
                "关闸防倒灌 → 强排与调蓄 → 通道复核",
                "Isolate backflow → Pump and store → Verify passage",
              )
            }}
          </p>
          <dl>
            <dt>{{ C("外江水位", "Outer river level") }}</dt>
            <dd>{{ water.outerLevel.toFixed(2) }} m</dd>
            <dt>{{ C("防倒灌闸", "Backflow gate") }}</dt>
            <dd>
              {{
                water.gateClosure >= 1
                  ? C("已关闭", "Closed")
                  : water.gateClosure > 0
                    ? C("关闭中", "Closing")
                    : C("开启", "Open")
              }}
            </dd>
            <dt>{{ C("强排泵组", "Drainage pumps") }}</dt>
            <dd>{{ water.pumps }} / 3</dd>
            <dt>{{ C("排水流量", "Discharge") }}</dt>
            <dd>{{ water.discharge }} m³/s</dd>
            <dt>{{ C("通道积水", "Passage flood depth") }}</dt>
            <dd>{{ water.depth.toFixed(2) }} m</dd>
            <dt>{{ C("公园蓄水", "Park storage depth") }}</dt>
            <dd>{{ water.storage.toFixed(2) }} m</dd>
            <dt>{{ C("完成转移", "People relocated") }}</dt>
            <dd>{{ water.transferred }} / 60</dd>
          </dl>
          <p>
            {{
              C(
                "固定演练情景；外江仍高，恢复后保持关闸。",
                "Fixed exercise; keep the gate closed while the outer river remains high.",
              )
            }}
          </p>
        </div>
        <div v-if="domain === 'basin'" class="ops-regional">
          <label
            >{{ C("泄洪方案", "Release plan")
            }}<select
              v-model="releasePlan"
              :disabled="run.index >= 3 || !authorized || dataSource !== 'mock'"
              :aria-label="C('泄洪方案', 'Release plan')"
            >
              <option
                v-for="(plan, key) in releasePlans"
                :key="key"
                :value="key"
              >
                {{ L(plan) }}
              </option>
            </select></label
          >
          <p>
            {{
              C(
                "比较预泄、梯级错峰与分洪蓄滞，执行后锁定方案。",
                "Compare advance release, staggered cascade and flood storage; the plan locks on dispatch.",
              )
            }}
          </p>
          <dl>
            <dt>{{ C("方案积水峰值", "Scenario flood peak") }}</dt>
            <dd>{{ basin.peakDepth.toFixed(2) }} m</dd>
            <dt>{{ C("排涝泵组", "Drainage pumps") }}</dt>
            <dd>{{ basin.pumpRunning ? "3 / 3" : "0 / 3" }}</dd>
            <dt>{{ C("下级库水位", "Lower reservoir") }}</dt>
            <dd>{{ basin.lowerLevel.toFixed(1) }} m</dd>
            <dt>{{ C("下泄流量", "Discharge") }}</dt>
            <dd>{{ basin.discharge }} m³/s</dd>
            <dt>{{ C("城镇积水深度", "Town flood depth") }}</dt>
            <dd>{{ basin.depth.toFixed(2) }} m</dd>
            <dt>{{ C("滞洪区蓄水", "Flood storage depth") }}</dt>
            <dd>{{ basin.storageDepth.toFixed(2) }} m</dd>
            <dt>{{ C("完成转移", "Evacuated") }}</dt>
            <dd>{{ basin.evacuated }} / 120</dd>
          </dl>
          <p>
            {{
              C(
                "示意曲线与范围，不代表水动力计算。",
                "Illustrative curves and extent, not hydraulic calculations.",
              )
            }}
          </p>
        </div>
        <div v-if="domain === 'district-fire'" class="ops-regional">
          <p class="ops-district-task">{{ districtTask }}</p>
          <dl>
            <dt>{{ C("消防力量到场", "Crews arrived") }}</dt>
            <dd>{{ deployment.arrived }} / 4</dd>
            <dt>{{ C("集合点人数", "Assembly count") }}</dt>
            <dd>{{ deployment.evacuated }} / 180</dd>
            <dt>{{ C("供水线路", "Water lines") }}</dt>
            <dd>{{ deployment.waterLines }} / 2</dd>
            <dt>{{ C("楼层搜查", "Floors searched") }}</dt>
            <dd>{{ deployment.searched }} / 12</dd>
            <dt>{{ C("举高救援", "Aerial ladder") }}</dt>
            <dd>
              {{
                deployment.ladder === 1
                  ? C("已展开", "Deployed")
                  : deployment.ladder > 0
                    ? C("展开中", "Deploying")
                    : C("待命", "Standby")
              }}
            </dd>
          </dl>
          <p>
            {{
              C(
                "双站协同，医疗接应；六层火场、双路供水与180人清点同步推进。",
                "Two stations and medical support; level 6 suppression, dual water lines and 180-person accountability.",
              )
            }}
          </p>
        </div>
        <div class="ops-action-box">
          <p>
            {{
              run.waiting
                ? C("等待你的决策", "YOUR ACTION REQUIRED")
                : closed
                  ? C("处置已完成", "RESPONSE COMPLETE")
                  : C("当前任务", "CURRENT TASK")
            }}
          </p>
          <strong>{{
            closed
              ? C("恢复验证通过", "Recovery verified")
              : run.waiting
                ? action
                : C("观察现场与监测指标", "Observe the scene and metrics")
          }}</strong
          ><button
            v-if="run.manual && authorized && !closed"
            class="ops-primary"
            :disabled="!run.waiting || busy || !!error || dataSource !== 'mock'"
            @click="respond"
          >
            {{
              run.waiting ? action : C("等待操作节点", "Waiting for checkpoint")
            }}
            <span>↗</span>
          </button>
          <p v-if="!authorized">
            {{
              C(
                "只读角色：可观看自动播放，不写入处置记录。",
                "Read-only playback: response records are not written.",
              )
            }}
          </p>
          <p v-else-if="!run.manual">
            {{
              C(
                "自动播放会依次执行确认、联动与复核。",
                "Guided playback performs acknowledgement, response and verification.",
              )
            }}
          </p>
        </div>
        <div class="ops-log-heading">
          {{ C("执行记录", "EXECUTION LOG") }}
          <span>{{ String(run.records.length).padStart(2, "0") }}</span>
        </div>
        <ol class="ops-log">
          <li v-for="record in run.records" :key="record.phase">
            <i></i>
            <div>
              <b>{{ L(phaseNames[record.phase]) }}</b
              ><small>{{ record.value.toFixed(1) }} {{ config.unit }}</small>
            </div>
            <time>{{
              new Date(record.at).toLocaleTimeString(
                locale === "en" ? "en-GB" : "zh-CN",
                { hour12: false },
              )
            }}</time>
          </li>
        </ol>
        <p v-if="!run.records.length" class="ops-empty">
          {{
            C(
              "启动后记录每个阶段的实际执行时间。",
              "Start to record the actual execution time of each phase.",
            )
          }}
        </p>
      </aside>
    </div>
    <div class="ops-transport">
      <div class="ops-playback">
        <button
          class="ops-primary"
          :disabled="
            run.waiting || closed || busy || !!error || dataSource !== 'mock'
          "
          @click="play"
        >
          {{ run.playing ? "Ⅱ" : "▶" }}
          {{ run.playing ? C("暂停", "Pause") : C("播放", "Play") }}</button
        ><button
          v-if="!run.manual"
          :disabled="closed || busy || !!error || dataSource !== 'mock'"
          @click="skip"
        >
          {{ C("下一阶段", "Next stage") }} →</button
        ><button :disabled="busy" @click="reset">
          ↺ {{ C("重置", "Reset") }}
        </button>
      </div>
      <label v-if="authorized" class="ops-manual"
        ><input
          v-model="run.manual"
          type="checkbox"
          :disabled="busy"
          @change="reset"
        />{{ C("手动处置", "Manual response") }}</label
      ><span class="ops-time"
        >{{ run.elapsed.toFixed(1) }} s
        <small>{{ C("场景时间", "scenario time") }}</small></span
      ><button :aria-expanded="settings" @click="settings = !settings">
        ⚙ {{ C("播放设置", "Presentation settings") }}
      </button>
    </div>
    <div v-if="settings" class="ops-settings">
      <label v-if="domain === 'flood'">
        {{ C("波浪速度", "Wave speed") }}
        <select v-model.number="waveSpeed" :aria-label="C('波浪速度', 'Wave speed')">
          <option :value="0">{{ C("静止", "Still") }}</option>
          <option :value="0.5">0.5×</option>
          <option :value="1">1×</option>
          <option :value="2">2×</option>
          <option :value="4">4×</option>
        </select>
      </label>
      <label
        >{{ C("倍速", "Speed")
        }}<select
          v-model.number="run.speed"
          :aria-label="C('剧情时间', 'Scenario time')"
        >
          <option :value="0.5">0.5×</option>
          <option :value="1">1×</option>
          <option :value="2">2×</option>
        </select></label
      ><label
        ><input v-model="autoQuality" type="checkbox" />{{
          C("自动降级", "Automatic quality")
        }}</label
      ><select v-model="quality" :aria-label="C('画质', 'Quality')">
        <option value="high">{{ C("高", "High") }}</option>
        <option value="medium">{{ C("中", "Medium") }}</option>
        <option value="low">{{ C("低", "Low") }}</option></select
      ><span>{{ fps.toFixed(0) }} FPS</span>
    </div>
    <ol class="ops-phases">
      <li
        v-for="(phase, index) in phases"
        :key="phase"
        :class="{
          current: run.started && run.index === index,
          done: run.index > index,
        }"
      >
        <span>{{
          run.index > index ? "✓" : String(index + 1).padStart(2, "0")
        }}</span
        >{{ L(phaseNames[phase]) }}
      </li>
    </ol>
    <section v-if="closed" class="ops-review">
      <p v-if="domain === 'flood'">
        {{ C("本轮方案：", "Selected plan: ") }}{{ L(waterPlans[waterPlan]) }} ·
        {{ C("公园保留蓄水", "Retained park storage") }}
        {{ water.storage.toFixed(2) }} m ·
        {{ C("转移清点", "Accountability") }} 60 / 60
      </p>
      <p v-if="domain === 'basin'">
        {{ C("本轮方案：", "Selected plan: ")
        }}{{ L(releasePlans[releasePlan]) }} ·
        {{ C("下游情景风险峰值", "Downstream scenario risk peak") }}
        {{ basin.peakDepth.toFixed(2) }} m
      </p>
      <header>
        <p class="ops-kicker">AFTER ACTION REVIEW</p>
        <h2>{{ C("事件复盘", "Incident review") }}</h2>
        <p>{{ L(config.outcome) }}</p>
      </header>
      <div class="ops-review-metrics">
        <article>
          <span>{{ C("峰值 → 恢复值", "Peak → recovered") }}</span
          ><strong
            >{{ run.peak.toFixed(1) }} → {{ run.value.toFixed(1) }}
            <small>{{ config.unit }}</small></strong
          >
        </article>
        <article>
          <span>{{ C("实际响应时间", "Actual response time") }}</span
          ><strong>{{ duration(1, 2) }}</strong>
        </article>
        <article>
          <span>{{ C("实际处置时间", "Actual resolution time") }}</span
          ><strong>{{ duration(3, 5) }}</strong>
        </article>
      </div>
      <small>{{
        C(
          "数据来自本轮模拟与操作记录。实际耗时包含暂停和人工等待，倍速与跳步会影响耗时；不代表工程计算或应急绩效。",
          "Values come from this simulated run. Actual times include pauses and operator waits; speed and skips affect them. These are not engineering results or response-performance ratings.",
        )
      }}</small
      ><RouterLink to="/dashboard"
        >{{ C("查看运营总览", "View operational overview") }} ↗</RouterLink
      >
    </section>
  </section>
</template>
