<template>
  <t-dialog :visible="visible" header="用户充值" confirm-btn="确认充值" :confirm-loading="submitting" cancel-btn="取消"
    width="720px" @confirm="handleConfirm" @close="handleClose" @update:visible="handleVisibleChange">
    <div class="recharge-dialog">
      <div class="user-summary">
        <div class="summary-label">充值账号</div>
        <div class="summary-value">{{ user?.userName || "-" }}</div>
        <div class="summary-meta">
          <span>用户 ID：{{ user?.id || "-" }}</span>
          <span>当前余额：{{ formatPoints(Number(user?.totalPoints)) }}</span>
          <span v-if="amount && amount > 0">充值后余额：{{ formatPoints(getPreviewPoints()) }}</span>
        </div>
      </div>

      <t-form class="recharge-form" label-align="top">
        <div class="form-grid">
          <t-form-item label="充值金额" required>
            <t-input-number v-model="amount" style="width: 100%" theme="normal" :min="0" placeholder="请输入充值金额" />
          </t-form-item>
        </div>

        <t-form-item label="充值备注">
          <t-textarea v-model="remark" :maxlength="100" clearable placeholder="请输入备注，可选"
            :autosize="{ minRows: 3, maxRows: 5 }" />
        </t-form-item>
      </t-form>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { TUser, UserRechargePayload } from "../types";

const props = withDefaults(
  defineProps<{
    submitting?: boolean;
    user?: TUser | null;
    visible: boolean;
  }>(),
  {
    submitting: false,
    user: null,
  },
);

const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [payload: UserRechargePayload];
}>();

const amount = ref<number | undefined>(undefined);
const remark = ref("");

watch(
  () => [props.visible, props.user?.id],
  function () {
    amount.value = undefined;
    remark.value = "";
  },
  { immediate: true },
);

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

// 预览充值后的余额
function getPreviewPoints() {
  return Number(props.user?.totalPoints || 0) + Number(amount.value || 0);
}

function formatPoints(value?: number | null) {
  if (typeof value !== "number") return "0";
  return value.toLocaleString("zh-CN");
}

function handleConfirm() {
  if (!props.user?.id) {
    MessagePlugin.warning("缺少用户 ID，无法充值");
    return;
  }

  const finalAmount = Number(amount.value || 0);

  if (finalAmount <= 0) {
    MessagePlugin.warning("请输入正确的充值金额");
    return;
  }

  emit("submit", {
    id: props.user.id,
    userName: props.user.userName ?? "",
    amount: finalAmount,
    remark: remark.value.trim(),
  });
}
</script>

<style lang="scss" scoped>
.recharge-dialog {
  .user-summary {
    padding: 16px 18px;
    border-radius: 16px;
    background: linear-gradient(135deg, #fff8ea 0%, #fff2cf 100%);
    border: 1px solid #f6d58a;

    .summary-label {
      font-size: 12px;
      color: #8a5a00;
    }

    .summary-value {
      margin-top: 6px;
      font-size: 24px;
      font-weight: 600;
      color: #1f2329;
    }

    .summary-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 20px;
      margin-top: 8px;
      font-size: 13px;
      color: #6b7280;
    }
  }

  .ratio-banner {
    margin: 18px 0 16px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #f8fafc;
    border: 1px solid #e5e7eb;
    font-size: 14px;
    color: #475569;
  }

  .recharge-form {
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 16px;
    }
  }
}

@media (max-width: 768px) {
  .recharge-dialog {
    .recharge-form {
      .form-grid {
        grid-template-columns: 1fr;
      }
    }
  }
}
</style>
