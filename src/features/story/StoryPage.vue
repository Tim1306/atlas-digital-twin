<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { StoryDirector } from "./StoryDirector";
import { scripts, overviewCamera } from "./scripts";
import type { Domain } from "./scripts";
import type { CameraCommand, Localized, StoryStep } from "../../types/domain";
import { useCampusStore } from "../../stores/campus";
import { useAuthStore } from "../../stores/auth";
import { useUiStore } from "../../stores/ui";
import { repositories, dataSource } from "../../api/repositories";
import StoryScene from "./StoryScene.vue";
const domain = useRoute().params.domain as Domain;
const { t, locale } = useI18n();
const campus = useCampusStore();
const auth = useAuthStore();
const ui = useUiStore();
const parameters = reactive<Record<string, number>>({});
const particles = reactive<Record<string, boolean>>({});
const camera = ref<CameraCommand | null>(null);
const messages = ref<Localized[]>([]);
const error = ref("");
const fps = ref(0);
const manual = ref(false);
const resetting = ref(false);
const settingsOpen = ref(false);
const isFlood = domain === "flood";
const copy = (zh: string, en: string) => (locale.value === "en" ? en : zh);
const level = computed(() => parameters.waterLevel ?? 2.8);
const floodStage = computed(
  () => scripts[domain][director.index]?.id ?? "idle",
);
const waiting = computed(
  () =>
    manual.value && ["alarm", "flood", "recovery"].includes(floodStage.value),
);
const nextAction = computed(() =>
  floodStage.value === "alarm"
    ? copy("确认告警并定位", "Acknowledge and locate")
    : floodStage.value === "flood"
      ? copy("启动排水泵", "Start drainage pump")
      : floodStage.value === "recovery"
        ? copy("确认恢复并关闭事件", "Verify recovery and close")
        : floodStage.value === "resolved"
          ? copy("本轮已完成", "Run completed")
          : copy("等待处置节点", "Waiting for checkpoint"),
);
function respond() {
  if (
    !waiting.value ||
    !auth.allows(["admin", "operator"]) ||
    dataSource !== "mock" ||
    resetting.value
  )
    return;
  director.skip();
  if (floodStage.value !== "resolved") director.play();
}
async function changeMode() {
  await reset();
}

