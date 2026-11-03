<template>
  <t-dialog :visible="visible" header="订单详情" top="100px" :footer="false" width="720px" @close="handleClose"
    @update:visible="handleVisibleChange">
    <div class="detailGrid">
      <div v-for="item in fields" :key="item.key" class="detailItem">
        <span class="detailLabel">{{ item.label }}</span>
        <template v-if="item.type === 'json'">
          <span class="detailValue detailJsonTrigger" :class="{ disabled: item.value === '-' }"
            @click="item.value !== '-' && openJson(String(item.value))">{{ item.value !== '-' ? '[点击查看]' : '-' }}</span>
        </template>
        <t-tooltip v-else :content="String(item.value)" placement="top" :show-arrow="false" theme="light">
          <a v-if="item.type === 'url' && item.value !== '-'" class="detailValue detailLink" :href="String(item.value)"
            target="_blank" rel="noopener noreferrer">{{ item.value }}</a>
          <span v-else class="detailValue">{{ item.value }}</span>
        </t-tooltip>
      </div>
    </div>
  </t-dialog>

  <t-dialog v-model:visible="jsonDialogVisible" header="结果数据" top="100px" :footer="false" width="720px">
    <div class="jsonToolbar">
      <t-button size="medium" variant="outline" @click="copyJson">
        <template #icon>
          <Check v-if="copied" />
          <Copy v-else />
        </template>
        {{ copied ? '已复制' : '复制' }}
      </t-button>
    </div>
    <json-editor-vue class="jsonView" :model-value="parsedJsonValue" mode="view" />
  </t-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Copy, Check } from "@icon-park/vue-next";
import JsonEditorVue from "json-editor-vue3";
import type { TTask } from "../types";

const props = defineProps<{
  visible: boolean;
  task: TTask | null;
}>();

const emit = defineEmits<{
  (e: "update:visible", val: boolean): void;
}>();

const jsonDialogVisible = ref(false);
const jsonContent = ref("");
const parsedJsonValue = ref<unknown>(null);
const copied = ref(false);

function openJson(raw: string) {
  try {
    const parsed = JSON.parse(raw);
    parsedJsonValue.value = parsed;
    jsonContent.value = JSON.stringify(parsed, null, 2);
  } catch {
    parsedJsonValue.value = raw;
    jsonContent.value = raw;
  }
  jsonDialogVisible.value = true;
}

function copyJson() {
  navigator.clipboard.writeText(jsonContent.value).then(() => {
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  });
}

const stateMap: Record<number, string> = {
  "-1": "失败",
  1: "进行中",
  2: "已完成",
};

function formatTime(val?: number | null) {
  if (!val) return "-";
  return new Date(val).toLocaleString("zh-CN", { hour12: false });
}

const fields = computed((): Array<{ key: string; label: string; value: string | number; type?: string }> => {
  const t = props.task;
  if (!t) return [];
  return [
    { key: "id", label: "ID", value: t.id ?? "-" },
    { key: "userId", label: "用户ID", value: t.userId ?? "-" },
    { key: "keyId", label: "Key ID", value: t.keyId ?? "-" },
    { key: "supplierId", label: "供应商ID", value: t.supplierId ?? "-" },
    { key: "taskICode", label: "任务ID", value: t.taskICode ?? "-" },
    { key: "realTaskId", label: "上游ID", value: t.realTaskId ?? "-" },
    { key: "modelName", label: "模型名称", value: t.modelName ?? "-" },
    { key: "type", label: "类型", value: t.type ?? "-" },
    { key: "state", label: "状态", value: t.state != null ? (stateMap[t.state] ?? t.state) : "-" },
    { key: "price", label: "金额", value: t.price ?? "-" },
    { key: "timeConsuming", label: "耗时(s)", value: t.timeConsuming ?? "-" },
    { key: "creationTime", label: "创建时间", value: formatTime(t.creationTime) },
    { key: "completionTime", label: "完成时间", value: formatTime(t.completionTime) },
    { key: "errorReason", label: "错误原因", value: t.errorReason ?? "-" },
    { key: "extractUrl", label: "结果url", value: t.extractUrl ?? "-", type: "url" },
    { key: "resultData", label: "结果数据", value: t.resultData ?? "-", type: "json" },
  ];
});

function handleClose() {
  emit("update:visible", false);
}

function handleVisibleChange(val: boolean) {
  emit("update:visible", val);
}
</script>

<style lang="scss" scoped>
.detailGrid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 24px;
  padding: 4px 0;

  .detailItem {
    display: flex;
    flex-direction: column;
    gap: 4px;

    &:nth-last-child(-n + 3) {
      grid-column: span 2;
    }

    .detailLabel {
      font-size: 12px;
      color: var(--td-text-color-secondary);
    }

    .detailValue {
      font-size: 14px;
      color: var(--td-text-color-primary);
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      cursor: default;
    }

    .detailLink {
      color: var(--td-brand-color);
      text-decoration: none;
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }
    }

    .detailJsonTrigger {
      color: var(--td-brand-color);
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }

      &.disabled {
        color: var(--td-text-color-primary);
        cursor: default;

        &:hover {
          text-decoration: none;
        }
      }
    }
  }
}

.jsonToolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.jsonView {
  height: 60vh;
}
</style>
