<template>
  <t-dialog top="60px" :visible="visible" :header="mode === 'create' ? '新增供应商' : '编辑供应商'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'" :confirm-loading="submitting" cancel-btn="取消" width="860px"
    @confirm="handleConfirm" @close="handleClose" @update:visible="handleVisibleChange">
    <t-form class="vendor-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="名称" required>
          <t-input v-model="formData.name" clearable placeholder="请输入供应商名称" />
        </t-form-item>
        <t-form-item label="代码" required class="form-item-full">
          <CodeEditor v-model:value="formData.code" language="typescript" theme="vs-dark" :height="420"
            :options="editorOptions" />
        </t-form-item>
        <t-form-item label="权重" required>
          <t-input-number v-model="formData.weight" style="width: 100%" theme="normal" :min="0" placeholder="请输入权重" />
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import { CodeEditor } from "monaco-editor-vue3";
import request from "@/utils/axios";
import type { ApiResponse, SupplierFormMode, SupplierFormPayload, TSupplier } from "../types";

async function fetchDefaultCode(): Promise<string> {
  try {
    const res = await request.post("/supplier/getDefaultCode", {}) as ApiResponse<{ code: string }>;
    return res.data?.code ?? "";
  } catch {
    return "";
  }
}
const editorOptions = {
  fontSize: 14,
  automaticLayout: true,
  tabSize: 2,
  scrollBeyondLastLine: false,
  formatOnPaste: true,
  formatOnType: true,
};
type FuseValue = 1 | 0 | -1;


type VendorFormData = {
  id: number | undefined;
  code: string;
  name: string;
  weight: number;
};

const props = withDefaults(
  defineProps<{
    item?: TSupplier | null;
    mode: SupplierFormMode;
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
  submit: [payload: SupplierFormPayload];
}>();

function createDefaultForm(): VendorFormData {
  return {
    id: undefined,
    code: "",
    name: "",
    weight: 0,
  };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    id: props.item?.id,
    code: props.item?.code ?? "",
    name: props.item?.name ?? "",
    weight: Number(props.item?.weight ?? 0),
  });
}

watch(
  () => [props.visible, props.item, props.mode] as const,
  async ([visible, item, mode]) => {
    syncFormData();
    if (visible && mode === "create") {
      const defaultCode = await fetchDefaultCode();
      formData.code = defaultCode;
    }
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
  const name = formData.name.trim();
  const code = formData.code.trim();

  if (!name) {
    MessagePlugin.warning("请输入供应商名称");
    return;
  }
  if (!code) {
    MessagePlugin.warning("请输入供应商相关代码");
    return;
  }

  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少供应商 ID，无法编辑");
    return;
  }

  emit("submit", {
    id: formData.id,
    name,
    code,
    weight: Number(formData.weight ?? 0),
  });
}
</script>

<style lang="scss" scoped>
.vendor-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;

    .form-item-full {
      grid-column: 1 / -1;
    }
  }
}

@media (max-width: 768px) {
  .vendor-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>
