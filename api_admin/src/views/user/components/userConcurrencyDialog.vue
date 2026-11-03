<template>
  <t-dialog :visible="visible" header="编辑并发" confirm-btn="保存" :confirm-loading="submitting" cancel-btn="取消"
    width="480px" @confirm="handleConfirm" @close="handleClose" @update:visible="handleVisibleChange">
    <t-form class="concurrencyForm" label-align="top">
      <t-form-item label="查询并发（API）">
        <t-input-number v-model="formData.apiReqMaxPerMin" style="width: 100%" theme="normal" :min="0"
          placeholder="请输入每分钟最大 API 请求并发数" />
      </t-form-item>
      <t-form-item label="网页并发">
        <t-input-number v-model="formData.webReqMaxPerMin" style="width: 100%" theme="normal" :min="0"
          placeholder="请输入每分钟最大网页请求并发数" />
      </t-form-item>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { TUser, UserEditConcurrencyPayload } from "../types";

const props = withDefaults(
  defineProps<{
    visible: boolean;
    submitting?: boolean;
    user?: TUser | null;
  }>(),
  {
    submitting: false,
    user: null,
  },
);

const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [payload: UserEditConcurrencyPayload];
}>();

type ConcurrencyFormData = {
  id: number | undefined;
  apiReqMaxPerMin: number;
  webReqMaxPerMin: number;
};

function createDefaultForm(): ConcurrencyFormData {
  return { id: undefined, apiReqMaxPerMin: 0, webReqMaxPerMin: 0 };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, {
    id: props.user?.id,
    apiReqMaxPerMin: props.user?.apiReqMaxPerMin ?? 0,
    webReqMaxPerMin: props.user?.webReqMaxPerMin ?? 0,
  });
}

watch(
  () => props.visible,
  (val) => { if (val) syncFormData(); },
  { immediate: true },
);

watch(
  () => props.user,
  () => { if (props.visible) syncFormData(); },
);

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  if (!formData.id) {
    MessagePlugin.warning("缺少用户 ID，无法编辑");
    return;
  }

  const apiVal = Number(formData.apiReqMaxPerMin);
  const webVal = Number(formData.webReqMaxPerMin);

  if (Number.isNaN(apiVal) || apiVal < 0) {
    MessagePlugin.warning("查询并发不能小于 0");
    return;
  }
  if (Number.isNaN(webVal) || webVal < 0) {
    MessagePlugin.warning("网页并发不能小于 0");
    return;
  }

  emit("submit", {
    id: formData.id,
    apiReqMaxPerMin: apiVal,
    webReqMaxPerMin: webVal,
  });
}
</script>

<style lang="scss" scoped>
.concurrencyForm {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>
