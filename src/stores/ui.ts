import { defineStore } from "pinia";
export const useUiStore = defineStore("ui", {
  state: () => ({
    sidebar: true,
    navCollapsed: localStorage.getItem("atlas-nav-collapsed") === "true",
    theme: (localStorage.getItem("atlas-theme") === "day" ? "day" : "night") as
      "day" | "night",
    language: localStorage.getItem("atlas-language") === "en" ? "en" : "zh",
    quality: "high" as "high" | "medium" | "low",
    demo: false,
    autoQuality: true,
  }),
  actions: {
    toggleTheme() {
      this.theme = this.theme === "night" ? "day" : "night";
      localStorage.setItem("atlas-theme", this.theme);
    },
    toggleNav() {
      this.navCollapsed = !this.navCollapsed;
      localStorage.setItem("atlas-nav-collapsed", String(this.navCollapsed));
    },
    toggleLanguage() {
      this.language = this.language === "zh" ? "en" : "zh";
      localStorage.setItem("atlas-language", this.language);
    },
  },
});
