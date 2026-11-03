<template>
  <t-dialog
    :visible="visible"
    header="编辑金额"
    confirm-btn="保存"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="480px"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange">
    <t-form class="points-form" label-align="top">
      <t-form-item label="总金额">
        <t-input-number
          v-model="formData.totalPoints"
          style="width: 100%"
          theme="normal"
          :min="0"
          placeholder="请输入总金额" />
      </t-form-item>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { TUser, UserEditPointsPayload } from "../types";

type PointsFormData = {
  id: number | undefined;
  totalPoints: number;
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
  submit: [payload: UserEditPointsPayload];
}>();

function createDefaultForm(): PointsFormData {
  return { id: undefined, totalPoints: 0 };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, {
    id: props.user?.id,
    totalPoints: props.user?.totalPoints ?? 0,
  });
}

watch(() => [props.visible, props.user], syncFormData, { immediate: true });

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
  emit("submit", {
    id: formData.id,
    totalPoints: Number(formData.totalPoints || 0),
  });
}
</script>

<style lang="scss" scoped>
.points-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>
