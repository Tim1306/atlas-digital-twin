<script setup lang="ts">
import { useCampusStore } from "../../stores/campus";
import { metrics } from "../../api/repositories/mock/generator";
const campus = useCampusStore();
</script>
<template>
  <section class="page">
    <p class="eyebrow">ATLAS / OPERATIONS CENTER</p>
    <h1>总览驾驶舱</h1>
    <p role="alert" v-if="campus.error">{{ campus.error }}</p>
    <p>
      设备 {{ campus.deviceCount }} · 告警 {{ campus.alarmCount }} ·
      {{ new Date(campus.now).toLocaleTimeString() }}
    </p>
    <label
      >模拟时钟
      <select
        :value="campus.speed"
        @change="
          campus.setSpeed(Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="speed in [1, 5, 10]" :key="speed" :value="speed">
          {{ speed }}×
        </option>
      </select></label
    >
    <div class="data-grid">
      <article v-for="metric in metrics" :key="metric" class="data-card">
        <h3>{{ metric }}</h3>
        <strong>{{ campus.latest(metric).toFixed(2) }}</strong>
      </article>
    </div>
  </section>
</template>
