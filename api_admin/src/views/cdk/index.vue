<template>
  <div class="cdk-page">
    <t-card title="兑换码筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入兑换码 ID" label="ID" />
        <t-input v-model="filters.key" clearable placeholder="请输入兑换码" label="兑换码" />
        <t-input-number v-model="filters.amount" style="width: 100%" theme="normal" :min="0" placeholder="请输入金额" label="金额" />
        <t-input-number v-model="filters.number" style="width: 100%" theme="normal" :min="0" placeholder="请输入已使用次数" label="已使用次数" />
        <t-input-number
          v-model="filters.targetNumber"
          style="width: 100%"
          theme="normal"
          :min="0"
          placeholder="请输入总次数"
          label="总次数"
        />
        <t-select v-model="filters.state" clearable placeholder="请选择状态" label="状态">
          <t-option v-for="item in stateOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
        <t-date-range-picker
          v-model="filters.createTimeRange"
          style="width: 100%"
          clearable
          enable-time-picker
          format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择创建时间区间"
          label="创建时间"
        />
        <t-date-range-picker
          v-model="filters.expireTimeRange"
          style="width: 100%"
          clearable
          enable-time-picker
          format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择过期时间区间"
          label="过期时间"
        />
      </div>
      <div class="filter-actions">
        <t-button theme="primary" @click="handleSearch">查询</t-button>
        <t-button variant="outline" @click="handleReset">重置</t-button>
      </div>
    </t-card>

    <t-card :bordered="false" class="table-card">
      <template #title>
        <div class="table-header">
          <div>
            <div class="table-title">兑换码列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增兑换码</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="cdks"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange"
      >
        <template #key="{ row }">
          {{ row.key || "-" }}
        </template>
        <template #amount="{ row }">
          {{ formatNumber(row.amount) }}
        </template>
        <template #number="{ row }">
          {{ formatNumber(row.number) }}
        </template>
        <template #targetNumber="{ row }">
          {{ formatNumber(row.targetNumber) }}
        </template>
        <template #state="{ row }">
          {{ formatState(row.state) }}
        </template>
        <template #createTime="{ row }">
          {{ formatTimestamp(row.createTime) }}
        </template>
        <template #expireTime="{ row }">
          {{ formatTimestamp(row.expireTime) }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <CdkFormDialog
      v-model:visible="dialogVisible"
      :item="currentCdk"
      :mode="dialogMode"
      :submitting="submitLoading"
      @submit="handleSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import dayjs from "dayjs";
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import CdkFormDialog from "./components/cdkFormDialog.vue";
import type { ApiResponse, CdkFormMode, CdkFormPayload, CdkListData, CdkListParams, TCDK } from "./types";

type CdkFilters = {
  amount: number | undefined;
  createTimeRange: string[];
  expireTimeRange: string[];
  id: number | undefined;
  key: string;
  number: number | undefined;
  state: number | undefined;
  targetNumber: number | undefined;
};

const stateOptions = [
  { label: "可用", value: 1 },
  { label: "不可用", value: 0 },
];

const cdks = ref<TCDK[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<CdkFilters>({
  amount: undefined,
  createTimeRange: [],
  expireTimeRange: [],
  id: undefined,
  key: "",
  number: undefined,
  state: undefined,
  targetNumber: undefined,
});

const appliedFilters = reactive<CdkFilters>({
  amount: undefined,
  createTimeRange: [],
  expireTimeRange: [],
  id: undefined,
  key: "",
  number: undefined,
  state: undefined,
  targetNumber: undefined,
});

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: 10,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [10, 20, 50],
});

const columns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 90, align: "center" },
  { colKey: "key", title: "兑换码", minWidth: 220, ellipsis: true },
  { colKey: "amount", title: "可兑换金额", width: 140, align: "right" },
  { colKey: "number", title: "已使用次数", width: 120, align: "center" },
  { colKey: "targetNumber", title: "总次数", width: 120, align: "center" },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "createTime", title: "创建时间", minWidth: 180, ellipsis: true },
  { colKey: "expireTime", title: "过期时间", minWidth: 180, ellipsis: true },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<CdkFormMode>("create");
const currentCdk = ref<TCDK | null>(null);

function getCdks(payload: CdkListParams) {
  return request.post("/cdk/getCdks", payload) as Promise<ApiResponse<CdkListData>>;
}

function addCdk(payload: CdkFormPayload) {
  return request.post("/cdk/addCdk", payload) as Promise<ApiResponse<null>>;
}

function editCdk(payload: CdkFormPayload & { id: number }) {
  return request.post("/cdk/editCdk", payload) as Promise<ApiResponse<string>>;
}

