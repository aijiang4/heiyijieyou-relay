<template>
  <t-dialog
    :visible="visible"
    :header="mode === 'create' ? '新增用户' : '编辑基本信息'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="560px"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange">
    <t-form class="user-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="账号" required>
          <t-input v-model="formData.userName" clearable placeholder="请输入账号" autocomplete="username" />
        </t-form-item>
        <t-form-item label="手机号" required>
          <t-input v-model="formData.phone" clearable placeholder="请输入手机号" autocomplete="phone" />
        </t-form-item>
        <t-form-item :label="mode === 'edit' ? '密码（不修改请留空）' : '密码'" :required="mode === 'create'">
          <t-input v-model="formData.password" type="password" clearable placeholder="请输入密码" autocomplete="current-password" />
        </t-form-item>
        <!-- 新增模式额外字段 -->
        <template v-if="mode === 'create'">
          <t-form-item label="状态" required>
            <t-select v-model="formData.state" placeholder="请选择状态">
              <t-option v-for="item in stateOptions" :key="item.value" :label="item.label" :value="item.value" />
            </t-select>
          </t-form-item>
          <t-form-item label="折扣">
            <t-input-number
              v-model="formData.discount"
              style="width: 100%"
              theme="normal"
              :min="0"
              :max="1"
              :step="0.01"
              placeholder="请输入折扣，范围 0-1" />
          </t-form-item>
          <t-form-item label="总金额">
            <t-input-number style="width: 100%" v-model="formData.totalPoints" theme="normal" :min="0" placeholder="请输入总金额" />
          </t-form-item>
        </template>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { TUser, UserFormMode, UserCreatePayload, UserEditInfoPayload } from "../types";

type UserFormData = {
  id: number | undefined;
  password: string;
  phone: string;
  state: number;
  discount: number;
  totalPoints: number;
  userName: string;
};

const props = withDefaults(
  defineProps<{
    visible: boolean;
    mode: UserFormMode;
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
  submitCreate: [payload: UserCreatePayload];
  submitEditInfo: [payload: UserEditInfoPayload];
}>();

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

function createDefaultForm(): UserFormData {
  return {
    id: undefined,
    userName: "",
    phone: "",
    password: "",
    state: 1,
    discount: 1,
    totalPoints: 0,
  };
}

const formData = reactive(createDefaultForm());

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    id: props.user?.id,
    userName: props.user?.userName ?? "",
    phone: props.user?.phone ?? "",
    password: "",
    state: props.user?.state ?? 1,
    discount: props.user?.discount ?? 1,
    totalPoints: props.user?.totalPoints ?? 0,
  });
}

watch(() => [props.visible, props.user, props.mode], syncFormData, { immediate: true });

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  const userName = formData.userName.trim();
  const phone = formData.phone.trim();
  const password = formData.password.trim();

  if (!userName) {
    MessagePlugin.warning("请输入账号");
    return;
  }
  if (!phone) {
    MessagePlugin.warning("请输入手机号");
    return;
  }
  if (props.mode === "create" && !password) {
    MessagePlugin.warning("请输入密码");
    return;
  }

  if (props.mode === "create") {
    if (
      formData.discount !== undefined &&
      (Number.isNaN(Number(formData.discount)) || Number(formData.discount) < 0 || Number(formData.discount) > 1)
    ) {
      MessagePlugin.warning("折扣只能在 0 到 1 之间");
      return;
    }
    emit("submitCreate", {
      userName,
      phone,
      password,
      state: formData.state,
      discount: formData.discount,
      totalPoints: Number(formData.totalPoints || 0),
    });
  } else {
    if (!formData.id) {
      MessagePlugin.warning("缺少用户 ID，无法编辑");
      return;
    }
    emit("submitEditInfo", {
      id: formData.id,
      userName,
      phone,
      password,
    });
  }
}
</script>

<style lang="scss" scoped>
.user-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }
}

@media (max-width: 768px) {
  .user-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>
