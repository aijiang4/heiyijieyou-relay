<template>
  <t-dialog
    v-model:visible="dialogVisible"
    :header="false"
    :footer="false"
    :close-on-overlay-click="true"
    :closeBtn="false"
    width="860px"
    class="jsonDialog"
    @close="handleClose"
    top="2vh">
    <div class="jsonDialogWrap">
      <!-- 头部 -->
      <div class="jsonDialogHeader">
        <span class="jsonDialogTitle">结果数据</span>
        <div class="jsonDialogActions">
          <t-button variant="text" class="jsonDialogCopyBtn" @click="handleCopy">
            <template #icon>
              <t-icon name="file-copy" />
            </template>
            Copy
          </t-button>
          <t-button variant="text" class="jsonDialogCloseBtn" @click="handleClose">
            <t-icon name="close" />
          </t-button>
        </div>
      </div>
      <!-- 内容区 -->
      <div class="jsonDialogBody">
        <div class="jsonDialogContent">
          <pre class="jsonPre" v-html="renderedJson"></pre>
        </div>
      </div>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";

interface Props {
  visible: boolean;
  jsonData: Record<string, unknown> | unknown[] | string | null;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  jsonData: null,
});

const emit = defineEmits<{
  (e: "update:visible", value: boolean): void;
}>();

const dialogVisible = ref(props.visible);

watch(
  () => props.visible,
  (val) => {
    dialogVisible.value = val;
  },
);

watch(dialogVisible, (val) => {
  emit("update:visible", val);
});

/**
 * 判断字符串是否为URL
 */
function isUrl(str: string): boolean {
  try {
    const url = new URL(str);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * 判断URL是否为图片
 */
function isImageUrl(str: string): boolean {
  if (!isUrl(str)) return false;
  const path = new URL(str).pathname.toLowerCase().split("?")[0];
  return /\.(jpg|jpeg|png|gif|webp|bmp|svg|avif|tiff)$/.test(path);
}

/**
 * 判断URL是否为视频
 */
function isVideoUrl(str: string): boolean {
  if (!isUrl(str)) return false;
  const path = new URL(str).pathname.toLowerCase().split("?")[0];
  return /\.(mp4|webm|ogg|mov|avi|mkv|flv|m4v)$/.test(path);
}

/**
 * 将URL渲染为图片、视频或链接
 */
function renderUrlHtml(url: string): string {
  const escaped = escapeHtml(url);
  if (isImageUrl(url)) {
    return `<img class="jsonMedia" src="${escaped}" alt="图片" loading="lazy" />`;
  }
  if (isVideoUrl(url)) {
    return `<video class="jsonMedia" src="${escaped}" controls></video>`;
  }
  return `<a class="jsonLink" href="${escaped}" target="_blank" rel="noopener noreferrer">${escaped}</a><svg class="jsonLinkIcon" viewBox="0 0 16 16" fill="currentColor" width="12" height="12"><path d="M8.636 3.5a.5.5 0 0 0-.5-.5H1.5A1.5 1.5 0 0 0 0 4.5v10A1.5 1.5 0 0 0 1.5 16h10a1.5 1.5 0 0 0 1.5-1.5V7.864a.5.5 0 0 0-1 0V14.5a.5.5 0 0 1-.5.5h-10a.5.5 0 0 1-.5-.5v-10a.5.5 0 0 1 .5-.5H8.136a.5.5 0 0 0 .5-.5z"/><path d="M16 .5a.5.5 0 0 0-.5-.5h-5a.5.5 0 0 0 0 1h3.793L6.146 9.146a.5.5 0 1 0 .708.708L15 1.707V5.5a.5.5 0 0 0 1 0v-5z"/></svg>`;
}

/**
 * 转义HTML特殊字符
 */
function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * 将JSON对象渲染为带语法高亮和URL链接的HTML字符串
 */
function renderJsonToHtml(data: unknown, indent: number = 0): string {
  const indentStr = "  ".repeat(indent);
  const indentChildStr = "  ".repeat(indent + 1);

  if (data === null) {
    return `<span class="jsonNull">null</span>`;
  }

  if (typeof data === "boolean") {
    return `<span class="jsonBool">${data}</span>`;
  }

  if (typeof data === "number") {
    return `<span class="jsonNumber">${data}</span>`;
  }

  if (typeof data === "string") {
    const escapedStr = escapeHtml(data);
    if (isImageUrl(data) || isVideoUrl(data)) {
      return renderUrlHtml(data);
    }
    if (isUrl(data)) {
      return `<span class="jsonString">"${renderUrlHtml(data)}"</span>`;
    }
    return `<span class="jsonString">"${escapedStr}"</span>`;
  }

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return `<span class="jsonBracket">[]</span>`;
    }
    const items = data.map((item) => `${indentChildStr}${renderJsonToHtml(item, indent + 1)}`).join(",\n");
    return `<span class="jsonBracket">[</span>\n${items}\n${indentStr}<span class="jsonBracket">]</span>`;
  }

  if (typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (keys.length === 0) {
      return `<span class="jsonBracket">{}</span>`;
    }
    const entries = keys
      .map((key) => {
        const escapedKey = escapeHtml(key);
        const valueHtml = renderJsonToHtml(obj[key], indent + 1);
        return `${indentChildStr}<span class="jsonKey">"${escapedKey}"</span><span class="jsonColon">: </span>${valueHtml}`;
      })
      .join(",\n");
    return `<span class="jsonBracket">{</span>\n${entries}\n${indentStr}<span class="jsonBracket">}</span>`;
  }

  return String(data);
}