function deleteCdk(payload: { id: number }) {
  return request.post("/cdk/deleteCdk", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): CdkListParams {
  const payload: CdkListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };
  const createTimeRange = normalizeRange(appliedFilters.createTimeRange);
  const expireTimeRange = normalizeRange(appliedFilters.expireTimeRange);

  if (appliedFilters.id !== undefined) {
    payload.id = appliedFilters.id;
  }
  if (appliedFilters.key.trim()) {
    payload.key = appliedFilters.key.trim();
  }
  if (appliedFilters.amount !== undefined) {
    payload.amount = appliedFilters.amount;
  }
  if (appliedFilters.number !== undefined) {
    payload.number = appliedFilters.number;
  }
  if (appliedFilters.state !== undefined) {
    payload.state = appliedFilters.state;
  }
  if (appliedFilters.targetNumber !== undefined) {
    payload.targetNumber = appliedFilters.targetNumber;
  }
  if (createTimeRange) {
    payload.createTimeStart = createTimeRange[0];
    payload.createTimeEnd = createTimeRange[1];
  }
  if (expireTimeRange) {
    payload.expireTimeStart = expireTimeRange[0];
    payload.expireTimeEnd = expireTimeRange[1];
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.amount = filters.amount;
  appliedFilters.createTimeRange = [...filters.createTimeRange];
  appliedFilters.expireTimeRange = [...filters.expireTimeRange];
  appliedFilters.id = filters.id;
  appliedFilters.key = filters.key;
  appliedFilters.number = filters.number;
  appliedFilters.state = filters.state;
  appliedFilters.targetNumber = filters.targetNumber;
}

async function fetchCdkList() {
  listLoading.value = true;
  try {
    const response = await getCdks(createListPayload());
    cdks.value = response.data?.data ?? [];
    pagination.total = Number(response.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    listLoading.value = false;
  }
}

function handleSearch() {
  syncAppliedFilters();
  pagination.current = 1;
  fetchCdkList();
}

function handleReset() {
  filters.amount = undefined;
  filters.createTimeRange = [];
  filters.expireTimeRange = [];
  filters.id = undefined;
  filters.key = "";
  filters.number = undefined;
  filters.state = undefined;
  filters.targetNumber = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchCdkList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentCdk.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TCDK) {
  dialogMode.value = "edit";
  currentCdk.value = { ...row };
  dialogVisible.value = true;
}

function resolveActionMessage(response: ApiResponse<null | string>, fallback: string) {
  if (typeof response.data === "string" && response.data) {
    return response.data;
  }
  if (response.message) {
    return response.message;
  }
  return fallback;
}

async function handleSubmit(payload: CdkFormPayload) {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const response = await addCdk(payload);
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少兑换码 ID，无法编辑");
        return;
      }
      const response = await editCdk({ ...payload, id: payload.id });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchCdkList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: TCDK) {
  if (!row.id) {
    MessagePlugin.warning("缺少兑换码 ID，无法删除");
    return;
  }

  const cdkId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除兑换码 ${row.key || `#${row.id}`} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      const currentPage = Number(pagination.current || 1);
      if (cdks.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deleteCdk({ id: cdkId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchCdkList();
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
}

function formatNumber(value?: number | null) {
  if (typeof value !== "number") return "0";
  return value.toLocaleString("zh-CN");
}

function formatState(value?: number | null) {
  if (value === 1) return "可用";
  if (value === 0) return "不可用";
  return "-";
}

function normalizeTimestamp(value?: number | null) {
  if (typeof value !== "number" || value <= 0) return null;
  return String(value).length === 10 ? value * 1000 : value;
}

function normalizeRange(value: string[]) {
  if (!Array.isArray(value) || value.length !== 2 || !value[0] || !value[1]) {
    return null;
  }

  return [dayjs(value[0]).valueOf(), dayjs(value[1]).valueOf()] as const;
}

function formatTimestamp(value?: number | null) {
  const timestamp = normalizeTimestamp(value);
  if (!timestamp) return "-";
  return dayjs(timestamp).format("YYYY-MM-DD HH:mm:ss");
}

onMounted(function () {
  syncAppliedFilters();
  fetchCdkList();
});
</script>

<style lang="scss" scoped>
.cdk-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;

  .filter-card,
  .table-card {
    border-radius: 12px;
  }

  .filter-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }

  .filter-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 16px;
  }

  .table-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;

    .table-title {
      font-size: 16px;
      font-weight: 600;
      color: var(--td-text-color-primary);
    }

    .table-subtitle {
      margin-top: 4px;
      font-size: 12px;
      color: var(--td-text-color-placeholder);
    }
  }

  .row-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
}

@media (max-width: 1200px) {
  .cdk-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .cdk-page {
    padding: 12px;

    .filter-grid {
      grid-template-columns: 1fr;
    }

    .filter-actions {
      justify-content: flex-start;
      flex-wrap: wrap;
    }
  }
}
</style>
