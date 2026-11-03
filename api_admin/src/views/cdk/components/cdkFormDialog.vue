<template>
  <t-dialog :visible="visible" :header="mode === 'create' ? '新增兑换码' : '编辑兑换码'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'" :confirm-loading="submitting" cancel-btn="取消" width="760px"
    @confirm="handleConfirm" @close="handleClose" @update:visible="handleVisibleChange">
    <t-form class="cdk-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="兑换码" required>
          <t-input v-model="formData.key" clearable placeholder="请输入兑换码" />
        </t-form-item>
        <t-form-item label="可兑换金额" required>
          <t-input-number v-model="formData.amount" style="width: 100%" theme="normal" :min="0" placeholder="请输入金额" />
        </t-form-item>
        <t-form-item label="已使用次数">
          <t-input-number v-model="formData.number" style="width: 100%" theme="normal" :min="0"
            placeholder="请输入已使用次数" />
        </t-form-item>
        <t-form-item label="总次数">
          <t-input-number v-model="formData.targetNumber" style="width: 100%" theme="normal" :min="0"
            placeholder="请输入总次数" />
        </t-form-item>
        <t-form-item label="状态" required>
          <t-select v-model="formData.state" placeholder="请选择状态">
            <t-option v-for="item in stateOptions" :key="item.value" :label="item.label" :value="item.value" />
          </t-select>
        </t-form-item>
        <t-form-item label="过期时间">
          <t-date-picker v-model="expireDateTime" style="width: 100%" clearable enable-time-picker
            format="YYYY-MM-DD HH:mm:ss" placeholder="请选择过期时间" />
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import dayjs from "dayjs";
import { reactive, ref, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { CdkFormMode, CdkFormPayload, TCDK } from "../types";

type CdkFormData = {
  amount: number;
  expireTime: number | undefined;
  id: number | undefined;
  key: string;
  number: number;
  state: number;
  targetNumber: number;
};

const props = withDefaults(
  defineProps<{
    item?: TCDK | null;
    mode: CdkFormMode;
    submitting?: boolean;
    visible: boolean;
  }>(),
  {
    item: null,
    submitting: false,
  },
);

const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [payload: CdkFormPayload];
}>();

const stateOptions = [
  { label: "可用", value: 1 },
  { label: "不可用", value: 0 },
];

function createDefaultForm(): CdkFormData {
  return {
    amount: 0,
    expireTime: undefined,
    id: undefined,
    key: "",
    number: 0,
    state: 1,
    targetNumber: 1,
  };
}

const formData = reactive(createDefaultForm());
const expireDateTime = ref<string>("");

function toDateTimeString(timestamp?: number | null) {
  if (typeof timestamp !== "number" || timestamp <= 0) {
    return "";
  }

  const normalized = String(timestamp).length === 10 ? timestamp * 1000 : timestamp;
  return dayjs(normalized).format("YYYY-MM-DD HH:mm:ss");
}

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    amount: Number(props.item?.amount ?? 0),
    expireTime: props.item?.expireTime ?? undefined,
    id: props.item?.id,
    key: props.item?.key ?? "",
    number: Number(props.item?.number ?? 0),
    state: Number(props.item?.state ?? 1),
    targetNumber: Number(props.item?.targetNumber ?? 1),
  });

  expireDateTime.value = toDateTimeString(formData.expireTime);
}

watch(() => [props.visible, props.item, props.mode], syncFormData, { immediate: true });

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  const key = formData.key.trim();

  if (Number(formData.amount || 0) <= 0) {
    MessagePlugin.warning("请输入正确的金额");
    return;
  }
  if (Number(formData.number || 0) < 0) {
    MessagePlugin.warning("已使用次数不能小于 0");
    return;
  }
  if (Number(formData.targetNumber || 0) < 0) {
    MessagePlugin.warning("总次数不能小于 0");
    return;
  }
  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少兑换码 ID，无法编辑");
    return;
  }

  emit("submit", {
    id: formData.id,
    amount: Number(formData.amount || 0),
    expireTime: expireDateTime.value ? dayjs(expireDateTime.value).valueOf() : undefined,
    key: key || undefined,
    number: Number(formData.number || 0),
    state: Number(formData.state ?? 1),
    targetNumber: Number(formData.targetNumber || 0),
  });
}
</script>

<style lang="scss" scoped>
.cdk-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }
}

@media (max-width: 768px) {
  .cdk-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>