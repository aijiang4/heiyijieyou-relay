<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="helper">
      <div v-if="content" class="rich-content" v-html="content"></div>
      <div v-else-if="!loading" class="empty-tip">暂无内容</div>
    </div>
  </t-loading>
</template>

<script setup lang="ts">
import { ref } from "vue";
import axios from "@/utils/axios";

// 后台帮助中心里用这个标记占位，渲染时替换成当前在售模型表格
const MODEL_TABLE_MARK = "@@MODEL_TABLE@@";

interface ModelItem {
  codeName: string;
  type: string;
  state: number;
  billingType: number;
  billingData: string;
  illustrate?: string;
}

const content = ref("");
const loading = ref(false);

onMounted(() => {
  getData();
});

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function parseBilling(billingData: string): any {
  try {
    return JSON.parse(billingData) ?? {};
  } catch {
    return {};
  }
}

const typeLabelMap: Record<string, string> = {
  text: "语言模型",
  image: "图片模型",
  video: "视频模型",
  audio: "音频模型",
};

function billingLabel(item: ModelItem) {
  if (item.billingType === 0) return "按量计费";
  if (item.billingType === 1) return "按次计费";
  if (item.billingType === 2) return item.type === "video" ? "按秒计费" : "按次计费";
  if (item.billingType === 3) return "阶梯计费";
  if (item.billingType === 4) return "规则计费";
  return "按量计费";
}

function priceText(item: ModelItem) {
  const billing = parseBilling(item.billingData);
  if (item.billingType === 0) {
    return `输入 ￥${billing.inputPrice}/1M tokens，输出 ￥${billing.outputPrice}/1M tokens`;
  }
  if (item.billingType === 1) return `￥${billing.fixedPrice}/次`;
  if (item.billingType === 2) return item.type === "video" ? `￥${billing.fixedPrice}/秒` : `￥${billing.fixedPrice}/次`;
  if (item.billingType === 3) return "按 token 阶梯计价";
  if (item.billingType === 4) return "按请求参数计价";
  return "暂无价格信息";
}

// 只展示在售模型，下架与维护中的不进入开发者文档
function buildModelTable(models: ModelItem[]) {
  const rows = models
    .filter((item) => item.state === 1)
    .map((item) => {
      const type = typeLabelMap[item.type] ?? item.type;
      const illustrate = (item.illustrate ?? "").replace(/<[^>]+>/g, "");
      return (
        `<tr>` +
        `<td><code>${escapeHtml(item.codeName)}</code></td>` +
        `<td>${escapeHtml(type)}</td>` +
        `<td>${escapeHtml(billingLabel(item))}</td>` +
        `<td>${escapeHtml(priceText(item))}</td>` +
        `<td>${escapeHtml(illustrate)}</td>` +
        `</tr>`
      );
    })
    .join("");
  if (!rows) return "<p>当前暂无可用模型。</p>";
  return (
    "<table class=\"modelTable\">" +
    "<thead><tr><th>模型代号</th><th>类型</th><th>计费方式</th><th>价格</th><th>说明</th></tr></thead>" +
    `<tbody>${rows}</tbody>` +
    "</table>"
  );
}

// 整段替换承载占位符的段落，避免表格外面残留空标签
function injectModelTable(html: string, table: string) {
  if (!html.includes(MODEL_TABLE_MARK)) return html;
  const re = new RegExp(`<p[^>]*>((?!</p>)[\\s\\S])*?${MODEL_TABLE_MARK}((?!</p>)[\\s\\S])*?</p>`, "i");
  if (re.test(html)) return html.replace(re, table);
  return html.split(MODEL_TABLE_MARK).join(table);
}

async function getData() {
  loading.value = true;
  try {
    const docRes = await axios.get("/api/web/helper/getHelperData");
    const html = docRes.data.helpCenter ?? "";

    let table = "<p>模型清单暂时加载失败，请刷新页面重试。</p>";
    try {
      const modelRes = await axios.get("/api/web/model/getModelData", { params: { type: "all" } });
      const models: ModelItem[] = Array.isArray(modelRes.data) ? modelRes.data : [];
      table = buildModelTable(models);
    } catch {
      // 模型清单拉取失败不影响正文阅读，保留提示文案即可
    }

    content.value = injectModelTable(html, table);
  } catch {
    content.value = "";
  } finally {
    loading.value = false;
  }
}
</script>

<style lang="scss" scoped>
.helper {
  width: 100%;
  height: 100%;
  overflow: auto;
  padding: 24px;
  border-radius: 32px;
  margin-top: 1%;
  background-color: #ffffff;
  box-sizing: border-box;

  .rich-content {
    line-height: 1.8;
    color: #1a1a1a;
    word-break: break-word;
    overflow-x: auto;

    :deep(h1),
    :deep(h2),
    :deep(h3),
    :deep(h4) {
      font-weight: 600;
      margin: 16px 0 8px;
      color: #1f2937;
    }

    :deep(h1) { font-size: 24px; }
    :deep(h2) { font-size: 20px; }
    :deep(h3) { font-size: 17px; }

    :deep(p) {
      margin: 8px 0;
    }

    :deep(ul),
    :deep(ol) {
      padding-left: 24px;
      margin: 8px 0;
    }

    :deep(li) {
      margin: 4px 0;
    }

    :deep(a) {
      color: #355dff;
      text-decoration: none;
      &:hover { text-decoration: underline; }
    }

    :deep(img) {
      max-width: 100%;
      border-radius: 8px;
    }

    :deep(blockquote) {
      border-left: 4px solid #e0e4eb;
      padding-left: 16px;
      color: #606a78;
      margin: 12px 0;
    }

    :deep(table) {
      width: 100%;
      min-width: 720px;
      border-collapse: collapse;
      margin: 12px 0;

      th, td {
        border: 1px solid #e0e4eb;
        padding: 8px 12px;
        text-align: left;
      }

      th {
        background: #f5f6f9;
        font-weight: 600;
      }
    }

    // 模型表前四列是短字段，不换行，否则会被说明列挤成竖排
    :deep(table.modelTable) {
      th:nth-child(-n + 4),
      td:nth-child(-n + 4) {
        white-space: nowrap;
      }
    }

    :deep(pre) {
      background: #f5f6f9;
      padding: 12px 16px;
      border-radius: 8px;
      overflow-x: auto;
      font-size: 13px;
    }

    :deep(code) {
      background: #f0f2f5;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 13px;
    }
  }

  .empty-tip {
    color: #9aa4b2;
    font-size: 14px;
    margin-top: 16px;
  }
}
</style>
