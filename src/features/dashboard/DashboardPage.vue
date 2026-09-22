<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useCampusStore } from "../../stores/campus";
import { useUiStore } from "../../stores/ui";
import { useAuthStore } from "../../stores/auth";
import ChartCard from "./ChartCard.vue";
import type { EChartsCoreOption } from "echarts/core";
const { t, locale } = useI18n();
const campus = useCampusStore();
const ui = useUiStore();
const auth = useAuthStore();
const help = ref(-1);
const focus = ref(0);
const actionError = ref("");
const timer = setInterval(() => {
  if (ui.demo) focus.value = (focus.value + 1) % 6;
}, 6500);
onBeforeUnmount(() => clearInterval(timer));
const keys = ["alarms", "online", "water", "temperature", "regions", "recent"];
const online = computed(
  () => campus.devices.filter((d) => d.status === "online").length,
);
function line(values: number[], threshold?: number): EChartsCoreOption {
  return {
    animation: false,
    color: ["#8be3b3"],
    tooltip: { trigger: "axis" },
    grid: { left: 45, right: 20, top: 25, bottom: 25 },
    xAxis: {
      type: "category",
      data: values.map((_, i) => i),
      axisLabel: { color: "#819a8d" },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#819a8d" },
      splitLine: { lineStyle: { color: "#273d32" } },
    },
    series: [
      {
        type: "line",
        data: values,
        smooth: true,
        showSymbol: false,
        areaStyle: { opacity: 0.15 },
        ...(threshold
          ? {
              markLine: {
                symbol: "none",
                data: [{ yAxis: threshold }],
                lineStyle: { color: "#f2b36e" },
              },
            }
          : {}),
      },
    ],
  };
}
const options = computed<EChartsCoreOption[]>(() => [
  line(
    Array.from(
      { length: 12 },
      (_, i) =>
        campus.alarms.filter(
          (a) =>
            a.ts > campus.now - (12 - i) * 10000 &&
            a.ts <= campus.now - (11 - i) * 10000,
        ).length,
    ),
  ),
  {
    animation: false,
    color: ["#8be3b3", "#35473e"],
    tooltip: { trigger: "item" },
    series: [
      {
        type: "pie",
        radius: ["60%", "82%"],
        label: { show: false },
        data: [
          { name: "Online", value: online.value },
          { name: "Offline", value: campus.deviceCount - online.value },
        ],
      },
    ],
  },
  line(
    campus.telemetry
      .filter((p) => p.metric === "water_level")
      .map((p) => p.value),
    4,
  ),
  line(
    campus.telemetry
      .filter((p) => p.metric === "temperature")
      .map((p) => p.value),
    60,
  ),
  {
    animation: false,
    color: ["#8be3b3"],
    grid: { left: 35, right: 15, bottom: 30, top: 20 },
    xAxis: {
      type: "category",
      data: campus.regions.map(
        (r) => r.name[locale.value === "en" ? "en" : "zh"],
      ),
      axisLabel: { color: "#93ab9e" },
    },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "#273d32" } } },
    series: [
      {
        type: "bar",
        barWidth: 24,
        data: campus.regions.map(
          (r) => campus.devices.filter((d) => d.zoneId === r.id).length,
        ),
      },
    ],
  },
]);
async function update(id: string, status: "ack" | "resolved") {
  try {
    if (!auth.allows(["admin", "operator"])) return;
    await campus.updateAlarm(id, status, auth.role ?? "operator");
  } catch (error) {
    actionError.value = String(error);
  }
}
</script>
<template>
  <section class="page dashboard-page">
    <div class="page-heading">
      <div>
        <p class="eyebrow">ATLAS / LIVE OPERATIONS</p>
        <h1>{{ t("dashboard.title") }}</h1>
        <p>{{ t("dashboard.subtitle") }}</p>
      </div>
      <label
        ><input v-model="ui.demo" type="checkbox" />
        {{ t("dashboard.demo") }}</label
      >
    </div>
    <p class="error-text" role="alert" v-if="campus.error || actionError">
      {{ campus.error || actionError }}
    </p>
    <div class="summary-strip">
      <span
        >{{ t("dashboard.devices") }} <b>{{ campus.deviceCount }}</b></span
      ><span
        >{{ t("dashboard.active") }} <b>{{ campus.alarmCount }}</b></span
      ><span>{{ new Date(campus.now).toLocaleTimeString() }}</span
      ><label
        >{{ t("common.speed") }}
        <select
          :value="campus.speed"
          @change="
            campus.setSpeed(Number(($event.target as HTMLSelectElement).value))
          "
        >
          <option v-for="speed in [1, 5, 10]" :key="speed">
            {{ speed }}
          </option></select
        >×</label
      >
    </div>
    <div class="data-grid">
      <article
        v-for="(key, index) in keys"
        :key="key"
        class="data-card"
        :class="{ spotlight: ui.demo && focus === index }"
      >
        <header>
          <h3>{{ t(`dashboard.${key}`) }}</h3>
          <button
            :aria-label="`${t('dashboard.help')} ${t(`dashboard.${key}`)}`"
            @click="help = help === index ? -1 : index"
          >
            ?
          </button>
        </header>
        <p v-if="help === index" class="chart-help">
          {{ t(`dashboard.hint${index}`) }}
        </p>
        <strong v-if="index === 1"
          >{{
            ((online / Math.max(1, campus.deviceCount)) * 100).toFixed(1)
          }}%</strong
        ><strong v-if="index === 2"
          >{{ campus.latest("water_level").toFixed(2) }}
          <small>m</small></strong
        ><strong v-if="index === 3"
          >{{ campus.latest("temperature").toFixed(1) }}
          <small>°C</small></strong
        ><ChartCard
          v-if="index < 5"
          :option="options[index]"
          :aria-label="t(`dashboard.${key}`)"
        />
        <div v-else class="alarm-list">
          <p v-if="!campus.alarms.length">{{ t("common.empty") }}</p>
          <div v-for="alarm in campus.alarms.slice(0, 5)" :key="alarm.id">
            <span class="severity">{{ alarm.level }}</span
            ><span
              >{{ alarm.title[locale === "en" ? "en" : "zh"]
              }}<small
                >{{ alarm.deviceId }} ·
                {{
                  t(`story.${alarm.status === "open" ? "alarm" : alarm.status}`)
                }}</small
              ></span
            ><button
              v-if="alarm.status !== 'resolved'"
              v-permission="['admin', 'operator']"
              @click="
                update(alarm.id, alarm.status === 'open' ? 'ack' : 'resolved')
              "
            >
              {{
                t(
                  alarm.status === "open"
                    ? "dashboard.acknowledge"
                    : "dashboard.resolve",
                )
              }}
            </button>
          </div>
        </div>
      </article>
    </div>
    <div v-if="ui.demo" class="narration">
      <b>{{ focus + 1 }} / 6 · {{ t(`dashboard.${keys[focus]}`) }}</b
      ><span>{{ t(`dashboard.hint${focus}`) }}</span
      ><button @click="focus = (focus + 1) % 6">→</button>
    </div>
  </section>
</template>
