<script setup lang="ts">
import { computed, ref } from "vue";
import {
  Flame,
  ShieldCheck,
  MapPin,
  Bell,
  ArrowUpRight,
  Building2,
  Radio,
  Sparkles,
  Check,
  ChevronRight,
} from "lucide-vue-next";
const tab = ref(0);
const tabs = ["基础管理", "联动协同", "智能应急"];
const building = ref("A 栋");
const floor = ref("3F");
const stage = ref(0);
const inspected = ref(false);
const selectedRole = ref("全部角色");
const status = computed(
  () =>
    [
      "待确认",
      "已确认 · 待接单",
      "已接单 · 赶赴现场",
      "已到场 · 处置中",
      "已上报 · 待复核",
    ][stage.value],
);
const actions = ["确认火警", "保安接单", "登记到场", "上报处置结果"];
const logs = ref([
  {
    time: "14:32:08",
    title: "烟感设备触发报警",
    detail: "A 栋 / 3F / 东侧走廊 · SD-A03-021",
  },
  {
    time: "14:32:10",
    title: "警情分级与通知",
    detail: "演示等级 II · 通知值班保安、消防负责人",
  },
]);
function advance() {
  if (stage.value >= 4) return;
  logs.value.push({
    time: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    title: actions[stage.value]!,
    detail: [
      "值班员确认 · 启动现场核查",
      "保安张磊接单 · 消防人员李强同步通知",
      "现场人员到场 · 核查设备与烟雾情况",
      "现场反馈：异常烟雾已处理，等待负责人复核",
    ][stage.value]!,
  });
  stage.value++;
}
const roles = [
  {
    name: "值班保安",
    person: "张磊",
    task: "现场核查、警戒与引导",
    state: "已送达",
  },
  {
    name: "消防负责人",
    person: "李强",
    task: "研判等级、组织处置",
    state: "已送达",
  },
  {
    name: "物业管理",
    person: "王敏",
    task: "协调设备与人员疏散",
    state: "待回执",
  },
];
const visibleRoles = computed(() =>
  roles.filter(
    (r) => selectedRole.value === "全部角色" || r.name === selectedRole.value,
  ),
);
const equipment = [
  { name: "烟感探测器", id: "SD-A03-021", place: "A 栋 · 3F", state: "报警" },
  { name: "室内消火栓", id: "FH-A03-006", place: "A 栋 · 3F", state: "正常" },
  { name: "灭火器", id: "FE-B01-012", place: "B 栋 · 1F", state: "待巡检" },
];
const capabilities = [
  [
    {
      title: "设备联动",
      desc: "门禁释放、应急广播、电梯迫降与排烟设备联动。",
      items: ["门禁与广播", "电梯与排烟"],
      metric: "4 类联动设备",
    },
    {
      title: "消防车道识别",
      desc: "识别占道车辆与障碍物，定位堵塞区域并派发清障任务。",
      items: ["车道监测", "占道处置"],
      metric: "2 条重点车道",
    },
    {
      title: "人员疏散与重点人员",
      desc: "查看集合点、疏散路线，关注行动不便人员与重点区域。",
      items: ["疏散路线", "重点人员清单"],
      metric: "3 个集合点",
    },
    {
      title: "视频烟火识别",
      desc: "汇聚视频烟雾与火焰线索，交由值班人员复核。",
      items: ["识别告警", "视频复核"],
      metric: "12 路视频点位",
    },
    {
      title: "演练管理",
      desc: "编排演练计划、记录参演人员，评估响应与疏散过程。",
      items: ["演练计划", "评估记录"],
      metric: "本月 1 次计划",
    },
    {
      title: "维保单位协同",
      desc: "异常设备转交维保单位，追踪工单、维修与验收结果。",
      items: ["维保工单", "验收闭环"],
      metric: "2 家协作单位",
    },
  ],
  [
    {
      title: "AI 辅助研判",
      desc: "综合烟感、温度与视频线索，展示研判依据供人工确认。",
      items: ["多源线索", "人工复核"],
      metric: "辅助决策",
    },
    {
      title: "数字孪生火势演示",
      desc: "在建筑空间内演示火势蔓延、烟气扩散与疏散路径。",
      items: ["火势推演", "烟气扩散"],
      metric: "场景模拟",
    },
    {
      title: "跨园区应急联动",
      desc: "统一查看周边园区资源，协调应急队伍与物资支援。",
      items: ["资源共享", "支援调度"],
      metric: "区域协同",
    },
    {
      title: "机器人、无人机、无人车",
      desc: "编排巡查、现场侦察与物资运输任务，汇总回传信息。",
      items: ["任务调度", "现场回传"],
      metric: "无人装备",
    },
    {
      title: "属地与城市平台对接",
      desc: "对接属地消防或城市级平台，按接口要求同步警情与处置记录。",
      items: ["警情同步", "处置回执"],
      metric: "平台互通",
    },
  ],
];
const detail = ref<(typeof capabilities)[number][number] | null>(null);
</script>

