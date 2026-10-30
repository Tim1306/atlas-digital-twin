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
const navPreview = ref(false);
watch(
  () => ui.theme,
  (value) => {
    document.documentElement.dataset.theme = value;
  },
  { immediate: true },
);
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
    <aside
      v-if="ui.sidebar && auth.role"
      id="enterprise-navigation"
      class="enterprise-nav"
      :class="{ collapsed: ui.navCollapsed && !navPreview }"
      :aria-label="t('common.center')"
      @mouseenter="navPreview = ui.navCollapsed"
      @mouseleave="navPreview = false"
      @focusin="
        ($event.target as HTMLElement).closest('a') &&
        (navPreview = ui.navCollapsed)
      "
      @focusout="
        !($event.currentTarget as HTMLElement).contains(
          $event.relatedTarget as Node,
        ) && (navPreview = false)
      "
    >
      <div class="nav-brand-row">
        <span class="brand-monogram" aria-hidden="true">A<span>T</span></span>
        <h2>
          ATLAS <small>{{ t("common.center") }}</small>
        </h2>
      </div>
      <button
        class="nav-collapse"
        :aria-expanded="!ui.navCollapsed"
        aria-controls="enterprise-navigation"
        :aria-label="
          t(ui.navCollapsed ? 'common.expandNav' : 'common.collapseNav')
        "
        @click="
          ui.toggleNav();
          navPreview = false;
        "
      >
        <span aria-hidden="true">{{ ui.navCollapsed ? "»" : "«" }}</span>
        <span class="nav-label">{{
          t(ui.navCollapsed ? "common.expandNav" : "common.collapseNav")
        }}</span>
      </button>
      <RouterLink to="/dashboard" :title="t('common.overview')"
        ><i class="nav-dot" aria-hidden="true"></i
        ><span class="nav-label">{{ t("common.overview") }}</span></RouterLink
      >
      <h4>{{ t("common.business") }}</h4>
      <RouterLink to="/fire-management" title="消防管理"
        ><i class="nav-dot" aria-hidden="true"></i
        ><span class="nav-label">消防管理</span></RouterLink
      >
      <RouterLink
        v-for="item in [
          ['flood', '防汛应急'],
          ['fire', '消防应急'],
          ['phm', '工业设备健康'],
          ['basin', '流域防洪'],
          ['district-fire', '片区消防'],
        ]"
        :key="item[0]"
        :to="`/story/${item[0]}`"
        :title="t(`story.${item[0]}`)"
        ><i class="nav-dot" aria-hidden="true"></i
        ><span class="nav-label">{{ t(`story.${item[0]}`) }}</span></RouterLink
      >
      <h4>{{ t("common.lab") }}</h4>
      <section v-for="group in groups" :key="group.title">
        <h5>
          {{
            group.title.startsWith("地理空间")
              ? locale === "zh"
                ? "地理空间 · 15"
                : "Geospatial · 15"
              : L(group.title)
          }}
        </h5>
        <RouterLink
          v-for="scene in group.items"
          :key="scene.id"
          :to="`/lab/${scene.id}`"
          :title="L(scene.title)"
          ><i class="nav-dot" aria-hidden="true"></i
          ><span class="nav-label">{{ L(scene.title) }}</span></RouterLink
        >
        <RouterLink
          v-if="group.title.startsWith('地理空间')"
          to="/lab/terrain-profile"
          :title="locale === 'zh' ? '地形剖面' : 'Terrain profile'"
          ><i class="nav-dot" aria-hidden="true"></i
          ><span class="nav-label">{{
            locale === "zh" ? "地形剖面" : "Terrain profile"
          }}</span></RouterLink
        >
        <RouterLink
          v-if="group.title.startsWith('地理空间')"
          to="/lab/terrain-excavation"
          :title="locale === 'zh' ? '地形开挖' : 'Terrain excavation'"
          ><i class="nav-dot" aria-hidden="true"></i
          ><span class="nav-label">{{
            locale === "zh" ? "地形开挖" : "Terrain excavation"
          }}</span></RouterLink
        >
        <RouterLink
          v-if="group.title.startsWith('地理空间')"
          to="/lab/model-section"
          :title="locale === 'zh' ? '模型剖切' : 'Model section'"
          ><i class="nav-dot" aria-hidden="true"></i
          ><span class="nav-label">{{
            locale === "zh" ? "模型剖切" : "Model section"
          }}</span></RouterLink
        >
        <RouterLink
          v-if="group.title.startsWith('地理空间')"
          to="/lab/river-water"
          :title="
            locale === 'zh' ? '河流水面与水下' : 'River surface & underwater'
          "
          ><i class="nav-dot" aria-hidden="true"></i
          ><span class="nav-label">{{
            locale === "zh" ? "河流水面与水下" : "River surface & underwater"
          }}</span></RouterLink
        >
      </section>
    </aside>
    <div class="enterprise-main">
      <header class="enterprise-header">
        <button
          :aria-label="t('common.toggleNav')"
          :aria-expanded="ui.sidebar"
          aria-controls="enterprise-navigation"
          @click="ui.sidebar = !ui.sidebar"
        >
          ☰</button
        ><span>ATLAS / {{ t("common.center") }}</span>
        <div class="header-actions">
          <button
            class="theme-toggle"
            :aria-label="t('common.toggleTheme')"
            :title="t(ui.theme === 'night' ? 'common.day' : 'common.night')"
            @click="ui.toggleTheme()"
          >
            <span aria-hidden="true">{{
              ui.theme === "night" ? "☾" : "☀"
            }}</span>
            {{ t(`common.${ui.theme}`) }}
          </button>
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
