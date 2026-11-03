<template>
  <t-dialog :visible="visible" :header="mode === 'create' ? '新增 Key' : '编辑 Key'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'" :confirm-loading="submitting" cancel-btn="取消" width="860px"
    @confirm="handleConfirm" @close="handleClose" @update:visible="handleVisibleChange">
    <t-form class="key-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="Key">
          <t-input v-model="formData.key" clearable placeholder="不输入默认系统生成" />
        </t-form-item>
        <t-form-item label="名称" required>
          <t-input v-model="formData.name" clearable placeholder="请输入名称" />
        </t-form-item>
        <t-form-item label="归属用户" required>
          <TableSingleSelect v-model="formData.userId" api-path="/user/getUsers" :columns="userColumns"
            label-key="userName" placeholder="点击选择用户" :search-fields="userSearchFields" title="选择用户" value-key="id" />
        </t-form-item>
        <t-form-item label="分组" required>
          <TableSingleSelect v-model="formData.groupId" api-path="/group/getGroups" :columns="groupColumns"
            label-key="name" placeholder="点击选择分组" :search-fields="groupSearchFields" title="选择分组" value-key="id" />
        </t-form-item>
        <t-form-item label="额度类型" required>
          <t-select v-model="formData.quotaType" placeholder="请选择额度类型">
            <t-option v-for="item in quotaTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </t-select>
        </t-form-item>
        <t-form-item label="余额" required>
          <t-input-number style="width: 100%" v-model="formData.balance" theme="normal" :min="0" placeholder="请输入余额" />
        </t-form-item>
        <t-form-item label="到期类型" required>
          <t-select v-model="formData.expirationType" placeholder="请选择到期类型">
            <t-option v-for="item in expirationTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </t-select>
        </t-form-item>
        <t-form-item label="到期时间" required>
          <t-date-picker style="width: 100%" v-model="expirationDateTime" :disabled="formData.expirationType === 0"
            clearable enable-time-picker format="YYYY-MM-DD HH:mm:ss" placeholder="请选择到期时间，永久类型可留空" />
        </t-form-item>
        <t-form-item label="状态" required>
          <t-select v-model="formData.state" placeholder="请选择状态">
            <t-option v-for="item in stateOptions" :key="item.value" :label="item.label" :value="item.value" />
          </t-select>
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import dayjs from "dayjs";
import { reactive, ref, resolveComponent, watch } from "vue";
import type { TableProps } from "tdesign-vue-next";
import { MessagePlugin } from "tdesign-vue-next";
import TableSingleSelect from "@/components/tableSingleSelect.vue";
import type { KeyFormMode, KeyFormPayload, TKey } from "../types";

type KeyFormData = {
  balance: number;
  expirationTime: number;
  expirationType: number;
  groupId: number;
  id: number | undefined;
  key: string;
  name: string;
  quotaType: number;
  state: number;
  userId: number;
};

const props = withDefaults(
  defineProps<{
    item?: TKey | null;
    mode: KeyFormMode;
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
  submit: [payload: KeyFormPayload];
}>();

const quotaTypeOptions = [
  { label: "无限额度", value: 0 },
  { label: "限制额度", value: 1 },
];

const expirationTypeOptions = [
  { label: "永久", value: 0 },
  { label: "自定义", value: 1 },
];

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

const userSearchFields = [
  { key: "id", label: "ID", type: "number" as const, min: 1 },
  { key: "userName", label: "账号" },
  { key: "phone", label: "手机号" },
];

const groupSearchFields = [
  { key: "id", label: "ID", type: "number" as const, min: 1 },
  { key: "name", label: "名称" },
  { key: "discount", label: "折扣", type: "number" as const, min: 0 },
];

const userColumns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 90, align: "center" },
  { colKey: "userName", title: "账号", minWidth: 180, ellipsis: true },
  { colKey: "phone", title: "手机号", minWidth: 180, ellipsis: true },
  {
    colKey: "state",
    title: "状态",
    width: 100,
    align: "center",
    cell: (h, { row }) => {
      const isEnabled = Number(row?.state) === 1;
      return h(
        resolveComponent("t-tag"),
        {
          theme: isEnabled ? "success" : "warning",
        },
        {
          default: () => (isEnabled ? "启用" : "禁用"),
        },
      );
    },
  },
];

const groupColumns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 90, align: "center" },
  { colKey: "name", title: "名称", minWidth: 180, ellipsis: true },
  { colKey: "discount", title: "折扣", width: 120, align: "right" },
];

function createDefaultForm(): KeyFormData {
  return {
    balance: 0,
    expirationTime: 0,
    expirationType: 0,
    groupId: 0,
    id: undefined,
    key: "",
    name: "",
    quotaType: 0,
    state: 1,
    userId: 0,
  };
}

const formData = reactive(createDefaultForm());
const expirationDateTime = ref<string>("");

function toDateTimeString(timestamp?: number | null) {
  if (typeof timestamp !== "number" || timestamp <= 0) {
    return "";
  }

  const normalized = String(timestamp).length === 10 ? timestamp * 1000 : timestamp;
  return dayjs(normalized).format("YYYY-MM-DD HH:mm:ss");
}

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    balance: Number(props.item?.balance ?? 0),
    expirationTime: Number(props.item?.expirationTime ?? 0),
    expirationType: Number(props.item?.expirationType ?? 0),
    groupId: Number(props.item?.groupId ?? 0),
    id: props.item?.id,
    key: props.item?.key ?? "",
    name: props.item?.name ?? "",
    quotaType: Number(props.item?.quotaType ?? 0),
    state: Number(props.item?.state ?? 1),
    userId: Number(props.item?.userId ?? 0),
  });

  expirationDateTime.value = formData.expirationType === 1 ? toDateTimeString(formData.expirationTime) : "";
}

watch(() => [props.visible, props.item, props.mode], syncFormData, { immediate: true });
watch(
  () => formData.expirationType,
  (value) => {
    if (value === 0) {
      expirationDateTime.value = "";
      formData.expirationTime = 0;
    }
  },
);

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  const key = formData.key.trim();
  const name = formData.name.trim();
  if (!name) {
    MessagePlugin.warning("请输入名称");
    return;
  }
  if (!formData.userId) {
    MessagePlugin.warning("请选择归属用户");
    return;
  }
  if (!formData.groupId) {
    MessagePlugin.warning("请选择分组");
    return;
  }
  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少 Key ID，无法编辑");
    return;
  }
  if (formData.expirationType === 1 && !expirationDateTime.value) {
    MessagePlugin.warning("自定义到期类型时，到期时间必须大于 0");
    return;
  }

  const expirationTime = formData.expirationType === 0 ? 0 : dayjs(expirationDateTime.value).valueOf();

  emit("submit", {
    id: formData.id,
    key,
    name,
    userId: Number(formData.userId || 0),
    groupId: Number(formData.groupId || 0),
    quotaType: Number(formData.quotaType || 0),
    balance: Number(formData.balance || 0),
    expirationType: Number(formData.expirationType || 0),
    expirationTime,
    state: Number(formData.state || 0),
  });
}
</script>

<style lang="scss" scoped>
.key-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }
}

@media (max-width: 768px) {
  .key-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>
