<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
import { computed, ref } from "vue";
import { X, Copy, Code2, Check } from "lucide-vue-next";
import type { ShaderSource } from "../../types";
const props = defineProps<{ sources: ShaderSource[] }>();
const emit = defineEmits<{ close: [] }>();
const index = ref(0);
const copied = ref(false);
const source = computed(() => props.sources[index.value] ?? props.sources[0]);
async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(source.value?.source ?? "");
    copied.value = true;
  } catch {
    copied.value = false;
  }
}
</script>
<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <section class="shader-panel">
      <header>
        <div>
          <Code2 :size="18" /><strong>GLSL SOURCE</strong
          ><span>{{ L("当前场景实际使用的着色器") }}</span>
        </div>
        <button class="icon-btn" :title="L('关闭')" @click="emit('close')">
          <X :size="20" />
        </button>
      </header>
      <div v-if="sources.length" class="shader-tabs">
        <button
          v-for="(item, i) in sources"
          :key="item.name"
          :class="{ active: index === i }"
          @click="
            index = i;
            copied = false;
          "
        >
          {{ L(item.name) }}<small>{{ L(item.stage) }}</small></button
        ><button class="copy-button" @click="copy">
          <Check v-if="copied" :size="14" /><Copy v-else :size="14" />{{
            L(copied ? "已复制" : "复制")
          }}
        </button>
      </div>
      <div v-if="source" class="code-scroll">
        <pre class="line-numbers">{{
          source.source
            .split("\n")
            .map((_, i) => i + 1)
            .join("\n")
        }}</pre>
        <pre><code>{{source.source}}</code></pre>
      </div>
      <p v-else class="no-shader">
        {{
          L(
            "当前场景使用引擎渲染与 TypeScript 空间交互，没有额外的自定义 Shader。",
          )
        }}
      </p>
      <footer>
        GLSL · UTF-8 <span>{{ L("只读预览 / 中文原理注释") }}</span>
      </footer>
    </section>
  </div>
</template>
