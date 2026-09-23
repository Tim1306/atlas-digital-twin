<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useCampusStore } from "../../stores/campus";
import { useUiStore } from "../../stores/ui";
import { useAuthStore } from "../../stores/auth";
import ChartCard from "./ChartCard.vue";
import { graphic } from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
const { t, locale } = useI18n();
const campus = useCampusStore();
const ui = useUiStore();
const auth = useAuthStore();
const help = ref(-1);
const focus = ref(0);
const actionError = ref("");
const timer = setInterval(() => {
  if (ui.demo && !document.hidden) focus.value = (focus.value + 1) % 6;
}, 6500);
onBeforeUnmount(() => clearInterval(timer));
watch(
  () => ui.demo,
  () => {
    focus.value = 0;
  },
);
const keys = ["alarms", "online", "water", "temperature", "regions", "recent"];
const online = computed(
  () => campus.devices.filter((d) => d.status === "online").length,
);
function chartPalette() {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    text: token("--muted"),
    grid: token("--line"),
    accent: token("--accent"),
    blue: token("--blue"),
    amber: token("--warning"),
    surface: token("--panel"),
  };
}
const palette = ref(chartPalette());
watch(
  () => ui.theme,
  () => {
    palette.value = chartPalette();
  },
  { flush: "post" },
);
const rate = computed(() =>
  ((online.value / Math.max(1, campus.deviceCount)) * 100).toFixed(1),
);
const kpis = computed(() => [
  { label: "devices", value: campus.deviceCount, unit: "", tone: "green" },
  { label: "online", value: rate.value, unit: "%", tone: "green" },
  { label: "active", value: campus.alarmCount, unit: "", tone: "amber" },
  {
    label: "water",
    value: campus.latest("water_level").toFixed(2),
    unit: "m",
    tone: "blue",
  },
  {
    label: "temperature",
    value: campus.latest("temperature").toFixed(1),
    unit: "°C",
    tone: "amber",
  },
]);
function line(
  values: [number, number][],
  name: string,
  unit: string,
  color: string,
  threshold?: number,
): EChartsCoreOption {
  const p = palette.value;
  return {
    animationDurationUpdate: 450,
    color: [color],
    textStyle: { fontFamily: "sans-serif", color: p.text },
    tooltip: {
      trigger: "axis",
      backgroundColor: p.surface,
      borderColor: p.grid,
      textStyle: { color: p.text },
      valueFormatter: (value: number) => `${value} ${unit}`,
    },
    legend: {
      top: 0,
      left: 0,
      icon: "roundRect",
      itemWidth: 14,
      itemHeight: 4,
      textStyle: { color: p.text },
    },
    grid: { left: 40, right: 20, top: 52, bottom: 44 },
    xAxis: {
      type: "time",
      min: campus.now - 120000,
      max: campus.now,
      name: t("dashboard.time"),
      nameLocation: "middle",
      nameGap: 28,
      nameTextStyle: { color: p.text, fontSize: 10 },
      axisLine: { lineStyle: { color: p.grid } },
      axisTick: { show: false },
      axisLabel: {
        color: p.text,
        hideOverlap: true,
        fontSize: 10,
        showMaxLabel: false,
        formatter: (value: number) =>
          new Date(value).toLocaleTimeString(
            locale.value === "en" ? "en-GB" : "zh-CN",
            { hour12: false },
          ),
      },
      splitLine: { show: false },
      splitNumber: 3,
      minInterval: 30000,
    },
    yAxis: {
      type: "value",
      name: unit,
      min: 0,
      max: threshold
        ? (v: { max: number }) => Math.max(threshold * 1.2, v.max * 1.1)
        : undefined,
      minInterval: threshold ? undefined : 1,
      nameTextStyle: { color: p.text, fontSize: 10 },
      axisLabel: { color: p.text, fontSize: 10 },
      splitNumber: 3,
      splitLine: { lineStyle: { color: p.grid, type: "dashed" } },
    },
    series: [
      {
        name,
        type: "line",
        data: values,
        smooth: 0.25,
        showSymbol: values.length < 2,
        symbolSize: 7,
        lineStyle: { width: 3, shadowColor: `${color}55`, shadowBlur: 8 },
        areaStyle: {
          color: new graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: `${color}60` },
            { offset: 1, color: `${color}03` },
          ]),
        },
        ...(threshold
          ? {
              markLine: {
                silent: true,
                symbol: "none",
                data: [{ yAxis: threshold }],
                label: {
                  position: "insideEndTop",
                  formatter: `${t("dashboard.threshold")} ${threshold} ${unit}`,
                  color: p.amber,
                  fontSize: 10,
                },
                lineStyle: { color: p.amber, type: "dashed", width: 1.5 },
              },
            }
          : {}),
      },
    ],
  };
}
const options = computed<EChartsCoreOption[]>(() => {
  const p = palette.value;
  return [
    line(
      Array.from({ length: 12 }, (_, i) => [
        campus.now - (11 - i) * 10000,
        campus.alarms.filter(
          (a) =>
            a.ts > campus.now - (12 - i) * 10000 &&
            a.ts <= campus.now - (11 - i) * 10000,
        ).length,
      ]),
      t("dashboard.alarms"),
      t("dashboard.events"),
      p.accent,
    ),
    {
      color: [p.accent, p.grid],
      tooltip: {
        trigger: "item",
        backgroundColor: p.surface,
        borderColor: p.grid,
        textStyle: { color: p.text },
      },
      legend: {
        bottom: 0,
        textStyle: { color: p.text },
        icon: "circle",
        itemWidth: 8,
      },
      graphic: [
        {
          type: "text",
          left: "center",
          top: "39%",
          style: {
            text: `${rate.value}%`,
            fill: p.accent,
            font: "600 28px sans-serif",
          },
        },
      ],
      series: [
        {
          type: "pie",
          radius: ["66%", "80%"],
          center: ["50%", "44%"],
          label: { show: false },
          itemStyle: {
            borderRadius: 6,
            borderColor: p.surface,
            borderWidth: 3,
          },
          data: [
            { name: t("dashboard.available"), value: online.value },
            {
              name: t("dashboard.unavailable"),
              value: campus.deviceCount - online.value,
            },
          ],
        },
      ],
    },
    line(
      campus.telemetry
        .filter((p) => p.metric === "water_level")
        .map((p) => [p.ts, p.value]),
      t("dashboard.water"),
      "m",
      p.blue,
      4,
    ),
    line(
      campus.telemetry
        .filter((p) => p.metric === "temperature")
        .map((p) => [p.ts, p.value]),
      t("dashboard.temperature"),
      "°C",
      p.amber,
      60,
    ),
    {
      tooltip: {
        trigger: "axis",
        backgroundColor: p.surface,
        borderColor: p.grid,
        textStyle: { color: p.text },
      },
      grid: { left: 10, right: 35, bottom: 30, top: 30, containLabel: true },
      xAxis: {
        type: "value",
        name: t("dashboard.count"),
        nameLocation: "middle",
        nameGap: 24,
        nameTextStyle: { color: p.text, fontSize: 10 },
        axisLabel: { color: p.text },
        splitLine: { lineStyle: { color: p.grid, type: "dashed" } },
      },
      yAxis: {
        type: "category",
        axisLine: { show: false },
        axisTick: { show: false },
        data: campus.regions.map(
          (r) => r.name[locale.value === "en" ? "en" : "zh"],
        ),
        axisLabel: { color: p.text },
      },
      series: [
        {
          name: t("dashboard.devices"),
          type: "bar",
          barWidth: 14,
          showBackground: true,
          backgroundStyle: { color: p.grid, opacity: 0.25, borderRadius: 4 },
          itemStyle: {
            borderRadius: [0, 4, 4, 0],
            color: new graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: p.blue },
              { offset: 1, color: p.accent },
            ]),
          },
          label: { show: true, position: "right", color: p.text },
          data: campus.regions.map(
            (r) => campus.devices.filter((d) => d.zoneId === r.id).length,
          ),
        },
      ],
    },
  ];
});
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
        <p class="eyebrow">ATLAS / {{ t("dashboard.live") }}</p>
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
    <div class="dashboard-meta summary-strip">
      <span class="live-label"><i></i>{{ t("dashboard.live") }}</span>
      <time>{{
        new Date(campus.now).toLocaleTimeString(
          locale === "en" ? "en-GB" : "zh-CN",
          { hour12: false },
        )
      }}</time>
      <small>{{ t("common.mock") }}</small>
      <label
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
        >×
      </label>
    </div>
    <div class="kpi-strip">
      <article
        v-for="item in kpis"
        :key="item.label"
        :class="`kpi-${item.tone}`"
      >
        <span>{{ t(`dashboard.${item.label}`) }}</span>
        <strong
          >{{ campus.loading ? "—" : item.value
          }}<small>{{ item.unit }}</small></strong
        >
        <i aria-hidden="true"></i>
      </article>
    </div>
    <div v-if="ui.demo" class="demo-stages" :aria-label="t('dashboard.stage')">
      <button
        v-for="(key, index) in keys"
        :key="key"
        :class="{ active: focus === index, complete: focus > index }"
        :aria-current="focus === index ? 'step' : undefined"
        @click="focus = index"
      >
        <b>{{ String(index + 1).padStart(2, "0") }}</b
        >{{ t(`dashboard.${key}`) }}
      </button>
    </div>
    <div class="data-grid">
      <article
        v-for="(key, index) in keys"
        :key="key"
        class="data-card"
        :class="[{ spotlight: ui.demo && focus === index }, `card-${key}`]"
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
        <p
          class="card-context"
          v-if="index === 0 || index === 2 || index === 3"
        >
          {{
            t(index === 0 ? "dashboard.alarmNote" : "dashboard.telemetryNote")
          }}
        </p>
        <ChartCard
          v-if="index < 5"
          :option="options[index]"
          :aria-label="t(`dashboard.${key}`)"
        />
        <div v-else class="alarm-list">
          <p v-if="!campus.alarms.length">{{ t("common.empty") }}</p>
          <div v-for="alarm in campus.alarms.slice(0, 5)" :key="alarm.id">
            <span class="severity" :class="`severity-${alarm.level}`">{{
              alarm.level
            }}</span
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
    <div v-if="ui.demo" class="narration" aria-live="polite">
      <b>{{ focus + 1 }} / 6 · {{ t(`dashboard.${keys[focus]}`) }}</b
      ><span>{{ t(`dashboard.hint${focus}`) }}</span
      ><button
        :aria-label="t('dashboard.next')"
        @click="focus = (focus + 1) % 6"
      >
        →
      </button>
    </div>
  </section>
</template>
