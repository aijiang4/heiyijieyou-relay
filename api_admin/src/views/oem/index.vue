<template>
  <div class="oem-page">
    <t-card title="OEM 筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入 OEM ID" label="ID" />
        <t-input v-model="filters.name" clearable placeholder="请输入 OEM 名称" label="名称" />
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
            <div class="table-title">OEM 列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增 OEM</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="oems"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange"
      >
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <OemFormDialog
      v-model:visible="dialogVisible"
      :item="currentOem"
      :mode="dialogMode"
      :submitting="submitLoading"
      @submit="handleSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import OemFormDialog from "./components/oemFormDialog.vue";
import type { ApiResponse, OemFormMode, OemFormPayload, OemListData, OemListParams, TOem } from "./types";

type OemFilters = {
  id: number | undefined;
  name: string;
};

const oems = ref<TOem[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<OemFilters>({
  id: undefined,
  name: "",
});

const appliedFilters = reactive<OemFilters>({
  id: undefined,
  name: "",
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
  { colKey: "name", title: "名称", minWidth: 240, ellipsis: true },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<OemFormMode>("create");
const currentOem = ref<TOem | null>(null);

function getOems(payload: OemListParams) {
  return request.post("/oem/getOems", payload) as Promise<ApiResponse<OemListData>>;
}

function addOem(payload: OemFormPayload) {
  return request.post("/oem/addOem", payload) as Promise<ApiResponse<null>>;
}

function editOem(payload: OemFormPayload & { id: number }) {
  return request.post("/oem/editOem", payload) as Promise<ApiResponse<string>>;
}

function deleteOem(payload: { id: number }) {
  return request.post("/oem/deleteOem", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): OemListParams {
  const payload: OemListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 5),
  };

  if (appliedFilters.id !== undefined) {
    payload.id = appliedFilters.id;
  }
  if (appliedFilters.name.trim()) {
    payload.name = appliedFilters.name.trim();
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.id = filters.id;
  appliedFilters.name = filters.name;
}

async function fetchOemList() {
  listLoading.value = true;
  try {
    const response = await getOems(createListPayload());
    oems.value = response.data?.data ?? [];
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
  fetchOemList();
}

function handleReset() {
  filters.id = undefined;
  filters.name = "";
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchOemList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentOem.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TOem) {
  dialogMode.value = "edit";
  currentOem.value = { ...row };
  dialogVisible.value = true;
}

async function handleSubmit(payload: OemFormPayload) {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const response = await addOem(payload);
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少 OEM ID，无法编辑");
        return;
      }
      const response = await editOem({ ...payload, id: payload.id });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchOemList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: TOem) {
  if (!row.id) {
    MessagePlugin.warning("缺少 OEM ID，无法删除");
    return;
  }

  const oemId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除 OEM ${row.name || "-"} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      const currentPage = Number(pagination.current || 1);
      if (oems.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deleteOem({ id: oemId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchOemList();
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
}

onMounted(() => {
  syncAppliedFilters();
  fetchOemList();
});
</script>

<style lang="scss" scoped>
.oem-page {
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

@media (max-width: 768px) {
  .oem-page {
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
