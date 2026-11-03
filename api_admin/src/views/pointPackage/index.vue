<template>
  <div class="point-package-page">
    <t-card title="充值包筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入充值包 ID" label="ID" />
        <t-input v-model="filters.describe" clearable placeholder="请输入描述" label="描述" />
        <t-input-number v-model="filters.money" style="width: 100%" theme="normal" :min="0" placeholder="请输入价格" label="价格" />
        <t-input-number v-model="filters.integral" style="width: 100%" theme="normal" :min="0" placeholder="请输入金额" label="金额" />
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
            <div class="table-title">充值包列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增充值包</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="pointPackages"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange">
        <template #money="{ row }">¥ {{ formatNumber(row.money) }}</template>
        <template #integral="{ row }">
          {{ formatNumber(row.integral) }}
        </template>
        <template #giveAway="{ row }">
          {{ formatPercent(row.giveAway) }}
        </template>
        <template #totalIntegral="{ row }">
          {{ formatNumber(calculateTotalIntegral(row.integral, row.giveAway)) }}
        </template>
        <template #describe="{ row }">
          {{ row.describe || "-" }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <PointPackageFormDialog
      v-model:visible="dialogVisible"
      :item="currentPointPackage"
      :mode="dialogMode"
      :submitting="submitLoading"
      @submit="handleSubmit" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import PointPackageFormDialog from "./components/pointPackageFormDialog.vue";
import type {
  ApiResponse,
  PointPackageFormMode,
  PointPackageFormPayload,
  PointPackageListData,
  PointPackageListParams,
  TPointsPackage,
} from "./types";

type PointPackageFilters = {
  describe: string;
  id: number | undefined;
  integral: number | undefined;
  money: number | undefined;
};

const pointPackages = ref<TPointsPackage[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<PointPackageFilters>({
  describe: "",
  id: undefined,
  integral: undefined,
  money: undefined,
});

const appliedFilters = reactive<PointPackageFilters>({
  describe: "",
  id: undefined,
  integral: undefined,
  money: undefined,
});

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: 5,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [5, 10, 20],
});

const columns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 90, align: "center" },
  { colKey: "money", title: "价格", width: 120, align: "right" },
  { colKey: "integral", title: "金额", width: 150, align: "right" },
  { colKey: "giveAway", title: "赠送比例", width: 150, align: "right" },
  { colKey: "totalIntegral", title: "到账金额", width: 150, align: "right" },
  { colKey: "describe", title: "描述", minWidth: 220, ellipsis: true },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<PointPackageFormMode>("create");
const currentPointPackage = ref<TPointsPackage | null>(null);

function getPointPackages(payload: PointPackageListParams) {
  return request.post("/pointsPackage/getPointsPackages", payload) as Promise<ApiResponse<PointPackageListData>>;
}

function addPointPackage(payload: PointPackageFormPayload) {
  return request.post("/pointsPackage/addPointsPackage", payload) as Promise<ApiResponse<null>>;
}

function editPointPackage(payload: PointPackageFormPayload & { id: number }) {
  return request.post("/pointsPackage/editPointsPackage", payload) as Promise<ApiResponse<string>>;
}

function deletePointPackage(payload: { id: number }) {
  return request.post("/pointsPackage/deletePointsPackage", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): PointPackageListParams {
  const payload: PointPackageListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 5),
  };

  if (appliedFilters.id !== undefined) {
    payload.id = appliedFilters.id;
  }
  if (appliedFilters.describe.trim()) {
    payload.describe = appliedFilters.describe.trim();
  }
  if (appliedFilters.money !== undefined) {
    payload.money = appliedFilters.money;
  }
  if (appliedFilters.integral !== undefined) {
    payload.integral = appliedFilters.integral;
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.describe = filters.describe;
  appliedFilters.id = filters.id;
  appliedFilters.integral = filters.integral;
  appliedFilters.money = filters.money;
}

async function fetchPointPackageList() {
  listLoading.value = true;
  try {
    const response = await getPointPackages(createListPayload());
    pointPackages.value = response.data?.data ?? [];
    pagination.total = Number(response.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    listLoading.value = false;
  }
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

function handleSearch() {
  syncAppliedFilters();
  pagination.current = 1;
  fetchPointPackageList();
}

function handleReset() {
  filters.describe = "";
  filters.id = undefined;
  filters.integral = undefined;
  filters.money = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchPointPackageList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentPointPackage.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TPointsPackage) {
  dialogMode.value = "edit";
  currentPointPackage.value = { ...row };
  dialogVisible.value = true;
}

async function handleSubmit(payload: PointPackageFormPayload) {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const response = await addPointPackage(payload);
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少充值包 ID，无法编辑");
        return;
      }
      const response = await editPointPackage({ ...payload, id: payload.id });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchPointPackageList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: TPointsPackage) {
  if (!row.id) {
    MessagePlugin.warning("缺少充值包 ID，无法删除");
    return;
  }

  const pointPackageId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除充值包 #${row.id} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async function () {
      const currentPage = Number(pagination.current || 1);
      if (pointPackages.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deletePointPackage({ id: pointPackageId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchPointPackageList();
      dialog.hide();
    },
    onClose: function () {
      dialog.hide();
    },
  });
}

function formatNumber(value?: number | null) {
  if (typeof Number(value) !== "number") return "0";
  return value.toLocaleString("zh-CN");
}

function formatPercent(value?: number | null) {
  if (typeof value !== "number") return "0%";
  return `${(value * 100).toLocaleString("zh-CN")}%`;
}

function calculateTotalIntegral(integral?: number | null, giveAway?: number | null) {
  const normalizedIntegral = Number(integral || 0);
  const normalizedGiveAway = Number(giveAway || 0);
  return normalizedIntegral * (1 + normalizedGiveAway);
}

onMounted(function () {
  syncAppliedFilters();
  fetchPointPackageList();
});
</script>

<style lang="scss" scoped>
.point-package-page {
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
  .point-package-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .point-package-page {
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
