import { useAuthStore } from "../stores/auth";
import type { Role } from "../stores/auth";
declare module "vue-router" {
  interface RouteMeta {
    roles?: Role[];
  }
}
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
      meta: { roles: ["admin", "operator", "viewer"] },
      component: () => import("../features/dashboard/DashboardPage.vue"),
    },
    {
      path: "/fire-management",
      meta: { roles: ["admin", "operator", "viewer"] },
      component: () => import("../features/fire/FireManagementPage.vue"),
    },
    {
      path: "/story",
      meta: { roles: ["admin", "operator", "viewer"] },
      redirect: "/story/flood",
      children: [
        {
          path: ":domain(flood|fire|phm|basin|district-fire)",
          component: () => import("../features/story/StoryPage.vue"),
        },
      ],
    },
    {
      path: "/lab",
      meta: { roles: ["admin", "operator", "viewer"] },
      redirect: "/lab/campus",
      children: [
        {
          path: `:scene(${scenes.map((scene) => scene.id).join("|")})`,
          component: () => import("../features/LabPage.vue"),
        },
      ],
    },
    {
      path: "/lab/terrain-profile",
      meta: { roles: ["admin", "operator", "viewer"] },
      component: () => import("../features/geospatial/TerrainProfilePage.vue"),
    },
    {
      path: "/lab/terrain-excavation",
      meta: { roles: ["admin", "operator", "viewer"] },
      component: () =>
        import("../features/geospatial/TerrainExcavationPage.vue"),
    },
    {
      path: "/lab/model-section",
      meta: { roles: ["admin", "operator", "viewer"] },
      component: () => import("../features/geospatial/ModelSectionPage.vue"),
    },
    {
      path: "/story/river-patrol",
      meta: { roles: ["admin", "operator", "viewer"] },
      component: () => import("../features/river/RiverLabPage.vue"),
    },
    { path: "/lab/river-water", redirect: "/story/river-patrol" },
    { path: "/:pathMatch(.*)*", redirect: "/dashboard" },
  ],
});

router.beforeEach((to) => {
  if (to.path === "/login") return true;
  const auth = useAuthStore();
  if (!auth.role) return { path: "/login", query: { redirect: to.fullPath } };
  if (to.meta.roles && !auth.allows(to.meta.roles)) return "/dashboard";
});
