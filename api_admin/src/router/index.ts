import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      redirect: "/login",
    },
    {
      path: "/login",
      component: () => import("@/pages/login.vue"),
    },
    {
      path: "/home",
      redirect: "/user",
      component: () => import("@/pages/home.vue"),
      children: [
        {
          path: "/dashboard",
          component: () => import("@/views/dashboard/index.vue"),
          meta: { name: "仪表盘", icon: "i-dashboard" },
        },
        {
          path: "/user",
          component: () => import("@/views/user/index.vue"),
          meta: { name: "用户管理", icon: "i-user" },
        },
        {
          path: "/key",
          component: () => import("@/views/key/index.vue"),
          meta: { name: "KEY管理", icon: "i-key" },
        },
        {
          path: "/group",
          component: () => import("@/views/group/index.vue"),
          meta: { name: "分组管理", icon: "i-layers" },
        },
        {
          path: "/oem",
          component: () => import("@/views/oem/index.vue"),
          meta: { name: "OEM管理", icon: "i-tag" },
        },
        {
          path: "/model",
          component: () => import("@/views/model/index.vue"),
          meta: { name: "模型管理", icon: "i-cpu" },
        },
        {
          path: "/order",
          component: () => import("@/views/order/index.vue"),
          meta: { name: "任务列表", icon: "i-list" },
        },
        {
          path: "/cdk",
          component: () => import("@/views/cdk/index.vue"),
          meta: { name: "CDK管理", icon: "i-ticket" },
        },
        {
          path: "/pointPackage",
          component: () => import("@/views/pointPackage/index.vue"),
          meta: { name: "充值包管理", icon: "i-gift" },
        },
        {
          path: "/recharge",
          component: () => import("@/views/recharge/index.vue"),
          meta: { name: "充值记录", icon: "i-consume" },
        },
        {
          path: "/receipt",
          component: () => import("@/views/receipt/index.vue"),
          meta: { name: "发票管理", icon: "i-consume" },
        },
        {
          path: "/vendor",
          component: () => import("@/views/vendor/index.vue"),
          meta: { name: "供应商管理", icon: "i-shop" },
        },
        {
          path: "/announcement",
          component: () => import("@/views/announcement/index.vue"),
          meta: { name: "公告管理", icon: "i-remind" },
        },
        {
          path: "/payment",
          component: () => import("@/views/payment/index.vue"),
          meta: { name: "支付配置", icon: "i-currency" },
        },
        {
          path: "/helpCenter",
          component: () => import("@/views/helpCenter/index.vue"),
          meta: { name: "帮助中心", icon: "i-help" },
        },
        {
          path: "/adminUser",
          component: () => import("@/views/adminUser/index.vue"),
          meta: { name: "账号管理", icon: "i-setting" },
        },
        {
          path: "/voice",
          component: () => import("@/views/voice/index.vue"),
          meta: { name: "音色管理", icon: "i-microphone" },
        },
      ],
    },
  ],
});

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
  if (token && to.path === "/login") {
    next({ path: "/home", replace: true });
  } else if (to.path !== "/login" && !token) {
    next("/login");
  } else {
    next();
  }
});

export default router;
