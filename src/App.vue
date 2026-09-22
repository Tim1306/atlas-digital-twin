<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from "vue";
import { router } from "./router";
import { scenes } from "./config/scenes";
import { useUiStore } from "./stores/ui";
import { useAuthStore } from "./stores/auth";
import ErrorBoundary from "./features/error/ErrorBoundary.vue";
import LoadingSkeleton from "./features/error/LoadingSkeleton.vue";
import { useCampusStore } from "./stores/campus";
import { setSessionProvider } from "./api/client";
import { useI18n } from "vue-i18n";
import { useLabText } from "./i18n/labText";
const { t, locale } = useI18n();
const L = useLabText();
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
watch(
  () => ui.language,
  (value) => {
    locale.value = value;
    document.documentElement.lang = value;
  },
  { immediate: true },
);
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
    <aside v-if="ui.sidebar && auth.role" class="enterprise-nav">
      <h2>
        ATLAS <small>{{ t("common.center") }}</small>
      </h2>
      <RouterLink to="/dashboard">{{ t("common.overview") }}</RouterLink>
      <h4>{{ t("common.business") }}</h4>
      <RouterLink
        v-for="item in [
          ['flood', '防汛应急'],
          ['fire', '消防应急'],
          ['phm', '工业设备健康'],
        ]"
        :key="item[0]"
        :to="`/story/${item[0]}`"
        >{{ t(`story.${item[0]}`) }}</RouterLink
      >
      <h4>{{ t("common.lab") }}</h4>
      <section v-for="group in groups" :key="group.title">
        <h5>{{ L(group.title) }}</h5>
        <RouterLink
          v-for="scene in group.items"
          :key="scene.id"
          :to="`/lab/${scene.id}`"
          >{{ L(scene.title) }}</RouterLink
        >
      </section>
    </aside>
    <div class="enterprise-main">
      <header class="enterprise-header">
        <button @click="ui.sidebar = !ui.sidebar">☰</button
        ><span>ATLAS / {{ t("common.center") }}</span>
        <div class="header-actions">
          <button @click="ui.toggleLanguage()">
            {{ ui.language === "zh" ? "English" : "中文" }}</button
          ><button @click="fullscreen">{{ t("common.fullscreen") }}</button
          ><button
            v-if="auth.role"
            @click="
              auth.logout();
              router.push('/login');
            "
          >
            {{ auth.role }} · {{ t("common.logout") }}
          </button>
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
