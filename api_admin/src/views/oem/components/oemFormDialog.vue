<template>
  <t-dialog
    :visible="visible"
    :header="mode === 'create' ? '新增 OEM' : '编辑 OEM'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="640px"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange"
  >
    <t-form class="oem-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="名称" required>
          <t-input v-model="formData.name" clearable placeholder="请输入 OEM 名称" />
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { OemFormMode, OemFormPayload, TOem } from "../types";

type OemFormData = {
  id: number | undefined;
  name: string;
};

const props = withDefaults(
  defineProps<{
    item?: TOem | null;
    mode: OemFormMode;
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
  submit: [payload: OemFormPayload];
}>();

function createDefaultForm(): OemFormData {
  return {
    id: undefined,
    name: "",
  };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    id: props.item?.id,
    name: props.item?.name ?? "",
  });
}

watch(() => [props.visible, props.item, props.mode], syncFormData, { immediate: true });

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  const name = formData.name.trim();

  if (!name) {
    MessagePlugin.warning("请输入 OEM 名称");
    return;
  }
  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少 OEM ID，无法编辑");
    return;
  }

  emit("submit", {
    id: formData.id,
    name,
  });
}
</script>

<style lang="scss" scoped>
.oem-form {
  .form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0 16px;
  }
}
</style>