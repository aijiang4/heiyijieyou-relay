<template>
  <t-dialog
    :visible="visible"
    :header="mode === 'create' ? '新增分组' : '编辑分组'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="640px"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange"
  >
    <t-form class="group-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="名称" required>
          <t-input v-model="formData.name" clearable placeholder="请输入分组名称" />
        </t-form-item>
        <t-form-item label="折扣" required>
          <t-input-number
            v-model="formData.discount"
            style="width: 100%"
            theme="normal"
            :min="0"
            :max="1"
            :step="0.01"
            placeholder="请输入折扣，范围 0-1"
          />
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { GroupFormMode, GroupFormPayload, TGroup } from "../types";

type GroupFormData = {
  discount: number;
  id: number | undefined;
  name: string;
};

const props = withDefaults(
  defineProps<{
    item?: TGroup | null;
    mode: GroupFormMode;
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
  submit: [payload: GroupFormPayload];
}>();

function createDefaultForm(): GroupFormData {
  return {
    discount: 0,
    id: undefined,
    name: "",
  };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    discount: Number(props.item?.discount ?? 0),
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
    MessagePlugin.warning("请输入分组名称");
    return;
  }
  if (Number(formData.discount) < 0 || Number(formData.discount) > 1) {
    MessagePlugin.warning("折扣只能在 0 到 1 之间");
    return;
  }
  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少分组 ID，无法编辑");
    return;
  }

  emit("submit", {
    id: formData.id,
    name,
    discount: Number(formData.discount || 0),
  });
}
</script>

<style lang="scss" scoped>
.group-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }
}

@media (max-width: 768px) {
  .group-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>