<template>
  <t-layout class="home">
    <t-header>
      <t-head-menu>
        <template #logo>
          <div class="logoBox c">
            <img slot="logo" width="40" class="logo" src="@/assets/logo.svg" alt="logo" />
            <span class="title">何以解忧API</span>
          </div>
        </template>
        <template #operations>
          <t-button variant="text" @click="logout">退出登录</t-button>
        </template>
      </t-head-menu>
    </t-header>
    <t-layout>
      <t-aside :width="collapsed ? '64px' : '232px'" style="transition: width 0.2s">
        <t-menu :value="activeMenu" :collapsed="collapsed" @change="onMenuChange" class="menu">
          <t-menu-item v-for="menu in btnList" :key="menu.path" :value="menu.path">
            <template #icon><component :is="menu.icon" class="icon" /></template>
            {{ menu.name }}
          </t-menu-item>
          <template #operations>
            <t-button variant="text" shape="square" @click="collapsed = !collapsed">
              <template #icon>
                <i-left v-if="!collapsed"></i-left>
                <i-right v-else></i-right>
              </template>
            </t-button>
          </template>
        </t-menu>
      </t-aside>
      <t-layout>
        <t-content>
          <div class="view">
            <router-view />
          </div>
        </t-content>
      </t-layout>
    </t-layout>
  </t-layout>
</template>

<script setup>
import { computed, ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import useUserStore from "@/stores/user";
const collapsed = ref(false);

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const activeMenu = computed(() => route.path);

const onMenuChange = (path) => {
  router.push(path);
};

const logout = () => {
  userStore.clearToken();
  // 使用 location.replace 跳转，替换当前历史条目
  // 使浏览器前进/后退无法返回已登录的页面
  window.location.replace("/login");
};

const btnList = computed(() => {
  const homeRoute = router.getRoutes().find((r) => r.path === "/home");
  return (homeRoute?.children ?? []).map((r) => ({
    name: r.meta?.name ?? r.path,
    icon: r.meta?.icon ?? "i-plus",
    path: r.path,
  }));
});
</script>

<style lang="scss" scoped>
.home {
  height: 100vh;
  .logoBox {
    .logo {
      height: 100%;
    }
    .title {
      font-size: 24px;
      font-weight: 600;
    }
  }
  .menu {
    .icon {
      font-size: 20px;
    }
    :deep(.t-menu__content) {
      margin-left: 8px;
    }
  }

  :deep(.t-layout__content) {
    flex: 1;
    overflow: hidden;
    position: relative;
  }

  .view {
    position: absolute;
    inset: 0;
    padding: 16px;
    overflow: auto;
    box-sizing: border-box;
  }
}
</style>
