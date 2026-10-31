<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from "vue";
import { useI18n } from "vue-i18n";
import { useUiStore } from "../../stores/ui";
import { useAuthStore } from "../../stores/auth";
import { createRiverRenderer, type RiverFrame } from "./riverRenderer";
import { riverTourStages, riverTourDuration } from "./riverTour";
import { riverDefaults, type RiverView } from "./riverModel";
import {
  patrolPoints,
  patrolStages,
  createPatrolCases,
  advancePatrol,
  type PatrolId,
  type PatrolStatus,
} from "./riverPatrol";
import "./river.css";
const { locale } = useI18n(),
  ui = useUiStore(),
  auth = useAuthStore();
const text = (zh: string, en: string) => (locale.value === "zh" ? zh : en);
const host = ref<HTMLElement | null>(null),
  ready = ref(false),
  failed = ref(false),
  panel = ref(false),
  workbench = ref(false),
  inspection = ref(false),
  recordedAt = ref(""),
  view = ref<RiverView>("overview");
const settings = reactive({ ...riverDefaults });
const cases = reactive(createPatrolCases());
const selected = ref<PatrolId>("bank");
const activePoint = computed(() =>
  patrolPoints.find((p) => p.id === selected.value)!,
);
const closedCount = computed(
  () => patrolPoints.filter((p) => cases[p.id].status === "closed").length,
);
const statusText = (status: PatrolStatus) =>
  text(
    {
      pending: "待核查",
      recorded: "已记录",
      dispatched: "已派单",
      treated: "待复核",
      closed: "已归档",
    }[status],
    {
      pending: "To inspect",
      recorded: "Recorded",
      dispatched: "Dispatched",
      treated: "To verify",
      closed: "Archived",
    }[status],
  );
const nextText = (status: PatrolStatus) =>
  text(
    {
      pending: "记录异常",
      recorded: "派单处置",
      dispatched: "完成处置",
      treated: "复核归档",
      closed: "已归档",
    }[status],
    {
      pending: "Record issue",
      recorded: "Dispatch work",
      dispatched: "Complete work",
      treated: "Verify and archive",
      closed: "Archived",
    }[status],
  );
function selectPoint(id: PatrolId) {
  workbench.value = true;
  panel.value = false;
  go(patrolPoints.find((p) => p.id === id)!.view);
  selected.value = id;
}
function progressCase() {
  if (!advancePatrol(cases[selected.value], auth.role !== "viewer", Date.now()))
    return;
  engine?.setResolved(
    Object.fromEntries(
      patrolPoints.map((p) => [
        p.id,
        ["treated", "closed"].includes(cases[p.id].status),
      ]),
    ),
  );
}

