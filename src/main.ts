import { createPinia } from "pinia";
import { router } from "./router";
import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";
createApp(App).use(createPinia()).use(router).mount("#app");
