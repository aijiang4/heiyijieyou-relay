<template>
  <t-dialog
    :visible="visible"
    :header="mode === 'create' ? '新增模型' : '编辑模型'"
    :confirm-btn="mode === 'create' ? '创建' : '保存'"
    :confirm-loading="submitting"
    cancel-btn="取消"
    width="1000px"
    placement="center"
    @confirm="handleConfirm"
    @close="handleClose"
    @update:visible="handleVisibleChange">
    <t-form class="modelForm" label-align="top" style="max-height: 60vh; overflow-y: auto; padding-right: 4px">
      <div class="formGrid">
        <t-form-item label="模型名称" name="name" required>
          <div class="nameContent">
            <Input v-model="formData.name" clearable placeholder="请输入模型名称" style="width: 100%" />
            <div class="modelLogoPreview" v-if="formData.name">
              <t-avatar v-if="getModelLogo(formData.name)" size="24px" shape="round" :image="getModelLogo(formData.name)!" />
              <t-avatar v-else size="24px" shape="round">{{ formData.name.charAt(0).toUpperCase() }}</t-avatar>
              <span class="modelCardName">{{ formData.name }}</span>
            </div>
          </div>
        </t-form-item>
        <t-form-item label="代号" name="codeName">
          <Input v-model="formData.codeName" clearable placeholder="请输入代号" />
        </t-form-item>
        <t-form-item label="类型" name="type">
          <Select v-model="formData.type" clearable placeholder="请选择类型" style="width: 100%">
            <Option value="text" label="语言模型" />
            <Option value="image" label="图片模型" />
            <Option value="video" label="视频模型" />
            <Option value="audio" label="音频模型" />
          </Select>
        </t-form-item>
        <t-form-item label="最大Token" name="token">
          <InputNumber v-model="formData.token" style="width: 100%" theme="normal" :min="0" placeholder="请输入最大Token" />
        </t-form-item>
        <t-form-item label="违规返还" name="returnOfViolations">
          <Select v-model="formData.returnOfViolations" clearable placeholder="请选择" style="width: 100%">
            <Option :value="0" label="否" />
            <Option :value="1" label="是" />
          </Select>
        </t-form-item>
        <t-form-item label="失败返还" name="returnOnFailure">
          <Select v-model="formData.returnOnFailure" clearable placeholder="请选择" style="width: 100%">
            <Option :value="0" label="否" />
            <Option :value="1" label="是" />
          </Select>
        </t-form-item>
        <t-form-item label="状态" name="state">
          <Select v-model="formData.state" clearable placeholder="请选择状态" style="width: 100%">
            <Option :value="1" label="上架" />
            <Option :value="0" label="已下架" />
            <Option :value="2" label="维护中" />
          </Select>
        </t-form-item>
        <t-form-item label="熔断状态" name="fuse">
          <Select v-model="formData.fuse" clearable placeholder="请选择熔断状态">
            <t-option :value="1" label="正常" />
            <t-option :value="0" label="半熔断" />
            <t-option :value="-1" label="熔断" />
          </Select>
        </t-form-item>
        <t-form-item label="加价倍率">
          <InputNumber v-model="formData.incrRate" style="width: 100%" theme="normal" :min="0" placeholder="请输入加价倍率" />
        </t-form-item>
        <t-form-item label="模型可见" name="visible">
          <Select v-model="formData.visible" placeholder="请选择" style="width: 100%">
            <Option :value="1" label="是" />
            <Option :value="0" label="否" />
          </Select>
        </t-form-item>
      </div>
      <!-- 计费类型（定价模式） -->
      <div class="formGridFull billingSection">
        <t-form-item label="计费模式" name="billingType">
          <div class="billingTabBar">
            <div
              v-for="tab in billingTabs"
              :key="tab.value"
              class="billingTabItem"
              :class="{ active: formData.billingType === tab.value }"
              @click="switchBillingType(tab.value)">
              {{ tab.label }}
            </div>
          </div>
        </t-form-item>
        <!-- 按量计费 -->
        <div v-if="formData.billingType === 0" class="billingContent">
          <t-form-item label="输入价格" name="billingInputPrice">
            <InputNumber v-model="formData.billingData.inputPrice" theme="normal" :min="0" placeholder="请输入输入价格" style="width: 100%" />
          </t-form-item>
          <t-form-item label="输出价格" name="billingOutputPrice">
            <InputNumber v-model="formData.billingData.outputPrice" theme="normal" :min="0" placeholder="请输入输出价格" style="width: 100%" />
          </t-form-item>
        </div>
        <!-- 按次计费 -->
        <div v-if="formData.billingType === 1" class="billingContent">
          <t-form-item label="固定价格(每次)" name="billingFixedPrice">
            <InputNumber v-model="formData.billingData.fixedPrice" theme="normal" :min="0" placeholder="输入每次价格" style="width: 100%" />
          </t-form-item>
        </div>
        <!-- 按秒计费 -->
        <div v-if="formData.billingType === 2" class="billingContent">
          <t-form-item label="固定价格(每秒)" name="billingFixedPricePerSec">
            <InputNumber v-model="formData.billingData.fixedPrice" theme="normal" :min="0" placeholder="请输入每秒价格" style="width: 100%" />
          </t-form-item>
        </div>
        <!-- 阶梯计费 -->
        <div v-if="formData.billingType === 3" class="billingStepContent">
          <div class="billingStepAddRow">
            <span>阶梯配置</span>
            <t-button theme="primary" variant="outline" size="small" @click="addStep">+ 新增阶梯</t-button>
          </div>
          <div class="billingStepHeader">
            <span class="stepCol">输入最小 tokens</span>
            <span class="stepCol">输入最大 tokens</span>
            <span class="stepCol">输出最小 tokens</span>
            <span class="stepCol">输出最大 tokens</span>
            <span class="stepCol">输入价格</span>
            <span class="stepCol">输出价格</span>
            <span class="stepColAction"></span>
          </div>
          <div v-for="(step, index) in formData.billingData.steps" :key="index" class="billingStepRow">
            <InputNumber v-model="step.inputMinTokens" theme="normal" :min="0" placeholder="输入最小tokens" class="stepInput" />
            <InputNumber v-model="step.inputMaxTokens" theme="normal" :min="0" placeholder="输入最大tokens" class="stepInput" />
            <InputNumber v-model="step.outputMinTokens" theme="normal" :min="0" placeholder="输出最小tokens" class="stepInput" />
            <InputNumber v-model="step.outputMaxTokens" theme="normal" :min="0" placeholder="输出最大tokens" class="stepInput" />
            <InputNumber v-model="step.inputPrice" theme="normal" :min="0" placeholder="输入价格" class="stepInput" />
            <InputNumber v-model="step.outputPrice" theme="normal" :min="0" placeholder="输出价格" class="stepInput" />
            <t-button theme="danger" variant="text" class="stepDeleteBtn" @click="removeStep(index)">删除</t-button>
          </div>
        </div>
        <!-- 规则匹配计费 -->
        <div v-if="formData.billingType === 4" class="billingContent billingContentFull">
          <t-form-item label="计费规则（JSON）" name="billingRuleText">
            <!-- <t-textarea v-model="formData.billingData.ruleText" placeholder='请输入计费规则，例如：{"key": "value"}'
                            :autosize="{ minRows: 6, maxRows: 16 }" class="jsonTextarea" /> -->
            <json-editor-vue class="jsonTextarea" v-model="formData.billingData.ruleText" />
          </t-form-item>
        </div>
        <!-- 缓存读写价格 -->
        <div class="billingContent" v-if="formData.type === 'text'">
          <t-form-item label="缓存读（cacheRead）" name="cacheRead">
            <InputNumber
              v-model="formData.cacheRead"
              theme="normal"
              :min="0"
              :step="0.000001"
              :decimalPlaces="6"
              placeholder="请输入缓存读价格"
              style="width: 100%" />
          </t-form-item>
          <t-form-item label="缓存写（cacheWrite）" name="cacheWrite">
            <InputNumber
              v-model="formData.cacheWrite"
              theme="normal"
              :min="0"
              :step="0.000001"
              :decimalPlaces="6"
              placeholder="请输入缓存写价格"
              style="width: 100%" />
          </t-form-item>
        </div>
      </div>
      <div class="formGrid">
        <t-form-item label="供货商" name="supplierId">
          <Select v-model="formData.supplierId" clearable placeholder="请选择供货商" style="width: 100%" :loading="supplierLoading">
            <Option v-for="item in supplierList" :key="item.id" :value="item.id" :label="item.name" />
          </Select>
        </t-form-item>
        <t-form-item v-if="false" label="分组" name="groupId">
          <Select v-model="formData.groupId" clearable placeholder="请选择分组" style="width: 100%" :loading="groupLoading">
            <Option v-for="item in groupList" :key="item.id" :value="item.id" :label="item.name" />
          </Select>
        </t-form-item>
        <t-form-item label="用户可见" name="visibleUsers">
          <t-select
            v-model="formData.visibleUsers"
            multiple
            filterable
            clearable
            placeholder="输入用户名搜索并回车添加"
            style="width: 100%"
            :loading="userLoading">
            <t-option v-for="user in userList" :key="user.id" :value="user.id" :label="user.username" />
          </t-select>
        </t-form-item>
      </div>
      <div class="formGridFull">
        <t-form-item label="能力类型" name="ability">
          <TagInput v-model="formData.ability" clearable placeholder="输入后按回车添加" style="width: 100%" />
        </t-form-item>
        <t-form-item label="质量" name="quality">
          <TagInput v-model="formData.quality" clearable placeholder="输入后按回车添加" style="width: 100%" />
        </t-form-item>
        <t-form-item label="价格说明" name="illustrate">
          <t-textarea v-model="formData.illustrate" placeholder="请输入价格说明" :autosize="{ minRows: 6, maxRows: 16 }" class="jsonTextarea" />
        </t-form-item>
      </div>
    </t-form>
  </t-dialog>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { Dialog, Form, FormItem, Input, InputNumber, Option, Select, TagInput, MessagePlugin } from "tdesign-vue-next";
