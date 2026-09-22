import { createI18n } from "vue-i18n";
import zh from "./zh";
import en from "./en";
export const i18n = createI18n({
  legacy: false,
  locale: localStorage.getItem("atlas-language") === "en" ? "en" : "zh",
  fallbackLocale: "zh",
  messages: { zh, en },
});