<template>
  <main class="fire-page">
    <header class="fire-heading">
      <div>
        <div class="eyebrow"><Flame :size="15" /> FIRE SAFETY / 园区安全</div>
        <h1>消防管理中心<span>演示工作台</span></h1>
        <p>从警情发现到协同处置，让每一次响应有迹可循。</p>
      </div>
      <div class="fire-health">
        <span></span>系统运行正常<small>当前数据为交互演示</small>
      </div>
    </header>
    <nav class="fire-tabs" role="tablist" aria-label="消防管理模块">
      <button
        v-for="(name, index) in tabs"
        :id="`fire-tab-${index}`"
        :key="name"
        role="tab"
        :aria-selected="tab === index"
        aria-controls="fire-panel"
        :class="{ active: tab === index }"
        @click="
          tab = index;
          detail = null;
        "
      >
        <component :is="[ShieldCheck, Radio, Sparkles][index]" :size="17" />{{
          name
        }}<small>0{{ index + 1 }}</small>
      </button>
    </nav>
    <section
      id="fire-panel"
      role="tabpanel"
      :aria-labelledby="`fire-tab-${tab}`"
    >
      <template v-if="tab === 0">
        <div class="fire-kpis">
          <article
            v-for="kpi in [
              { label: '当前警情', value: '01', note: status, tone: 'danger' },
              {
                label: '消防设备',
                value: '128',
                note: '在线率 98.4%',
                tone: '',
              },
              {
                label: '本月巡检完成率',
                value: inspected ? '100%' : '96%',
                note: inspected ? '本轮巡检已完成' : '剩余 1 项待巡检',
                tone: '',
              },
              {
                label: '平均到场时间',
                value: '4.2',
                note: '分钟 · 本月演示指标',
                tone: '',
              },
            ]"
            :key="kpi.label"
            :class="kpi.tone"
          >
            <span>{{ kpi.label }}</span
            ><strong>{{ kpi.value }}</strong
            ><small>{{ kpi.note }}</small>
          </article>
        </div>
        <div class="fire-workspace">
          <article class="fire-card alarm-card">
            <div class="card-title">
              <h2><Bell :size="17" />火警分级与确认</h2>
              <span class="pill red">II 级 · 演示</span>
            </div>
            <h3>A 栋 3F · 东侧走廊烟感报警</h3>
            <p class="muted">事件编号 FA-20261005-001 · 14:32:08</p>
            <div class="alarm-info">
              <span>设备编号<strong>SD-A03-021</strong></span
              ><span
                >处理状态<strong>{{ status }}</strong></span
              >
            </div>
            <div class="flow">
              <span
                v-for="(label, i) in ['确认', '接单', '到场', '上报']"
                :key="label"
                :class="{ done: stage > i }"
                ><i>{{ stage > i ? "✓" : i + 1 }}</i
                >{{ label }}</span
              >
            </div>
            <button
              class="fire-primary"
              :disabled="stage >= 4"
              @click="advance"
            >
              {{ actions[stage] || "处置结果已上报"
              }}<ChevronRight :size="16" />
            </button>
            <p class="fine">
              演示分级：I 级紧急 / II 级需现场核查 / III
              级设备异常。正式等级由园区预案配置。
            </p>
          </article>
          <article class="fire-card location-card">
            <div class="card-title">
              <h2><MapPin :size="17" />楼栋 / 楼层 / 设备定位</h2>
              <span class="pill">平面示意</span>
            </div>
            <div class="map-filters">
              <select v-model="building" aria-label="选择楼栋">
                <option>A 栋</option>
                <option>B 栋</option>
                <option>C 栋</option></select
              ><select v-model="floor" aria-label="选择楼层">
                <option>1F</option>
                <option>2F</option>
                <option>3F</option>
              </select>
            </div>
            <div class="floor-map">
              <div class="map-room">办公室 01</div>
              <div class="map-room">会议室</div>
              <div class="map-room">办公室 02</div>
              <div class="map-corridor">
                东侧走廊
                <span
                  v-if="building === 'A 栋' && floor === '3F'"
                  class="alarm-pin"
                  ><Flame :size="16" />报警设备</span
                ><span v-else class="normal-pin">无演示警情</span>
              </div>
              <div class="map-room">设备间</div>
              <div class="map-room">楼梯 / 安全出口</div>
              <div class="map-room">公共区域</div>
            </div>
            <footer class="map-footer">
              <span><Building2 :size="15" />{{ building }} · {{ floor }}</span
              ><button
                @click="
                  building = 'A 栋';
                  floor = '3F';
                "
              >
                定位报警设备 <ArrowUpRight :size="14" />
              </button>
            </footer>
          </article>
          <article class="fire-card">
            <div class="card-title">
              <h2><Radio :size="17" />角色化警情通报</h2>
              <select v-model="selectedRole" aria-label="筛选通报角色">
                <option>全部角色</option>
                <option v-for="role in roles" :key="role.name">
                  {{ role.name }}
                </option>
              </select>
            </div>
            <div v-for="role in visibleRoles" :key="role.name" class="role-row">
              <div class="avatar">{{ role.person.slice(0, 1) }}</div>
              <div>
                <strong
                  >{{ role.name }} <small>{{ role.person }}</small></strong
                >
                <p>{{ role.task }}</p>
              </div>
              <span class="pill">{{ role.state }}</span>
            </div>
            <p class="fine">
              保安与消防人员的接单、到场、上报记录同步至事件时间轴。
            </p>
          </article>
          <article class="fire-card">
            <div class="card-title">
              <h2><ShieldCheck :size="17" />消防设施台账与巡检</h2>
              <button
                class="text-action"
                :disabled="inspected"
                @click="inspected = true"
              >
                {{ inspected ? "巡检已记录" : "完成待办巡检"
                }}<Check :size="14" />
              </button>
            </div>
            <table>
              <thead>
                <tr>
                  <th>设备 / 编号</th>
                  <th>位置</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="device in equipment" :key="device.id">
                  <td>
                    {{ device.name }}<small>{{ device.id }}</small>
                  </td>
                  <td>{{ device.place }}</td>
                  <td>
                    <span
                      class="pill"
                      :class="{ red: device.state === '报警' }"
                      >{{
                        device.state === "待巡检" && inspected
                          ? "已巡检"
                          : device.state
                      }}</span
                    >
                  </td>
                </tr>
              </tbody>
            </table>
          </article>
        </div>
        <article class="fire-card timeline-card">
          <div class="card-title">
            <h2>火灾事件时间轴</h2>
            <span class="muted">{{ logs.length }} 条事件记录</span>
          </div>
          <div class="timeline">
            <div v-for="(log, i) in logs" :key="i">
              <span class="timeline-dot"></span><time>{{ log.time }}</time
              ><strong>{{ log.title }}</strong>
              <p>{{ log.detail }}</p>
            </div>
          </div>
        </article>
      </template>
      <template v-else
        ><div class="capability-heading">
          <div>
            <h2>
              {{
                tab === 1
                  ? "协同响应，贯通人、设备与流程"
                  : "从现场感知，走向智能应急"
              }}
            </h2>
            <p>点击能力卡片查看应用流程与接入要求。</p>
          </div>
          <span class="pill">{{ tab === 1 ? "6" : "5" }} 项能力规划</span>
        </div>
        <div class="capability-grid">
          <button
            v-for="(item, index) in capabilities[tab - 1]"
            :key="item.title"
            class="fire-card capability"
            @click="detail = item"
          >
            <div class="capability-top">
              <span class="capability-number">0{{ index + 1 }}</span
              ><ArrowUpRight :size="20" />
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
            <div class="capability-tags">
              <span v-for="label in item.items" :key="label">{{ label }}</span>
            </div>
            <footer>{{ item.metric }}<small>规划能力 · 待接入</small></footer>
          </button>
        </div>
        <article v-if="detail" class="fire-card capability-detail">
          <div class="card-title">
            <h2>{{ detail.title }}</h2>
            <button @click="detail = null" aria-label="关闭能力详情">
              关闭 ×
            </button>
          </div>
          <p>{{ detail.desc }}</p>
          <div class="detail-flow">
            <span>接入设备与业务数据</span><ChevronRight :size="16" /><span>{{
              detail.items[0]
            }}</span
            ><ChevronRight :size="16" /><span>{{ detail.items[1] }}</span
            ><ChevronRight :size="16" /><span>记录结果与复盘</span>
          </div>
          <p class="fine">
            当前为能力规划展示，实际执行需接入对应设备、平台接口与园区应急预案；暂无真实控制指令发送。
          </p>
        </article></template
      >
    </section>
  </main>