const alarmId = ref("");
const runId = ref(crypto.randomUUID());
let queue = Promise.resolve();
let disposed = false;
const director = reactive(new StoryDirector(scripts[domain], execute));
function enqueue(action: () => Promise<void>) {
  queue = queue
    .then(async () => {
      if (!disposed) await action();
    })
    .catch((cause) => {
      error.value = cause instanceof Error ? cause.message : String(cause);
      director.pause();
    });
}
function execute(step: StoryStep) {
  if (step.camera)
    camera.value = {
      position: [...step.camera.position],
      target: [...step.camera.target],
    };
  campus.story = domain;
  messages.value.push(step.text);
  for (const action of step.actions ?? []) {
    if (action.type === "parameter") parameters[action.key] = action.value;
    if (action.type === "particle") particles[action.kind] = action.enabled;
    if (action.type === "telemetry") {
      campus.inject(action.metric, action.value);
      if (isFlood && action.metric === "water_level")
        parameters.waterLevel = action.value;
    }
    if (action.type === "message") messages.value.push(action.text);
    if (action.type === "alarm" && auth.allows(["admin", "operator"])) {
      const id = `${domain}-${runId.value}`;
      alarmId.value = id;
      const ts = campus.now;
      enqueue(async () => {
        await repositories.alarms.inject({
          id,
          level: action.level,
          type: domain,
          deviceId: "device-1",
          zoneId: "zone-1",
          title: { zh: action.title.zh, en: action.title.en },
          ts,
          status: "open",
          timeline: [{ ts, action: "open" }],
        });
        campus.alarms = await repositories.alarms.list();
      });
    }
    if (
      action.type === "incident" &&
      action.status !== "occurred" &&
      alarmId.value &&
      auth.allows(["admin", "operator"])
    ) {
      const id = alarmId.value;
      const status = action.status === "resolved" ? "resolved" : "ack";
      const ts = campus.now;
      enqueue(async () => {
        await repositories.alarms.update(
          id,
          status,
          ts,
          auth.role ?? "operator",
        );
        campus.alarms = await repositories.alarms.list();
      });
    }
  }
}
let previous = performance.now();
const timer = setInterval(() => {
  const now = performance.now();
  if (!document.hidden)
    director.advance(Math.min((now - previous) / 1000, 0.5));
  if (isFlood && waiting.value) director.pause();
  previous = now;
}, 100);
onBeforeUnmount(() => {
  disposed = true;
  clearInterval(timer);
  director.pause();
  repositories.telemetry.reset();
});
async function reset() {
  resetting.value = true;
  director.pause();
  await queue;
  director.reset();
  Object.keys(parameters).forEach((key) => delete parameters[key]);
  Object.keys(particles).forEach((key) => delete particles[key]);
  messages.value = [];
  camera.value = {
    position: [...overviewCamera.position],
    target: [...overviewCamera.target],
  };
  alarmId.value = "";
  runId.value = crypto.randomUUID();
  repositories.telemetry.reset();
  error.value = "";
  resetting.value = false;
}
const current = computed(() => scripts[domain][director.index]);
const lang = computed(() => (locale.value === "en" ? "en" : "zh"));
function duration(from: string, to: string) {
  const a = director.records.find((r) => r.stepId === from);
  const b = director.records.find((r) => r.stepId === to);
  return a && b
    ? `${((b.executedAt - a.executedAt) / 1000).toFixed(1)} s`
    : "—";
}
const timeline = computed(() =>
  director.records.filter((r) =>
    ["occurred", "alarm", "ack", "handling", "resolved"].includes(r.stepId),
  ),
);
function play() {
  if (resetting.value || (isFlood && waiting.value)) return;
  if (dataSource !== "mock") {
    error.value = t("story.mockOnly");
    return;
  }
  director.play();
}
function handleIncident() {
  if (!auth.allows(["admin", "operator"]) || dataSource !== "mock") return;
  while (
    director.index < scripts[domain].findIndex((step) => step.id === "handling")
  )
    director.skip();
}
function skip() {
  if (dataSource === "mock" && !resetting.value && !(isFlood && manual.value))
    director.skip();
}
</script>
<template>
  <section class="page story-page">
    <div class="page-heading">
      <div>
        <p class="eyebrow">
          ATLAS / {{ t("common.business") }} · {{ domain.toUpperCase() }}
        </p>
        <h1>{{ t(`story.${domain}`) }}</h1>
      </div>
      <RouterLink to="/dashboard">{{ t("common.overview") }} ↗</RouterLink>
    </div>
    <div v-if="isFlood" class="flood-intro">
      <span>01 / {{ copy("东侧地下入口", "East underground entrance") }}</span>
      <p>
        {{
          copy(
            "观察水位 → 确认风险 → 启泵排水 → 验证恢复",
            "Observe → Acknowledge → Drain → Verify recovery",
          )
        }}
      </p>
      <small>{{
        copy(
          "模拟水位与示意场景，不作为水动力分析结果",
          "Simulated level and illustrative scene; not a hydraulic analysis",
        )
      }}</small>
    </div>
    <div class="story-controls">
      <label v-if="isFlood && auth.role !== 'viewer'"
        ><input
          v-model="manual"
          type="checkbox"
          :disabled="resetting"
          @change="changeMode"
        />{{ copy("手动处置", "Manual response") }}</label
      >
      <button
        :disabled="resetting || (isFlood && waiting)"
        @click="director.playing ? director.pause() : play()"
      >
        {{ t(director.playing ? "story.pause" : "story.play") }}</button
      ><button v-if="!isFlood || !manual" :disabled="resetting" @click="skip">
        {{ t("story.skip") }}</button
      ><button
        v-if="!isFlood"
        v-permission="['admin', 'operator']"
        :disabled="
          director.index >=
          scripts[domain].findIndex((step) => step.id === 'handling')
        "
        @click="handleIncident"
      >
        {{
          t(
            domain === "flood"
              ? "story.opening"
              : domain === "fire"
                ? "story.sprinkler"
                : "story.repair",
          )
        }}
      </button>
      <button :disabled="resetting" @click="reset">
        {{ t("story.reset") }}
      </button>
      <button
        v-if="isFlood"
        :aria-expanded="settingsOpen"
        @click="settingsOpen = !settingsOpen"
      >
        {{ copy("演示设置", "Presentation settings") }}
      </button>
      <div
        v-show="!isFlood || settingsOpen"
        class="story-settings"
        :class="{ 'story-settings-inline': !isFlood }"
      >
        <select
          :aria-label="t('story.elapsed')"
          :value="director.speed"
          @change="
            director.setSpeed(
              Number(($event.target as HTMLSelectElement).value),
            )
          "
        >
          <option v-for="speed in [0.5, 1, 2]" :key="speed" :value="speed">
            {{ speed }}×
          </option></select
        ><span>{{ director.time.toFixed(1) }} / {{ director.duration }} s</span
        ><label
          ><input v-model="ui.autoQuality" type="checkbox" />
          {{ t("common.auto") }}</label
        ><select v-model="ui.quality" :aria-label="t('common.quality')">
          <option
            v-for="quality in ['high', 'medium', 'low']"
            :key="quality"
            :value="quality"
          >
            {{ t(`common.${quality}`) }}
          </option></select
        ><span>{{ fps.toFixed(0) }} FPS</span>
      </div>
    </div>
    <progress
      :value="director.time"
      :max="director.duration"
      :aria-label="t('story.elapsed')"
    ></progress>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <p v-if="auth.role === 'viewer'">{{ t("story.readOnly") }}</p>
    <div :class="{ 'flood-workspace': isFlood }">
      <div class="story-stage">
        <StoryScene
          :domain="domain"
          :parameters="parameters"
          :particles="particles"
          :camera="camera"
          @fps="fps = $event"
          @failure="error = $event"
        />
        <aside v-if="!isFlood" class="story-overlay">
          <p class="eyebrow">{{ t("story.telemetry") }}</p>
          <strong
            >{{
              (isFlood
                ? level
                : campus.latest(
                    domain === "flood"
                      ? "water_level"
                      : domain === "fire"
                        ? "temperature"
                        : "vibration",
                  )
              ).toFixed(2)
            }}
            {{
              domain === "flood" ? "m" : domain === "fire" ? "°C" : "mm/s"
            }}</strong
          >
          <p>{{ t("common.quality") }}: {{ t(`common.${ui.quality}`) }}</p>
          <p v-if="domain === 'phm'">
            {{ t("story.workorder") }} ·
            {{
              t(
                `story.${["pending", "created", "assigned", "repairing", "completed"][parameters.order ?? 0]}`,
              )
            }}
          </p>
          <p v-if="alarmId" class="severity">
            {{ domain === "fire" ? "B1" : "B2" }} ·
            {{
              t(
                director.index === scripts[domain].length - 1
                  ? "story.resolved"
                  : "story.alarm",
              )
            }}
          </p>
        </aside>
        <div class="stage-narration">
          {{ current?.text[lang] ?? t("story.noReport") }}
        </div>
      </div>
      <aside v-if="isFlood" class="flood-response data-card">
        <p class="eyebrow">{{ copy("当前事件 / B2", "CURRENT EVENT / B2") }}</p>
        <h2>{{ copy("地下入口进水风险", "Underground ingress risk") }}</h2>
        <p>
          {{
            copy(
              "监测点 WL-01 · 排水泵 P-01",
              "Monitor WL-01 · Drainage pump P-01",
            )
          }}
        </p>
        <div class="flood-reading">
          <strong>{{ level.toFixed(1) }} <small>m</small></strong
          ><span>{{
            level > 4
              ? copy("超过警戒线", "Above warning level")
              : copy("安全区间", "Safe range")
          }}</span>
        </div>
        <meter
          min="0"
          max="7"
          low="0"
          high="4"
          optimum="2.8"
          :value="level"
          :aria-label="copy('入口水位', 'Entrance water level')"
        />
        <p>
          {{
            copy(
              "警戒水位 4.0 m · 恢复目标 ≤ 2.8 m",
              "Warning 4.0 m · Recovery target ≤ 2.8 m",
            )
          }}
        </p>
        <dl>
          <dt>{{ copy("排水泵", "Drainage pump") }}</dt>
          <dd>
            {{
              particles.water
                ? copy("运行中", "Running")
                : copy("待机", "Standby")
            }}
          </dd>
          <dt>{{ copy("事件状态", "Event state") }}</dt>
          <dd>
            {{
              floodStage === "resolved"
                ? copy("已关闭", "Closed")
                : director.index < 2
                  ? copy("监测中", "Monitoring")
                  : director.index < 3
                    ? copy("待确认", "Awaiting acknowledgement")
                    : copy("处置中", "Responding")
            }}
          </dd>
        </dl>
        <button
          v-if="manual"
          :disabled="!waiting || resetting || dataSource !== 'mock'"
          @click="respond"
        >
          {{ nextAction }}
        </button>
        <p role="status">
          {{
            manual
              ? waiting
                ? copy("等待操作后继续演示", "Waiting for your action")
                : copy(
                    "正在观察水位变化，达到处置节点后可操作",
                    "Observe the level; controls unlock at response checkpoints",
                  )
              : copy(
                  "自动讲解将依次演示确认、启泵和恢复。切换手动处置会重置本轮。",
                  "Guided playback demonstrates acknowledgement, drainage and recovery. Changing mode resets this run.",
                )
          }}
        </p>
        <button @click="camera = { position: [21, 10, 8], target: [12, 0, 0] }">
          {{ copy("定位地下入口", "Locate entrance") }}
        </button>
      </aside>
    </div>
    <ol v-if="isFlood" class="flood-stages">
      <li
        v-for="(label, index) in [
          copy('降雨监测', 'Monitor'),
          copy('风险告警', 'Alert'),
          copy('确认定位', 'Locate'),
          copy('启泵排水', 'Drain'),
          copy('恢复复盘', 'Review'),
        ]"
        :key="label"
        :class="{
          active:
            index ===
            (director.index < 2
              ? 0
              : director.index < 3
                ? 1
                : director.index < 5
                  ? 2
                  : director.index < 7
                    ? 3
                    : 4),
        }"
      >
        <span>0{{ index + 1 }}</span
        >{{ label }}
      </li>
    </ol>
    <div v-if="!isFlood || floodStage === 'resolved'" class="review-grid">
      <article v-if="isFlood" class="data-card flood-result">
        <h2>{{ copy("处置结果", "Response outcome") }}</h2>
        <p>
          {{
            copy(
              "东侧地下入口 · WL-01 / P-01",
              "East underground entrance · WL-01 / P-01",
            )
          }}
        </p>
        <strong>6.2 m → {{ level.toFixed(1) }} m</strong>
        <p>
          {{
            copy(
              "已确认告警、启动排水、验证水位恢复；排水泵已回到待机。",
              "Alarm acknowledged, drainage activated and recovery verified; pump returned to standby.",
            )
          }}
        </p>
        <small>{{
          copy(
            "下方为实际操作耗时；时间线另列剧情时间。倍速、暂停和跳步会改变耗时。",
            "Durations below are wall-clock times; the timeline also lists scenario time. Playback speed, pauses and skips affect duration.",
          )
        }}</small>
      </article>
      <article class="data-card">
        <h2>{{ t("story.report") }}</h2>
        <div class="summary-strip">
          <span
            >{{ t("story.response") }}
            <b>{{ duration("alarm", "ack") }}</b></span
          ><span
            >{{ t("story.handling") }}
            <b>{{ duration("handling", "resolved") }}</b></span
          >
        </div>
        <p>
          {{ t("story.scope") }}:
          {{
            isFlood
              ? copy("东侧地下入口一处", "One east underground entrance")
              : t("story.target")
          }}
        </p>
        <ol class="timeline">
          <li v-for="record in timeline" :key="record.stepId">
            <b>{{
              t(
                `story.${record.stepId === "handling" ? "handlingLabel" : record.stepId}`,
              )
            }}</b
            ><time>{{ new Date(record.executedAt).toLocaleTimeString() }}</time
            ><small>{{ t("story.elapsed") }} {{ record.scenarioTime }} s</small>
          </li>
        </ol>
        <p v-if="!timeline.length">{{ t("story.noReport") }}</p>
      </article>
      <article class="data-card">
        <h2>{{ t("story.notifications") }}</h2>
        <p v-for="(message, i) in messages.slice(-5)" :key="i">
          {{ message[lang] }}
        </p>
      </article>
    </div>
  </section>
</template>
