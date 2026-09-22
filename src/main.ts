import { i18n } from "./i18n";
import { permission } from "./directives/permission";
import { createPinia } from "pinia";
import { router } from "./router";
import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";
createApp(App)
  .use(createPinia())
  .use(router)
  .use(i18n)
  .directive("permission", permission)
  .mount("#app");