import type { GroupFormMode, GroupFormPayload, TGroup } from "../types";
import { providersLogo, modelProviderRules } from "@/utils/providersLogo";
import axios from "@/utils/axios";
import JsonEditorVue from "json-editor-vue3";
// 显式别名，确保模板一定绑定到该组件（避免与其它同名组件/自动注册冲突）
const jsonEditorVue = JsonEditorVue;

type StepItem = {
  inputMinTokens?: number;
  inputMaxTokens?: number;
  outputMinTokens?: number;
  outputMaxTokens?: number;
  inputPrice?: number;
  outputPrice?: number;
};

type BillingData = {
  inputPrice?: number;
  outputPrice?: number;
  fixedPrice?: number;
  inputMinTokens?: number;
  inputMaxTokens?: number;
  outputMinTokens?: number;
  outputMaxTokens?: number;
  ruleText?: string;
  steps?: StepItem[];
};

type GroupFormData = {
  id: number | undefined;
  name: string;
  codeName: string;
  supplierId: number | undefined;
  type: string | undefined;
  groupId: number | undefined;
  ability: string[];
  quality: string[];
  token: number | undefined;
  returnOfViolations: number | undefined;
  returnOnFailure: number | undefined;
  state: number | undefined;
  incrRate: number;
  billingType: number | undefined;
  billingData: BillingData;
  cacheRead: number | undefined;
  cacheWrite: number | undefined;
  illustrate: string | undefined;
  fuse: number | undefined;
  visible: number | undefined;
  visibleUsers: number[];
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

const billingTabs = [
  { value: 0, label: "按量计费" },
  { value: 1, label: "按次计费" },
  { value: 2, label: "按秒计费" },
  { value: 3, label: "阶梯计费" },
  { value: 4, label: "规则匹配" },
];

const createDefaultForm = (): GroupFormData => ({
  id: undefined,
  name: "",
  codeName: "",
  supplierId: undefined,
  type: undefined,
  groupId: undefined,
  ability: [],
  quality: [],
  token: undefined,
  incrRate: 0,
  returnOfViolations: 1,
  returnOnFailure: 1,
  state: undefined,
  billingType: undefined,
  billingData: {},
  cacheRead: undefined,
  cacheWrite: undefined,
  illustrate: "",
  fuse: undefined,
  visible: 1,
  visibleUsers: [],
});

const formData = reactive(createDefaultForm());

// 缓存每种计费模式的数据，切换tab时不丢失
const billingDataCache = reactive<Record<number, BillingData>>({});

function syncFormData() {
  Object.keys(billingDataCache).forEach((k) => delete billingDataCache[Number(k)]);

  const itemBillingType = props.item?.billingType ?? undefined;
  const rawBillingData = props.item?.billingData
    ? typeof props.item.billingData === "string"
      ? JSON.parse(props.item.billingData)
      : props.item.billingData
    : {};
  const numericKeys: (keyof BillingData)[] = [
    "inputPrice",
    "outputPrice",
    "fixedPrice",
    "inputMinTokens",
    "inputMaxTokens",
    "outputMinTokens",
    "outputMaxTokens",
  ];
  const itemBillingData: BillingData = { ...rawBillingData };
  numericKeys.forEach((k) => {
    if (itemBillingData[k] !== undefined && itemBillingData[k] !== null) {
      (itemBillingData as any)[k] = Number(itemBillingData[k]);
    }
  });
  // 处理阶梯计费 steps 数组
  if (Array.isArray(itemBillingData.steps)) {
    const stepNumKeys: (keyof StepItem)[] = ["inputMinTokens", "inputMaxTokens", "outputMinTokens", "outputMaxTokens", "inputPrice", "outputPrice"];
    itemBillingData.steps = itemBillingData.steps.map((s: any) => {
      const step: StepItem = { ...s };
      stepNumKeys.forEach((k) => {
        if (step[k] !== undefined && step[k] !== null) {
          (step as any)[k] = Number(step[k]);
        }
      });
      return step;
    });
  }

  // 将原始数据缓存到对应的计费类型下
  if (itemBillingType !== undefined && itemBillingType !== null) {
    billingDataCache[itemBillingType] = { ...itemBillingData };
  }

  Object.assign(formData, createDefaultForm(), {
    id: props.item?.id,
    name: props.item?.name ?? "",
    codeName: props.item?.codeName ?? "",
    supplierId: props.item?.supplierId ?? undefined,
    type: props.item?.type || undefined,
    groupId: props.item?.groupId ?? undefined,
    ability: props.item?.ability ? (typeof props.item.ability === "string" ? JSON.parse(props.item.ability) : props.item.ability) : [],
    quality: props.item?.quality ? (typeof props.item.quality === "string" ? JSON.parse(props.item.quality) : props.item.quality) : [],
    token: props.item?.token ?? undefined,
    incrRate: props.item?.incrRate ?? 0,
    returnOfViolations: props.item?.returnOfViolations ?? 1,
    returnOnFailure: props.item?.returnOnFailure ?? 1,
    state: props.item?.state ?? undefined,
    billingType: itemBillingType,
    billingData:
      itemBillingType === 3
        ? { ...itemBillingData, steps: Array.isArray(itemBillingData.steps) && itemBillingData.steps.length > 0 ? itemBillingData.steps : [{}] }
        : { ...itemBillingData },
    cacheRead: props.item?.cacheRead != null ? Number(props.item.cacheRead) : undefined,
    cacheWrite: props.item?.cacheWrite != null ? Number(props.item.cacheWrite) : undefined,
    illustrate: props.item?.illustrate ?? "",
    fuse: props.item?.fuse ?? undefined,
    visible: props.item?.visible ?? 1,
    visibleUsers: (() => {
      const raw = props.item?.visibleUsers;
      if (!raw) return [];
      try { return Array.isArray(raw) ? raw : JSON.parse(raw); } catch { return []; }
    })(),
  });
}

watch(() => [props.visible, props.item, props.mode], syncFormData, { immediate: true });

function getModelLogo(modelName: string): string | null {
  if (!modelName) return null;
  const rule = modelProviderRules.find((r) => r.pattern.test(modelName));
  return rule ? providersLogo[rule.provider] : null;
}

// 供货商和分组下拉数据
interface SimpleOption {
  id: number;
  name: string;
}
interface UserOption {
  id: number;
  username: string;
}

const supplierList = ref<SimpleOption[]>([]);
const groupList = ref<SimpleOption[]>([]);
const userList = ref<UserOption[]>([]);
const supplierLoading = ref(false);
const groupLoading = ref(false);
const userLoading = ref(false);

async function loadSupplier() {
  if (supplierList.value.length) return;
  supplierLoading.value = true;
  try {
    const res = (await axios.get("/model/getSupplier")) as any;
    supplierList.value = res?.data ?? [];
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    supplierLoading.value = false;
  }
}

async function loadGroup() {
  if (groupList.value.length) return;
  groupLoading.value = true;
  try {
    const res = (await axios.get("/model/getGroup")) as any;
    groupList.value = res?.data ?? [];
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    groupLoading.value = false;
  }
}

async function loadUsers() {
  if (userList.value.length) return;
  userLoading.value = true;
  try {
    const res = (await axios.get("/model/getUsers")) as any;
    userList.value = res?.data ?? [];
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    userLoading.value = false;
  }
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      loadSupplier();
      loadGroup();
      loadUsers();
    }
  },
  { immediate: true },
);

