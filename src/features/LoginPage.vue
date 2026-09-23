<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "../stores/auth";
import type { Role } from "../stores/auth";
const { t } = useI18n();
const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const selected = ref<Role>("admin");
function login() {
  auth.login(selected.value);
  const next = route.query.redirect;
  void router.replace(
    typeof next === "string" && /^\/(dashboard|story|lab)(\/|$)/.test(next)
      ? next
      : "/dashboard",
  );
}
</script>
<template>
  <section class="login-page">
    <div class="login-art">
      <div class="orbital o1"></div>
      <div class="orbital o2"></div>
      <p class="eyebrow">ATLAS / {{ t("common.center") }}</p>
      <h1>{{ t("login.title") }}</h1>
      <p>{{ t("login.subtitle") }}</p>
      <div class="city-silhouette">
        <i
          v-for="n in 9"
          :key="n"
          :style="{ height: `${35 + ((n * 37) % 120)}px` }"
        ></i>
      </div>
      <small>{{ t("dashboard.journey") }}</small>
    </div>
    <form class="login-form" @submit.prevent="login">
      <p class="eyebrow">{{ t("dashboard.welcome") }}</p>
      <h2>{{ t("common.center") }}</h2>
      <p>{{ t("login.select") }}</p>
      <label
        v-for="role in ['admin', 'operator', 'viewer'] as const"
        :key="role"
        class="role-option"
        :class="{ selected: selected === role }"
        ><input
          v-model="selected"
          type="radio"
          name="role"
          :value="role"
        /><span
          ><b>{{ t(`login.${role}`) }}</b
          ><small>{{ t(`login.${role}Desc`) }}</small></span
        ><code>{{ role }}</code></label
      ><button type="submit" class="primary">{{ t("login.enter") }} →</button
      ><small>{{ t("login.note") }}</small>
      <p class="eyebrow">{{ t("common.mock") }}</p>
    </form>
  </section>
</template>