/**
 * 计算渲染后的JSON HTML
 */
const renderedJson = computed(() => {
  if (!props.jsonData) return "";
  if (typeof props.jsonData === "string") {
    if (isUrl(props.jsonData)) {
      return renderUrlHtml(props.jsonData);
    }
    return escapeHtml(props.jsonData);
  }
  return renderJsonToHtml(props.jsonData);
});

/**
 * 复制JSON数据
 */
function handleCopy() {
  if (!props.jsonData) return;
  try {
    const text = typeof props.jsonData === "string" ? props.jsonData : JSON.stringify(props.jsonData, null, 2);
    navigator.clipboard.writeText(text);
    MessagePlugin.success("复制成功");
  } catch {
    MessagePlugin.error("复制失败，请手动复制");
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  dialogVisible.value = false;
}
</script>

<style scoped lang="scss">
.jsonDialog {
  :deep(.t-dialog) {
    padding: 0;
    border-radius: 8px;
    overflow: hidden;
  }

  :deep(.t-dialog__body) {
    padding: 0;
  }
}

.jsonDialogWrap {
  display: flex;
  flex-direction: column;
  min-height: 200px;
  max-height: 80vh;

  .jsonDialogHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid #e7e7e7;
    flex-shrink: 0;

    .jsonDialogTitle {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a1a;
    }

    .jsonDialogActions {
      display: flex;
      align-items: center;
      gap: 4px;

      .jsonDialogCopyBtn {
        display: flex;
        align-items: center;
        gap: 4px;
        color: #555;
        font-size: 14px;

        &:hover {
          color: #0052d9;
        }
      }

      .jsonDialogCloseBtn {
        color: #555;
        font-size: 16px;

        &:hover {
          color: #1a1a1a;
        }
      }
    }
  }

  .jsonDialogBody {
    flex: 1;
    overflow-y: auto;
    padding: 16px 20px;

    .jsonDialogContent {
      background: #f9f9f9;
      border: 1px solid #e7e7e7;
      border-radius: 6px;
      padding: 16px 20px;
      overflow-x: auto;

      .jsonPre {
        margin: 0;
        font-family: "Courier New", Courier, monospace;
        font-size: 13px;
        line-height: 1.7;
        white-space: pre;
        color: #333;

        :deep(.jsonKey) {
          color: #1a1a1a;
          font-weight: 500;
        }

        :deep(.jsonString) {
          color: #476582;
        }

        :deep(.jsonNumber) {
          color: #9c3535;
        }

        :deep(.jsonBool) {
          color: #b07d48;
        }

        :deep(.jsonNull) {
          color: #999;
          font-style: italic;
        }

        :deep(.jsonBracket) {
          color: #333;
        }

        :deep(.jsonColon) {
          color: #333;
        }

        :deep(.jsonLink) {
          color: #0052d9;
          text-decoration: none;

          &:hover {
            text-decoration: underline;
          }
        }

        :deep(.jsonLinkIcon) {
          display: inline-block;
          vertical-align: middle;
          margin-left: 2px;
          margin-bottom: 2px;
          color: #0052d9;
        }

        :deep(.jsonMedia) {
          display: block;
          max-width: 100%;
          max-height: 400px;
          border-radius: 6px;
          margin: 4px 0;
          object-fit: contain;
        }
      }
    }
  }
}
</style>