const frame = ref<RiverFrame>({
  moving: false,
  view: "overview",
  reach: "channel",
  tour: { status: "idle", time: 0, stage: 0 },
  underwater: false,
  depth: 0,
  fps: 0,
  points: [],
  marker: { x: 0, y: 0, visible: false },
});
const views: { id: RiverView; zh: string; en: string; number: string }[] = [
  { id: "overview", zh: "河道全景", en: "River overview", number: "01" },
  { id: "shallows", zh: "浅滩观察", en: "Shallows", number: "02" },
  { id: "pool", zh: "深潭观察", en: "Deep pool", number: "03" },
  { id: "surface", zh: "贴水观察", en: "Water surface", number: "04" },
  { id: "underwater", zh: "进入水下", en: "Go underwater", number: "05" },
  { id: "pier", zh: "桥墩检查", en: "Inspect pier", number: "06" },
  { id: "bank", zh: "岸线隐患", en: "Bank inspection", number: "07" },
  { id: "outfall", zh: "排口检查", en: "Inspect outfall", number: "08" },
  { id: "station", zh: "水情监测站", en: "Gauging station", number: "09" },
];
let engine: ReturnType<typeof createRiverRenderer> | undefined;
function go(id: RiverView) {
  view.value = id;
  if (id === "pier" || id === "bank" || id === "outfall") selected.value = id;
  inspection.value = id === "pier";
  frame.value.moving = true;
  engine?.setView(id);
}
function toggleTour() {
  engine?.tourAction(frame.value.tour.status === "playing" ? "pause" : "play");
}
function seekTour(event: Event) {
  engine?.seekTour(Number((event.target as HTMLInputElement).value));
}
function reset() {
  engine?.tourAction("stop");
  Object.assign(settings, riverDefaults);
  recordedAt.value = "";
  Object.assign(cases, createPatrolCases());
  engine?.setResolved({});
  go("overview");
}
function record() {
  if (auth.role === "viewer") return;
  if (cases.pier.status === "pending")
    advancePatrol(cases.pier, true, Date.now());
  recordedAt.value = new Date().toLocaleTimeString(
    locale.value === "zh" ? "zh-CN" : "en-GB",
    { hour12: false },
  );
}
onMounted(() => {
  if (!host.value) return;
  try {
    engine = createRiverRenderer(
      host.value,
      () => settings,
      () => ui.theme,
      (value) => {
        frame.value = value;
        view.value = value.view;
        inspection.value = value.view === "pier";
        ready.value = true;
      },
      (id) => selectPoint(id),
      () => {
        failed.value = true;
        ready.value = false;
      },
    );
  } catch {
    failed.value = true;
  }
});
onBeforeUnmount(() => engine?.dispose());
</script>
<template>
  <main class="river-lab">
    <header class="river-title">
      <div>
        <span class="river-eyebrow">RIVER PATROL / RP-2026-001</span>
        <h1>{{ text("河道巡检", "River patrol") }}</h1>
      </div>
      <div class="river-header-actions">
        <button
          :aria-expanded="workbench"
          aria-controls="river-workbench"
          @click="
            workbench = !workbench;
            panel = false;
          "
        >
          {{ text("巡检任务", "Patrol tasks") }} · {{ closedCount }}/{{
            patrolPoints.length
          }}
        </button>
        <button class="river-play" :disabled="!ready" @click="toggleTour">
          {{
            frame.tour.status === "playing"
              ? text("暂停巡检", "Pause tour")
              : frame.tour.status === "paused"
                ? text("继续巡检", "Resume tour")
                : frame.tour.status === "complete"
                  ? text("重新播放", "Replay tour")
                  : text("自动巡检", "Start tour")
          }}
        </button>
        <button
          v-if="frame.tour.status !== 'idle'"
          :disabled="!ready"
          @click="engine?.tourAction('restart')"
        >
          {{ text("从头播放", "Restart tour") }}
        </button>
        <button @click="reset">
          {{ text("重置巡检", "Reset patrol") }}</button
        ><button
          :aria-expanded="panel"
          aria-controls="river-settings"
          @click="
            panel = !panel;
            workbench = false;
          "
        >
          {{ text("水体参数", "Water settings") }}
          <span aria-hidden="true">{{ panel ? "−" : "+" }}</span>
        </button>
      </div>
    </header>
    <section
      :data-moving="frame.moving"
      :data-tour="frame.tour.status"
      class="river-stage"
      :aria-label="text('河道三维观察场景', 'River observation scene')"
    >
      <div ref="host" class="river-canvas"></div>
      <div class="river-position" role="status">
        <i :class="{ submerged: frame.underwater }"></i
        >{{
          failed
            ? text("渲染不可用，请重试", "Rendering unavailable. Retry.")
            : !ready
              ? text("正在构建河谷…", "Building river valley…")
              : frame.underwater
                ? text("水下观察", "Underwater observation")
                : text("水上观察", "Above-water observation")
        }}<span v-if="ready">{{
          frame.underwater
            ? `${text("入水深度", "Depth")} ${frame.depth.toFixed(1)} m`
            : frame.reach === "shallows"
              ? text(
                  "浅滩 · 透底砂石与细波",
                  "Shallows · Visible gravel and fine ripples",
                )
              : frame.reach === "pool"
                ? text(
                    "深潭 · 深色水体与宽缓波纹",
                    "Deep pool · Dark water and broad ripples",
                  )
                : text("河道 / 桥梁", "Channel / Bridge")
        }}</span>
      </div>
      <div v-if="failed" class="river-error" role="alert">
        <p>
          {{
            text(
              "当前图形环境无法渲染该场景。",
              "The graphics context cannot render this scene.",
            )
          }}
        </p>
        <button @click="$router.go(0)">{{ text("重新加载", "Reload") }}</button>
      </div>
      <nav
        class="river-views"
        :aria-label="text('观察视角', 'Observation views')"
      >
        <button
          v-for="item in views"
          :key="item.id"
          :disabled="!ready"
          :aria-pressed="view === item.id"
          @click="go(item.id)"
        >
          <small>{{ item.number }}</small
          >{{ text(item.zh, item.en) }}
        </button>
      </nav>
      <template v-if="ready && !panel">
        <button
          v-for="point in frame.points.filter(
            (p) => p.visible && p.id !== 'pier',
          )"
          :key="point.id"
          class="river-hotspot river-patrol-hotspot"
          :style="{ left: `${point.x}px`, top: `${point.y}px` }"
          @click="selectPoint(point.id)"
        >
          {{ patrolPoints.find((p) => p.id === point.id)?.code }} ·
          {{
            text(
              patrolPoints.find((p) => p.id === point.id)!.zh,
              patrolPoints.find((p) => p.id === point.id)!.en,
            )
          }}
        </button>
      </template>
      <button
        v-if="ready && frame.marker.visible && !inspection && !panel"
        class="river-hotspot"
        :style="{ left: `${frame.marker.x}px`, top: `${frame.marker.y}px` }"
        @click="go('pier')"
      >
        <span aria-hidden="true">＋</span
        >{{ text("P-02 · 河床观察点", "P-02 · Riverbed point") }}
      </button>
      <aside v-if="panel" id="river-settings" class="river-settings">
        <div class="river-panel-heading">
          <h2>{{ text("水体参数", "Water settings") }}</h2>
          <button
            :aria-label="text('关闭参数', 'Close settings')"
            @click="panel = false"
          >
            ×
          </button>
        </div>
        <label>
          <input v-model="settings.uneven" type="checkbox" />
          {{ text("不均匀波群", "Uneven wave groups") }}
        </label>
        <label
          >{{ text("相对水位", "Water level offset")
          }}<output>{{ settings.level.toFixed(1) }} m</output
          ><input
            v-model.number="settings.level"
            :aria-label="text('相对水位', 'Water level offset')"
            type="range"
            min="-1"
            max="3"
            step=".1" /></label
        ><label
          >{{ text("流动速度", "Flow speed")
          }}<output>{{ settings.flow.toFixed(1) }}×</output
          ><input
            v-model.number="settings.flow"
            :aria-label="text('流动速度', 'Flow speed')"
            type="range"
            min="0"
            max="2"
            step=".1" /></label
        ><label
          >{{ text("波纹强度", "Ripple strength")
          }}<output>{{ settings.waves.toFixed(1) }}×</output
          ><input
            v-model.number="settings.waves"
            :aria-label="text('波纹强度', 'Ripple strength')"
            type="range"
            min="0"
            max="2"
            step=".1" /></label
        ><label
          >{{ text("浑浊度", "Turbidity")
          }}<output>{{ Math.round(settings.turbidity * 100) }}%</output
          ><input
            v-model.number="settings.turbidity"
            :aria-label="text('浑浊度', 'Turbidity')"
            type="range"
            min="0"
            max="1"
            step=".05"
        /></label>
        <p>
          {{
            text(
              "水位以初始水面为零点；流动速度为动画倍率。",
              "Water level is relative to the initial surface; flow speed controls animation.",
            )
          }}
        </p>
      </aside>
      <aside v-if="inspection && !panel && !workbench" class="river-inspection">
        <span class="river-eyebrow"
          >P-02 / {{ text("水下检查点", "UNDERWATER CHECKPOINT") }}</span
        >
        <h2>{{ text("桥墩周边河床", "Riverbed around the pier") }}</h2>
        <p>
          {{
            text(
              "观察基础周边凹陷、落石与水下能见度。拖动镜头检查不同方向，完成后记录本次观察。",
              "Inspect the depression, rocks and visibility around the foundation. Orbit to check different sides, then record the observation.",
            )
          }}
        </p>
        <div class="river-inspection-result" role="log">
          {{
            recordedAt
              ? text(`已记录 · ${recordedAt}`, `Recorded · ${recordedAt}`)
              : text("待完成观察", "Awaiting observation")
          }}
        </div>
        <div class="river-inspection-actions">
          <button
            :disabled="!!recordedAt || auth.role === 'viewer'"
            @click="record"
          >
            {{
              recordedAt
                ? text("观察已记录", "Observation recorded")
                : text("记录观察", "Record observation")
            }}</button
          ><button @click="go('overview')">
            {{ text("返回全景", "Back to overview") }}
          </button>
        </div>
        <small v-if="auth.role === 'viewer'">{{
          text(
            "访客可观察，记录需要操作员身份。",
            "Viewer access is read only. An operator can record observations.",
          )
        }}</small>
      </aside>
      <section
        v-if="frame.tour.status !== 'idle'"
        class="river-tour"
        :aria-label="text('自动巡检进度', 'Tour playback')"
      >
        <div>
          <span
            >{{ String(frame.tour.stage + 1).padStart(2, "0") }} /
            {{ riverTourStages.length }} ·
            {{
              frame.tour.status === "paused"
                ? text("已暂停 · 可自由观察", "Paused · Explore freely")
                : frame.tour.status === "complete"
                  ? text("播放完成", "Tour complete")
                  : text("自动巡检中", "Tour playing")
            }}</span
          ><time
            >{{ Math.floor(frame.tour.time) }} / {{ riverTourDuration }} s</time
          >
        </div>
        <p>
          {{
            frame.tour.status === "paused"
              ? text(
                  "运镜已暂停，水面继续流动；可拖动镜头观察。",
                  "Camera paused; water keeps flowing. Drag to inspect freely.",
                )
              : text(
                  riverTourStages[frame.tour.stage].zh,
                  riverTourStages[frame.tour.stage].en,
                )
          }}
        </p>
        <input
          type="range"
          min="0"
          :max="riverTourDuration"
          step=".1"
          :value="frame.tour.time"
          :aria-label="text('巡检进度', 'Tour progress')"
          @input="seekTour"
        />
      </section>
      <footer class="river-hud">
        <span>{{
          text(
            "河谷结构示意 · 非工程评估",
            "Illustrative river valley · Not an engineering assessment",
          )
        }}</span
        ><span>{{
          recordedAt
            ? text("检查点 1 / 1 已记录", "Checkpoint 1 / 1 recorded")
            : text("检查点 0 / 1", "Checkpoint 0 / 1")
        }}</span
        ><span class="river-gesture">{{
          text(
            "左键旋转 · 右键平移 · 滚轮缩放",
            "Drag to orbit · Right-drag to pan · Scroll to zoom",
          )
        }}</span>
      </footer>
    </section>
    <section
      v-show="workbench"
      id="river-workbench"
      class="river-workbench"
      :aria-label="text('巡检任务与处置', 'Patrol task and response')"
    >
      <button
        class="river-workbench-close"
        :aria-label="text('关闭巡检任务', 'Close patrol tasks')"
        @click="workbench = false"
      >
        ×
      </button>
      <div class="river-task-heading">
        <div>
          <span class="river-eyebrow"
            >RP-2026-001 / {{ text("本次巡检", "CURRENT PATROL") }}</span
          >
          <h2>
            {{
              text(
                "岸线 · 排口 · 水下基础",
                "Shoreline · Outfall · Underwater foundation",
              )
            }}
          </h2>
        </div>
        <span
          >{{ text("已归档", "Archived") }} {{ closedCount }} /
          {{ patrolPoints.length }} ·
          {{ text("本地模拟数据", "Local simulated data") }}</span
        >
      </div>
      <div class="river-case-list">
        <button
          v-for="point in patrolPoints"
          :key="point.id"
          :aria-pressed="selected === point.id"
          @click="selectPoint(point.id)"
        >
          <small
            >{{ point.code }} · {{ statusText(cases[point.id].status) }}</small
          ><strong>{{ text(point.zh, point.en) }}</strong
          ><span>{{ text("定位核查 →", "Locate and inspect →") }}</span>
        </button>
      </div>
      <div class="river-case-detail">
        <div>
          <h2>
            {{ activePoint.code }} · {{ text(activePoint.zh, activePoint.en) }}
          </h2>
          <p>{{ text(activePoint.detailZh, activePoint.detailEn) }}</p>
          <ol class="river-case-stages">
            <li
              v-for="stage in patrolStages"
              :key="stage"
              :class="{
                done:
                  patrolStages.indexOf(stage) <=
                  patrolStages.indexOf(cases[selected].status),
              }"
            >
              {{ statusText(stage) }}
            </li>
          </ol>
        </div>
        <div class="river-case-action">
          <button
            :disabled="
              auth.role === 'viewer' || cases[selected].status === 'closed'
            "
            @click="progressCase"
          >
            {{ nextText(cases[selected].status) }}</button
          ><small>{{
            auth.role === "viewer"
              ? text("访客只读", "Viewer: read only")
              : text(
                  "人工确认推进，不自动填写记录",
                  "Manual confirmation; records are not generated by playback",
                )
          }}</small>
        </div>
      </div>
      <ol
        class="river-case-log"
        :aria-label="text('处置记录', 'Response history')"
      >
        <li v-for="(event, index) in cases[selected].events" :key="index">
          <time>{{
            new Date(event.time).toLocaleTimeString(
              locale === "zh" ? "zh-CN" : "en-GB",
              { hour12: false },
            )
          }}</time>
          {{ statusText(event.status) }}
        </li>
      </ol>
    </section>
  </main>
</template>
