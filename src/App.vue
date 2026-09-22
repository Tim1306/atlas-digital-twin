<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from "vue";
import { router } from "./router";
import { scenes } from "./config/scenes";
import { useUiStore } from "./stores/ui";
import { useAuthStore } from "./stores/auth";
import ErrorBoundary from "./features/error/ErrorBoundary.vue";
import LoadingSkeleton from "./features/error/LoadingSkeleton.vue";
import { useCampusStore } from "./stores/campus";
import { setSessionProvider } from "./api/client";
const campus = useCampusStore();
const controller = new AbortController();
let timer: ReturnType<typeof setTimeout>;
async function poll() {
  await campus.tick(1000, controller.signal);
  if (!controller.signal.aborted) timer = setTimeout(poll, 1000);
}
onMounted(async () => {
  await campus.initialize(controller.signal);
  if (!controller.signal.aborted) void poll();
});
onBeforeUnmount(() => {
  controller.abort();
  clearTimeout(timer);
});
const ui = useUiStore();
const auth = useAuthStore();
setSessionProvider(() => auth.session);
const loading = ref(false);
router.beforeEach(() => {
  loading.value = true;
});
router.afterEach(() => {
  loading.value = false;
});
router.onError(() => {
  loading.value = false;
});
const groups = [
  { title: "园区场景", items: scenes.filter((s) => s.id === "campus") },
  {
    title: "地理空间 · 11",
    items: scenes.filter((s) => s.engine === "cesium"),
  },
  {
    title: "渲染技术 · 3",
    items: scenes.filter(
      (s) => s.engine === "three" && s.id !== "campus" && s.id !== "stress",
    ),
  },
  { title: "性能实验 · 1", items: scenes.filter((s) => s.id === "stress") },
];
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    /* 浏览器不支持全屏时保持当前布局。 */
  }
}
</script>
<template>
  <div class="enterprise-shell">
    <aside v-if="ui.sidebar" class="enterprise-nav">
      <h2>ATLAS <small>运营中心</small></h2>
      <RouterLink to="/dashboard">总览驾驶舱</RouterLink>
      <h4>业务演示</h4>
      <RouterLink
        v-for="item in [
          ['flood', '防汛应急'],
          ['fire', '消防应急'],
          ['phm', '工业设备健康'],
        ]"
        :key="item[0]"
        :to="`/story/${item[0]}`"
        >{{ item[1] }}</RouterLink
      >
      <h4>技术实验室</h4>
      <section v-for="group in groups" :key="group.title">
        <h5>{{ group.title }}</h5>
        <RouterLink
          v-for="scene in group.items"
          :key="scene.id"
          :to="`/lab/${scene.id}`"
          >{{ scene.title }}</RouterLink
        >
      </section>
    </aside>
    <div class="enterprise-main">
      <header class="enterprise-header">
        <button @click="ui.sidebar = !ui.sidebar">☰</button
        ><span>ATLAS / 智慧园区</span>
        <div class="header-actions">
          <button @click="ui.toggleLanguage()">
            {{ ui.language === "zh" ? "English" : "中文" }}</button
          ><button @click="fullscreen">全屏</button
          ><RouterLink to="/login">{{ auth.role ?? "用户菜单" }}</RouterLink>
        </div>
      </header>
      <div class="route-content">
        <LoadingSkeleton v-if="loading" /><RouterView
          v-slot="{ Component, route }"
          ><ErrorBoundary :key="route.path"
            ><component :is="Component" :key="route.path" /></ErrorBoundary
        ></RouterView>
      </div>
    </div>
  </div>
</template>
