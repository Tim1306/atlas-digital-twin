import { watchEffect } from "vue";
import type { ObjectDirective } from "vue";
import { useAuthStore } from "../stores/auth";
import type { Role } from "../stores/auth";
const cleanup = new WeakMap<HTMLElement, () => void>();
export const permission: ObjectDirective<HTMLElement, Role[]> = {
  mounted(element, binding) {
    cleanup.set(
      element,
      watchEffect(() => {
        element.hidden = !useAuthStore().allows(binding.value);
      }),
    );
  },
  unmounted(element) {
    cleanup.get(element)?.();
    cleanup.delete(element);
  },
};
