import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vueJsx from "@vitejs/plugin-vue-jsx";
// import vueDevTools from "vite-plugin-vue-devtools";
import AutoImport from "unplugin-auto-import/vite";
import Components from "unplugin-vue-components/vite";
import { TDesignResolver } from "@tdesign-vue-next/auto-import-resolver";
import postcsspxtoviewport from "postcss-px-to-viewport";

export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    // vueDevTools(),
    AutoImport({
      dts: "src/types/auto-imports.d.ts",
      imports: ["vue", "pinia", "vue-router"],
      resolvers: [
        TDesignResolver({
          library: "vue-next",
        }),
      ],
    }),
    Components({
      dts: "src/types/components.d.ts",
      resolvers: [
        TDesignResolver({
          library: "vue-next",
        }),
      ],
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: "modern-compiler",
      },
    },
    postcss: {
      plugins: [
        postcsspxtoviewport({
          // 要转化的单位
          unitToConvert: "px",
          // UI设计稿的大小
          viewportWidth: 1600,
          // 转换后的精度
          unitPrecision: 4,
          // 转换后的单位
          viewportUnit: "rem",
          // 字体转换后的单位
          fontViewportUnit: "rem",
          // 能转换的属性，*表示所有属性，!border表示border不转
          propList: ["*"],
          // 指定不转换为视窗单位的类名，
          selectorBlackList: ["ignore"],
          // 最小转换的值，小于等于1不转
          minPixelValue: 1,
          // 是否在媒体查询的css代码中也进行转换，默认false
          mediaQuery: true,
          // 是否转换后直接更换属性值
          replace: true,
          // 忽略某些文件夹下的文件或特定文件，例如 'node_modules' 下的文件
          exclude: [],
          // 包含那些文件或者特定文件
          include: [],
          // 是否处理横屏情况
          landscape: false,
        }),
      ],
    },
  },
  server: {
    port: 51888,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      allow: [
        "/www/wwwroot/api.fcgjsm.com",
        "/www/wwwroot/api.fcgjsm.com/node_modules",
      ],
    },
    // dev 模式下，前端 base=/user/ 会让 axios 发 /user/<...>/...，
    // nginx 在 dev 链路里把 /user/ 反代到 vite，URL 原样保留。
    // 前端 axios 路径形如:
    //   /api/web/... （大多数业务页 console/recharge/receipt/...）
    //   /web/...     （个别文件 editData.vue:120 addKey）
    //   /api/user/...（login/register/forgotPassword）
    // 组合后真实路径是 /user/api/web/...、/user/web/...、/user/api/user/...，都要代理到 server_api（62485）。
    // 后端路由表只有 /web/... 与 /user/...（无 /api/...），rewrite 统一去掉 /user 前缀与可选的 api 前缀。
    // 只匹配 /user/(api/)?(web|user)/ 前缀，避免误吞 /user/assets、/user/src、/@vite/client 等 dev 资源。
    // 注意：prod 模式下 nginx 没有 /web/ location，调用 /web/* 路径会落到 SPA fallback —— 此为既有 bug，本次不修。
    proxy: {
      "^/user/(api/)?(web|user)/?": {
        target: "http://127.0.0.1:62485",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/user\/(api\/)?(web|user)/, "/$2"),
      },
    },
  },
  base: "/user/",
  // SPA history fallback - 所有请求都返回 index.html,让 vue-router 处理
  appType: "spa",
});
