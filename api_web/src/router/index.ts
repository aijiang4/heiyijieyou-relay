import { createRouter, createWebHistory } from "vue-router";
import type { RouteRecordRaw } from "vue-router";
import user from "@/stores/user";
const routes: RouteRecordRaw[] = [
  {
    path: "/:catchAll(.*)",
    name: "404",
    meta: {
      title: "404",
    },
    component: () => import("@/pages/error/404.vue"),
  },
  {
    path: "/",
    redirect: "/login",
  },
  {
    path: "/login",
    component: () => import("@/pages/login.vue"),
  },
  {
    path: "/console",
    redirect: "/console/preview",
    component: () => import("@/pages/console.vue"),
    children: [
      {
        path: "/console/preview",
        component: () => import("@/views/preview/index.vue"),
      },
      {
        path: "/console/operationLog",
        component: () => import("@/views/operationLog/index.vue"),
      },
      {
        path: "/console/recharge",
        component: () => import("@/views/recharge/index.vue"),
      },
      {
        path: "/console/apiKey",
        component: () => import("@/views/apiKey/index.vue"),
      },
      {
        path: "/console/query",
        component: () => import("@/views/query/index.vue"),
      },
      {
        path: "/console/modelList",
        component: () => import("@/views/modelList/index.vue"),
      },
      {
        path: "/console/order",
        component: () => import("@/views/order/index.vue"),
      },
      {
        path: "/console/receipt",
        component: () => import("@/views/receipt/index.vue"),
      },
      {
        path: "/console/helper",
        component: () => import("@/views/helper/index.vue"),
      },
    ],
  },
];
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});
router.beforeEach((to, from, next) => {
  const { token, userInfo } = user();
  // 未登录直接跳转至登录页
  if ((!token || !userInfo) && to.path !== "/login" && to.path !== "/") return next("/login");
  next();
});
export default router;
