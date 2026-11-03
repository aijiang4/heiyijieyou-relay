<template>
  <div class="help-center-page">
    <section class="panel">
      <header class="panel-header">
        <div>
          <h2 class="panel-title">帮助中心</h2>
        </div>
        <t-button theme="primary" :loading="submitLoading" @click="handleSave">保存配置</t-button>
      </header>

      <div class="editor-wrap">
        <div class="editor-container">
          <div ref="toolbarEl" class="editor-toolbar"></div>
          <div ref="editorEl" class="editor-body"></div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import "@wangeditor/editor/dist/css/style.css";
import { createEditor, createToolbar } from "@wangeditor/editor";
import type { IDomEditor } from "@wangeditor/editor";
import request from "@/utils/axios";
import { MessagePlugin } from "tdesign-vue-next";

type ApiResponse<T> = {
  code: number;
  data: T;
  message: string;
};

const toolbarEl = ref<HTMLElement>();
const editorEl = ref<HTMLElement>();
let editor: IDomEditor | null = null;
const submitLoading = ref(false);

async function fetchHelpCenter(): Promise<string> {
  const response = await request.post("/helpCenter/getHelpCenter", {}) as ApiResponse<any>;
  const raw = response.data;
  return typeof raw?.helpCenter === "string" ? raw.helpCenter : "";
}

async function handleSave() {
  if (!editor) return;
  const html = editor.getHtml();
  if (!html || html === "<p><br></p>") {
    MessagePlugin.warning("请填写帮助中心内容");
    return;
  }

  submitLoading.value = true;
  try {
    const response = await request.post("/helpCenter/updateHelpCenter", {
      helpCenter: html,
      contactUs: "",
    }) as ApiResponse<null | string>;
    MessagePlugin.success(response.message || "保存成功");
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

onMounted(async () => {
  const initialHtml = await fetchHelpCenter();

  editor = createEditor({
    selector: editorEl.value!,
    html: initialHtml || "<p></p>",
    config: {
      placeholder: "请输入帮助中心内容...",
      MENU_CONF: {
        uploadImage: {
          customUpload(file: File, insertFn: (url: string, alt: string, href: string) => void) {
            const reader = new FileReader();
            reader.onload = (e) => {
              const base64 = e.target?.result as string;
              insertFn(base64, file.name, base64);
            };
            reader.readAsDataURL(file);
          },
        },
      },
    },
    mode: "default",
  });

  createToolbar({
    editor,
    selector: toolbarEl.value!,
    config: {},
    mode: "default",
  });
});

onBeforeUnmount(() => {
  editor?.destroy();
  editor = null;
});
</script>

<style lang="scss" scoped>
.help-center-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.panel {
  border: 1px solid #edf1f7;
  border-radius: 20px;
  background: linear-gradient(180deg, #ffffff 0%, #fcfdff 100%);
  box-shadow: 0 10px 30px rgba(31, 45, 61, 0.04);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 22px;
  border-bottom: 1px solid #eef2f7;
}

.panel-title {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: #1f2937;
}

.editor-wrap {
  padding: 22px;
}

.editor-container {
  border: 1px solid #e0e4eb;
  border-radius: 12px;
  overflow: hidden;

  .editor-toolbar {
    border-bottom: 1px solid #e0e4eb;
  }

  .editor-body {
    height: 560px;
    overflow-y: auto;
  }
}
</style>
