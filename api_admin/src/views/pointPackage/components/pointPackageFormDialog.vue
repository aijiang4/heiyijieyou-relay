<template>
  <t-dialog
    :visible="visible"
    :header="mode === 'create' ? '新增充值包' : '编辑充值包'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="680px"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange">
    <t-form class="point-package-form" label-align="top">
      <div class="form-grid">
        <t-form-item label="价格" required>
          <t-input-number v-model="formData.money" style="width: 100%" theme="normal" :decimalPlaces="2" :min="0" placeholder="请输入价格" />
        </t-form-item>
        <t-form-item label="金额" required>
          <t-input-number v-model="formData.integral" style="width: 100%" theme="normal" :min="0" :decimalPlaces="2" placeholder="请输入金额" />
        </t-form-item>
        <t-form-item label="赠送比例">
          <t-input-number
            v-model="giveAwayPercent"
            style="width: 100%"
            theme="normal"
            :min="0"
            :step="1"
            placeholder="请输入赠送比例，例如 50"
            suffix="%" />
        </t-form-item>
        <t-form-item label="描述">
          <t-input v-model="formData.describe" clearable placeholder="请输入描述，例如 赠送50%" />
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import type { PointPackageFormMode, PointPackageFormPayload, TPointsPackage } from "../types";

type PointPackageFormData = {
  describe: string;
  giveAway: number;
  id: number | undefined;
  integral: number;
  money: number;
};

const props = withDefaults(
  defineProps<{
    item?: TPointsPackage | null;
    mode: PointPackageFormMode;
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
  submit: [payload: PointPackageFormPayload];
}>();

function createDefaultForm(): PointPackageFormData {
  return {
    describe: "",
    giveAway: 0,
    id: undefined,
    integral: 0,
    money: 0,
  };
}

const formData = reactive(createDefaultForm());

const giveAwayPercent = computed<number>({
  get: function () {
    return Number(formData.giveAway || 0) * 100;
  },
  set: function (value) {
    formData.giveAway = Number(value || 0) / 100;
  },
});

function syncFormData() {
  Object.assign(formData, createDefaultForm(), {
    describe: props.item?.describe ?? "",
    giveAway: Number(props.item?.giveAway ?? 0),
    id: props.item?.id,
    integral: Number(props.item?.integral ?? 0),
    money: Number(props.item?.money ?? 0),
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
  if (Number(formData.money || 0) <= 0) {
    MessagePlugin.warning("请输入正确的价格");
    return;
  }
  if (Number(formData.integral || 0) <= 0) {
    MessagePlugin.warning("请输入正确的金额");
    return;
  }
  if (Number(formData.giveAway || 0) < 0) {
    MessagePlugin.warning("赠送比例不能小于 0%");
    return;
  }
  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少充值包 ID，无法编辑");
    return;
  }

  emit("submit", {
    id: formData.id,
    describe: formData.describe.trim(),
    giveAway: Number(formData.giveAway || 0),
    integral: Number(formData.integral || 0),
    money: Number(formData.money || 0),
  });
}
</script>

<style lang="scss" scoped>
.point-package-form {
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }
}

@media (max-width: 768px) {
  .point-package-form {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }
}
</style>
