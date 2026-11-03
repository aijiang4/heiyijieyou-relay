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

const content = ref("");
const loading = ref(false);

onMounted(() => {
  getData();
});

function getData() {
  loading.value = true;
  axios
    .get("/api/web/helper/getHelperData")
    .then((res) => {
      content.value = res.data.helpCenter ?? "";
    })
    .finally(() => {
      loading.value = false;
    });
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