// 阶梯计费：新增一行
function addStep() {
  if (!formData.billingData.steps) {
    formData.billingData.steps = [];
  }
  formData.billingData.steps.push({});
}

// 阶梯计费：删除一行
function removeStep(index: number) {
  formData.billingData.steps?.splice(index, 1);
}

// 切换计费类型时，缓存当前数据并恢复目标类型的数据
function switchBillingType(value: number) {
  if (formData.billingType === value) return;
  // 缓存当前计费模式的数据
  if (formData.billingType !== undefined) {
    billingDataCache[formData.billingType] = { ...formData.billingData };
  }
  formData.billingType = value;
  // 恢复目标计费模式的缓存数据，没有则为空
  const restored = billingDataCache[value] || {};
  // 阶梯计费初始化 steps
  if (value === 3) {
    if (!Array.isArray((restored as BillingData).steps)) {
      (restored as BillingData).steps = [];
    }
    // 若 steps 为空，自动初始化一行
    if ((restored as BillingData).steps!.length === 0) {
      (restored as BillingData).steps!.push({});
    }
  }
  formData.billingData = { ...restored };
}

function handleVisibleChange(value: boolean) {
  emit("update:visible", value);
}

function handleClose() {
  emit("update:visible", false);
}

function handleConfirm() {
  const name = formData.name.trim();
  if (!name) {
    MessagePlugin.warning("请输入模型名称");
    return;
  }
  if (props.mode === "edit" && !formData.id) {
    MessagePlugin.warning("缺少模型 ID，无法编辑");
    return;
  }

  const payload: GroupFormPayload = { name };
  if (formData.id !== undefined) payload.id = formData.id;
  if (formData.codeName.trim()) payload.codeName = formData.codeName.trim();
  if (formData.supplierId !== undefined) payload.supplierId = formData.supplierId;
  if (formData.type != null && formData.type !== "") payload.type = formData.type;
  if (formData.incrRate !== undefined) payload.incrRate = formData.incrRate;
  if (formData.groupId !== undefined) payload.groupId = formData.groupId;
  if (formData.ability.length) payload.ability = JSON.stringify(formData.ability);
  if (formData.quality.length) payload.quality = JSON.stringify(formData.quality);
  if (formData.token !== undefined) payload.token = formData.token;
  if (formData.returnOfViolations !== undefined) payload.returnOfViolations = formData.returnOfViolations;
  if (formData.returnOnFailure !== undefined) payload.returnOnFailure = formData.returnOnFailure;
  if (formData.state !== undefined) payload.state = formData.state;
  if (formData.billingType !== undefined) payload.billingType = formData.billingType;
  if (formData.billingType !== undefined && Object.keys(formData.billingData).length) {
    // 规则匹配：将 textarea 输入的 JSON 做一次规范化（压缩成单行、去掉换行与多余空白）
    if (formData.billingType === 4 && typeof formData.billingData.ruleText === "string") {
      const raw = formData.billingData.ruleText.trim();
      if (raw) {
        try {
          // 允许用户输入格式化 JSON；存储前统一转成紧凑 JSON
          formData.billingData.ruleText = JSON.stringify(JSON.parse(raw));
        } catch {
          MessagePlugin.warning("计费规则 JSON 格式不正确");
          return;
        }
      }
    }
    payload.billingData = JSON.stringify(formData.billingData);
  }
  if (formData.cacheRead !== undefined) payload.cacheRead = formData.cacheRead;
  if (formData.cacheWrite !== undefined) payload.cacheWrite = formData.cacheWrite;
  if (formData.illustrate !== undefined && formData.illustrate.trim() !== "") payload.illustrate = formData.illustrate.trim();
  if (formData.fuse !== undefined && formData.fuse !== null) payload.fuse = formData.fuse;
  if (formData.visible !== undefined) payload.visible = formData.visible;
  payload.visibleUsers = JSON.stringify(formData.visibleUsers);

  if (formData.visible !== undefined && formData.visible !== null) payload.visible = formData.visible;
  emit("submit", payload);
}
</script>

