import { defineStore } from "pinia";
export const useUiStore = defineStore("ui", {
  state: () => ({
    sidebar: true,
    language: localStorage.getItem("atlas-language") === "en" ? "en" : "zh",
    quality: "high" as "high" | "medium" | "low",
    demo: false,
    autoQuality: true,
  }),
  actions: {
    toggleLanguage() {
      this.language = this.language === "zh" ? "en" : "zh";
      localStorage.setItem("atlas-language", this.language);
    },
  },
});
