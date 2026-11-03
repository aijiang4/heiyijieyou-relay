<template>
  <t-dialog
    :visible.sync="visible"
    width="70%"
    :header="false"
    :footer="false"
    :close-btn="false"
    :closeOnOverlayClick="true"
    placement="center"
    destroyOnClose
    @close="handleClose"
    @overlay-click="handleClose">
    <div class="previewWrap">
      <div v-if="notices.length" class="noticeList fc">
        <div class="noticeItem" v-for="(item, index) in notices" :key="item.id ?? index">
          <MdPreview :editorId="`notice-preview-${item.id ?? index}`" :modelValue="item.content" />
        </div>
      </div>
      <t-empty v-else title="暂无公告" />
    </div>

    <div class="dialogActions f ac">
        <t-checkbox v-model="todayNoMore">今日不再展示</t-checkbox>
      <t-button theme="default" variant="outline" @click="handleClose">关闭</t-button>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { MdPreview } from "md-editor-v3";
import "md-editor-v3/lib/preview.css";

const visible = defineModel<boolean>({ required: true });
const todayNoMore = defineModel<boolean>("todayNoMore", { default: false });
const emit = defineEmits<{
  close: [todayNoMore: boolean];
}>();

interface NoticeItem {
  id?: number | string;
  content: string;
  createTime?: string;
}

withDefaults(
  defineProps<{
    title?: string;
    notices?: NoticeItem[];
  }>(),
  {
    title: "公告详情",
    notices: () => [],
  },
);

function handleClose() {
  emit("close", todayNoMore.value);
  visible.value = false;
}
</script>

<style lang="scss" scoped>
.previewWrap {
  max-height: 55vh;
  overflow: auto;
  padding: 8px 4px 0 0;

  :deep(.md-editor-preview-wrapper) {
    padding-top: 0;
  }

  :deep(h1:first-child),
  :deep(h2:first-child),
  :deep(p:first-child) {
    margin-top: 0;
  }
}

.noticeList {
  gap: 20px;
}

.noticeItem {
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }
}

.noticeMeta {
  margin-bottom: 10px;
  font-size: 12px;
  color: #6b7280;
}

.dialogActions {
  margin-top: 16px;
  justify-content: flex-end;
  gap: 10px;
}

.dialogOptions {
  margin-top: 12px;
}
</style>
