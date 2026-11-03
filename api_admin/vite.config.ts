import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vueJsx from "@vitejs/plugin-vue-jsx";
import AutoImport from "unplugin-auto-import/vite";
import Components from "unplugin-vue-components/vite";
import { TDesignResolver } from "@tdesign-vue-next/auto-import-resolver";
import postcsspxtoviewport from "postcss-px-to-viewport";

export default defineConfig({
  base: "/admin/",
  plugins: [
    vue(),
    vueJsx(),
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
  optimizeDeps: {
    include: ["jsoneditor", "@wangeditor/editor"],
  },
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
          unitToConvert: "px",
          viewportWidth: 1600,
          unitPrecision: 4,
          viewportUnit: "rem",
          fontViewportUnit: "rem",
          propList: ["*"],
          selectorBlackList: ["ignore"],
          minPixelValue: 1,
          mediaQuery: true,
          replace: true,
          exclude: [/node_modules\/@wangeditor/],
          include: [],
          landscape: false,
        }),
      ],
    },
  },
  server: {
    port: 58884,
    host: "0.0.0.0",
    allowedHosts: true,
    proxy: {
      // dev 模式下，nginx /admin/ 反代到 vite 时 URL 原样保留。
      // 前端 axios baseURL=/admin/，实际请求形如 /admin/other/login；
      // 后端 server_admin 注册的是无前缀路径（/other/login、/model/getModel 等）。
      // 这里把 /admin/ 开头（且不是资源请求）的请求代理到 62487，并去掉 /admin 前缀。
      // 注意：必须保留 /admin/assets/...、/admin/src/... 给 vite 自己处理 dev 资源。
      "^/admin/(other|adminUser|announcement|cdk|dashboard|group|helpCenter|key|loginLog|model|notice|order|oem|package|pointsPackage|payment|receipt|recharge|setting|supplier|upload|user|verification|web|voice)/[^/?]+": {
        target: "http://127.0.0.1:62487",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/admin/, ""),
      },
    },
  },
});
