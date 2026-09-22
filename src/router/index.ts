import { createRouter, createWebHistory } from "vue-router";
import { scenes } from "../config/scenes";
const legacy = location.hash.slice(1);
if (scenes.some((scene) => scene.id === legacy))
  history.replaceState(null, "", `${import.meta.env.BASE_URL}lab/${legacy}`);
export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", redirect: "/dashboard" },
    { path: "/login", component: () => import("../features/LoginPage.vue") },
    {
      path: "/dashboard",
      component: () => import("../features/dashboard/DashboardPage.vue"),
    },
    {
      path: "/story",
      redirect: "/story/flood",
      children: [
        {
          path: ":domain(flood|fire|phm)",
          component: () => import("../features/story/StoryPage.vue"),
        },
      ],
    },
    {
      path: "/lab",
      redirect: "/lab/campus",
      children: [
        {
          path: `:scene(${scenes.map((scene) => scene.id).join("|")})`,
          component: () => import("../features/LabPage.vue"),
        },
      ],
    },
    { path: "/:pathMatch(.*)*", redirect: "/dashboard" },
  ],
});