<style lang="scss" scoped>
.modelForm {
  .formGrid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;

    .nameContent {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
  }

  .formGridFull {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0;
  }

  .billingSection {
    // background-color: #DDDBDB;
    display: flex;
    flex-direction: column;
    margin-bottom: 10px;
    margin-top: 10px;
  }

  /* 自定义标签切换栏 */
  .billingTabBar {
    display: flex;
    align-items: center;
    gap: 0;
    border-bottom: 1px solid #e7e7e7;
    padding-bottom: 0;
  }

  .billingTabItem {
    position: relative;
    padding: 8px 16px;
    font-size: 14px;
    color: #666;
    cursor: pointer;
    transition: color 0.2s;
    white-space: nowrap;
    user-select: none;

    &:hover {
      color: #333;
    }

    &.active {
      color: #0052d9;
      font-weight: 500;

      &::after {
        content: "";
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: -1px;
        height: 2px;
        background: #0052d9;
        border-radius: 1px;
      }
    }
  }

  /* 计费内容区域 - 在标签下方显示 */
  .billingContent {
    // margin-top: 16px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
    width: 100%;

    &.billingContentFull {
      grid-template-columns: 1fr;
    }
  }

  /* 阶梯计费 */
  .billingStepContent {
    width: 100%;
  }

  .billingStepHeader {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr)) 64px;
    gap: 0 8px;
    padding: 0 0 6px 0;
    border-bottom: 1px solid #e7e7e7;
    margin-bottom: 6px;

    .stepCol {
      font-size: 12px;
      color: #888;
      text-align: center;
    }

    .stepColAction {
      width: 64px;
    }
  }

  .billingStepRow {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr)) 64px;
    gap: 6px 8px;
    align-items: center;
    margin-bottom: 6px;

    .stepInput {
      width: 100%;
    }

    .stepDeleteBtn {
      width: 56px;
      justify-self: center;
    }
  }

  .billingStepAddRow {
    display: flex;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .jsonTextarea {
    width: 100%;
    font-family: "Consolas", "Monaco", "Courier New", monospace;
    font-size: 13px;
    line-height: 1.6;

    :deep(textarea) {
      font-family: inherit;
      font-size: inherit;
      line-height: inherit;
    }
  }

  .modelLogoPreview {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 0 4px;
  }
}

@media (max-width: 768px) {
  .modelForm {
    .formGrid,
    .billingContent {
      grid-template-columns: 1fr;
    }
  }
}
</style>