</template>

<style scoped>
.fire-page {
  height: 100%;
  overflow: auto;
  padding: 30px 34px 40px;
  background: var(--bg);
  color: var(--text);
}
.fire-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 26px;
}
.eyebrow {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--warning);
  font-size: 11px;
  letter-spacing: 1.5px;
}
.fire-heading h1 {
  font-size: 28px;
  margin: 10px 0;
  letter-spacing: 1px;
}
.fire-heading h1 span {
  font-size: 11px;
  font-weight: 400;
  border: 1px solid var(--line);
  padding: 4px 8px;
  margin-left: 14px;
  vertical-align: middle;
  border-radius: 4px;
}
.fire-heading p,
.muted {
  color: var(--muted);
  font-size: 12px;
}
.fire-health {
  font-size: 12px;
  text-align: right;
}
.fire-health > span {
  display: inline-block;
  width: 7px;
  height: 7px;
  background: var(--accent);
  border-radius: 50%;
  margin-right: 8px;
}
.fire-health small {
  display: block;
  color: var(--subtle);
  margin-top: 8px;
}
.fire-tabs {
  display: flex;
  border-bottom: 1px solid var(--line);
  gap: 30px;
  margin-bottom: 24px;
}
.fire-tabs button {
  display: flex;
  gap: 9px;
  align-items: center;
  padding: 14px 4px;
  color: var(--muted);
  border-bottom: 2px solid transparent;
}
.fire-tabs button.active {
  color: var(--accent);
  border-bottom-color: var(--accent);
}
.fire-tabs small {
  font-size: 10px;
  opacity: 0.55;
  margin-left: 15px;
}
.fire-kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}
.fire-kpis article {
  background: var(--panel);
  border: 1px solid var(--line);
  padding: 20px 22px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.fire-kpis span {
  font-size: 12px;
  color: var(--muted);
}
.fire-kpis strong {
  font-size: 32px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.fire-kpis small {
  color: var(--subtle);
  font-size: 11px;
}
.fire-kpis .danger strong {
  color: var(--danger);
}
.fire-workspace {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
.fire-card {
  border: 1px solid var(--line);
  background: var(--panel);
  border-radius: 8px;
  padding: 20px;
  min-width: 0;
}
.card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}
.card-title h2 {
  font-size: 14px;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.pill {
  font-size: 10px;
  padding: 5px 8px;
  border-radius: 4px;
  color: var(--accent);
  background: var(--accent-soft);
  white-space: nowrap;
}
.pill.red {
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 10%, transparent);
}
.alarm-card h3 {
  font-size: 17px;
  margin: 10px 0;
}
.alarm-info {
  display: flex;
  gap: 35px;
  margin: 24px 0;
  font-size: 11px;
  color: var(--muted);
}
.alarm-info strong {
  display: block;
  color: var(--text);
  font-size: 12px;
  margin-top: 8px;
}
.flow {
  display: flex;
  justify-content: space-between;
  margin: 24px 0;
}
.flow span {
  font-size: 11px;
  color: var(--subtle);
  display: flex;
  align-items: center;
  gap: 7px;
}
.flow i {
  font-style: normal;
  width: 23px;
  height: 23px;
  border: 1px solid var(--line);
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.flow .done {
  color: var(--accent);
}
.flow .done i {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.fire-primary {
  background: var(--accent);
  color: var(--on-accent);
  border-radius: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
  padding: 11px;
  font-size: 12px;
}
.fine {
  color: var(--subtle);
  font-size: 10px;
  line-height: 1.8;
  margin: 14px 0 0;
}
select {
  color: var(--text);
  background: var(--panel-raised);
  border: 1px solid var(--line);
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 11px;
}
.map-filters {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.floor-map {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 5px;
  padding: 16px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 5px;
}
.map-room {
  height: 59px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  background: var(--panel-raised);
  font-size: 10px;
  color: var(--subtle);
}
.map-corridor {
  grid-column: span 3;
  padding: 16px 10px;
  font-size: 10px;
  color: var(--subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.alarm-pin {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  padding: 7px 10px;
  border-radius: 5px;
}
.normal-pin {
  color: var(--accent);
}
.map-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 15px;
  font-size: 11px;
}
.map-footer span,
.map-footer button,
.text-action {
  display: flex;
  align-items: center;
  gap: 6px;
}
.map-footer button,
.text-action {
  color: var(--accent);
  font-size: 11px;
}
.role-row {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.role-row > .pill {
  margin-left: auto;
}
.avatar {
  height: 32px;
  width: 32px;
  display: grid;
  place-items: center;
  background: var(--panel-raised);
  border-radius: 8px;
  color: var(--blue);
  font-size: 12px;
}
.role-row strong {
  font-size: 12px;
}
.role-row small {
  font-weight: 400;
  color: var(--subtle);
  margin-left: 8px;
}
.role-row p {
  font-size: 10px;
  color: var(--muted);
  margin: 6px 0 0;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 11px;
}
th {
  color: var(--subtle);
  font-weight: 400;
  padding: 0 0 12px;
}
td {
  padding: 13px 0;
  border-top: 1px solid var(--line);
}
td small {
  display: block;
  color: var(--subtle);
  font-size: 9px;
  margin-top: 5px;
}
.timeline-card {
  margin-top: 18px;
}
.timeline {
  display: flex;
  gap: 20px;
  overflow: auto;
  padding: 5px 0 12px;
}
.timeline > div {
  min-width: 190px;
  flex: 1;
  position: relative;
  border-top: 1px solid var(--line);
  padding-top: 18px;
}
.timeline-dot {
  position: absolute;
  top: -4px;
  left: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
}
.timeline time {
  font-size: 10px;
  color: var(--accent);
  display: block;
  margin-bottom: 9px;
}
.timeline strong {
  font-size: 12px;
}
.timeline p {
  font-size: 10px;
  color: var(--muted);
  line-height: 1.7;
}
.capability-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 28px 0;
}
.capability-heading h2 {
  font-size: 21px;
}
.capability-heading p {
  color: var(--muted);
  font-size: 12px;
}
.capability-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}
.capability {
  text-align: left;
  transition:
    border-color 0.2s,
    transform 0.2s;
}
.capability:hover {
  border-color: var(--accent);
  transform: translateY(-3px);
}
.capability-top {
  display: flex;
  justify-content: space-between;
  color: var(--accent);
}
.capability-number {
  font-size: 26px;
  color: var(--subtle);
  font-weight: 300;
}
.capability h3 {
  font-size: 17px;
  margin: 25px 0 12px;
}
.capability p {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.9;
  min-height: 46px;
}
.capability-tags {
  display: flex;
  gap: 8px;
  margin: 20px 0;
}
.capability-tags span {
  font-size: 10px;
  border: 1px solid var(--line);
  padding: 5px 8px;
  border-radius: 4px;
  color: var(--muted);
}
.capability footer {
  border-top: 1px solid var(--line);
  padding-top: 15px;
  font-size: 11px;
  display: flex;
  justify-content: space-between;
}
.capability footer small {
  color: var(--subtle);
  font-size: 10px;
}
.capability-detail {
  margin-top: 20px;
}
.capability-detail > p {
  font-size: 12px;
  color: var(--muted);
}
.detail-flow {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 22px 0;
  font-size: 12px;
  color: var(--accent);
}
@media (max-width: 1100px) {
  .fire-page {
    padding: 22px;
  }
  .capability-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .fire-kpis {
    gap: 10px;
  }
  .fire-kpis article {
    padding: 15px;
  }
  .card-title {
    flex-wrap: wrap;
  }
}
@media (max-width: 760px) {
  .fire-heading {
    align-items: flex-start;
  }
  .fire-heading h1 {
    font-size: 22px;
  }
  .fire-heading h1 span {
    display: none;
  }
  .fire-health {
    display: none;
  }
  .fire-kpis {
    grid-template-columns: repeat(2, 1fr);
  }
  .fire-workspace,
  .capability-grid {
    grid-template-columns: 1fr;
  }
  .fire-tabs {
    gap: 14px;
  }
  .fire-tabs small {
    display: none;
  }
  .detail-flow {
    flex-wrap: wrap;
  }
  .fire-page {
    padding: 18px;
  }
  .capability-heading h2 {
    font-size: 17px;
  }
}
</style>
