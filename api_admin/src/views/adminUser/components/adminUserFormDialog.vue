<template>
  <t-dialog
    :visible="visible"
    :header="mode === 'create' ? '新增账号' : '编辑账号'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="480px"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange">
    <t-form class="admin-user-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="用户名" required>
          <t-input v-model="formData.username" clearable placeholder="请输入用户名" autocomplete="username" />
        </t-form-item>
        <t-form-item label="手机号">
          <t-input v-model="formData.phone" clearable placeholder="请输入手机号" autocomplete="phone" />
        </t-form-item>
        <t-form-item :label="mode === 'edit' ? '密码（不修改请留空）' : '密码'" :required="mode === 'create'">
          <t-input v-model="formData.password" type="password" clearable placeholder="请输入密码" autocomplete="current-password" />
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
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { TAdminUser, AdminUserFormMode, AdminUserCreatePayload, AdminUserUpdatePayload } from "../types";

type AdminUserFormData = {
  id: number | undefined;
  username: string;
  phone: string;
  password: string;
  state: number;
};

const props = withDefaults(
  defineProps<{
    visible: boolean;
    mode: AdminUserFormMode;
    submitting?: boolean;
    adminUser?: TAdminUser | null;
  }>(),
  {
    submitting: false,
    adminUser: null,
  },
);

const emit = defineEmits<{
  "update:visible": [value: boolean];
  submitCreate: [payload: AdminUserCreatePayload];
  submitUpdate: [payload: AdminUserUpdatePayload];
}>();

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

function createDefaultForm(): AdminUserFormData {
  return {
    id: undefined,
    username: "",
    phone: "",
    password: "",
    state: 1,
  };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    id: props.adminUser?.id,
    username: props.adminUser?.username ?? "",
    phone: props.adminUser?.phone ?? "",
    password: "",
    state: props.adminUser?.state ?? 1,
  });
}

watch(() => [props.visible, props.adminUser, props.mode], syncFormData, { immediate: true });

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  const username = formData.username.trim();
  const phone = formData.phone.trim();
  const password = formData.password.trim();

  if (!username) {
    MessagePlugin.warning("请输入用户名");
    return;
  }
  if (props.mode === "create" && !password) {
    MessagePlugin.warning("请输入密码");
    return;
  }

  if (props.mode === "create") {
    emit("submitCreate", { username, phone, password, state: formData.state });
  } else {
    if (!formData.id) {
      MessagePlugin.warning("缺少账号 ID，无法编辑");
      return;
    }
    emit("submitUpdate", { id: formData.id, username, phone, password, state: formData.state });
  }
}
</script>

<style lang="scss" scoped>
.admin-user-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }
}

@media (max-width: 768px) {
  .admin-user-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>
