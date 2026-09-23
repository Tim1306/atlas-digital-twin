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
    if (action.type === "telemetry") campus.inject(action.metric, action.value);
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
  previous = now;
}, 100);
onBeforeUnmount(() => {
  disposed = true;
  clearInterval(timer);
  director.pause();
  repositories.telemetry.reset();
});
async function reset() {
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
  if (dataSource === "mock") director.skip();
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
    <div class="story-controls">
      <button @click="director.playing ? director.pause() : play()">
        {{ t(director.playing ? "story.pause" : "story.play") }}</button
      ><button @click="skip">{{ t("story.skip") }}</button
      ><button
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
      <button @click="reset">{{ t("story.reset") }}</button
      ><select
        :aria-label="t('story.elapsed')"
        :value="director.speed"
        @change="
          director.setSpeed(Number(($event.target as HTMLSelectElement).value))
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
    <progress
      :value="director.time"
      :max="director.duration"
      :aria-label="t('story.elapsed')"
    ></progress>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <p v-if="auth.role === 'viewer'">{{ t("story.readOnly") }}</p>
    <div class="story-stage">
      <StoryScene
        :domain="domain"
        :parameters="parameters"
        :particles="particles"
        :camera="camera"
        @fps="fps = $event"
        @failure="error = $event"
      />
      <aside class="story-overlay">
        <p class="eyebrow">{{ t("story.telemetry") }}</p>
        <strong
          >{{
            campus
              .latest(
                domain === "flood"
                  ? "water_level"
                  : domain === "fire"
                    ? "temperature"
                    : "vibration",
              )
              .toFixed(2)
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
    <div class="review-grid">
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
        <p>{{ t("story.scope") }}: {{ t("story.target") }}</p>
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
