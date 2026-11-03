<template>
  <t-dialog :visible="visible" header="编辑折扣" confirm-btn="保存" :confirm-loading="submitting" cancel-btn="取消"
    width="480px" @confirm="handleConfirm" @close="handleClose" @update:visible="handleVisibleChange">
    <t-form class="discount-form" label-align="top">
      <t-form-item label="折扣">
        <t-input-number v-model="formData.discount" style="width: 100%" theme="normal" :min="0" :max="1" :step="0.01"
          placeholder="请输入折扣，范围 0-1" />
      </t-form-item>
      <t-form-item label="模型折扣">
        <t-select v-model="formData.modelDiscountIds" :loading="modelsLoading" multiple filterable clearable
          style="width: 100%" placeholder="请选择模型（可多选）">
          <t-option v-for="model in modelOptions" :key="model.id" :label="model.name" :value="model.id" />
        </t-select>
      </t-form-item>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import request from "@/utils/axios";
import type { TUser, UserEditDiscountPayload } from "../types";

interface ModelOption {
  id: number;
  name: string;
}

interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}

type DiscountFormData = {
  id: number | undefined;
  discount: number;
  modelDiscountIds: number[];
};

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
  submit: [payload: UserEditDiscountPayload];
}>();

const modelOptions = ref<ModelOption[]>([]);
const modelsLoading = ref(false);

async function fetchModels() {
  modelsLoading.value = true;
  try {
    const res = await (request.post("/user/getModel", {}) as Promise<ApiResponse<ModelOption[]>>);
    modelOptions.value = (res.data ?? []).filter((m) => m.id != null && m.name != null) as ModelOption[];
  } catch {
    // 静默失败，选项为空
  } finally {
    modelsLoading.value = false;
  }
}

function createDefaultForm(): DiscountFormData {
  return { id: undefined, discount: 1, modelDiscountIds: [] };
}

const formData = reactive(createDefaultForm());

function parseModelDiscountIds(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function syncFormData() {
  Object.assign(formData, {
    id: props.user?.id,
    discount: props.user?.discount ?? 1,
    modelDiscountIds: parseModelDiscountIds(props.user?.modelDiscount),
  });
}

watch(() => [props.visible, props.user], syncFormData, { immediate: true });

watch(
  () => props.visible,
  (val) => {
    if (val && modelOptions.value.length === 0) fetchModels();
  },
  { immediate: true },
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

  const discountValue = Number(formData.discount);
  if (
    Number.isNaN(discountValue) ||
    discountValue < 0 ||
    discountValue > 1
  ) {
    MessagePlugin.warning("折扣只能在 0 到 1 之间");
    return;
  }

  emit("submit", {
    id: formData.id,
    discount: discountValue,
    modelDiscount: JSON.stringify(formData.modelDiscountIds),
  });
}
</script>

<style lang="scss" scoped>
.discount-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>
