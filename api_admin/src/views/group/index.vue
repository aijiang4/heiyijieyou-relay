<template>
  <div class="group-page">
    <t-card title="分组筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入分组 ID" label="ID" />
        <t-input v-model="filters.name" clearable placeholder="请输入分组名称" label="名称" />
        <t-input-number
          v-model="filters.discount"
          style="width: 100%"
          theme="normal"
          :min="0"
          :max="1"
          :step="0.01"
          placeholder="请输入折扣，范围 0-1"
          label="折扣"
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
            <div class="table-title">分组列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增分组</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="groups"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange"
      >
        <template #discount="{ row }">
          {{ formatDiscount(row.discount) }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <GroupFormDialog
      v-model:visible="dialogVisible"
      :item="currentGroup"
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
import GroupFormDialog from "./components/GroupFormDialog.vue";
import type { ApiResponse, GroupFormMode, GroupFormPayload, GroupListData, GroupListParams, TGroup } from "./types";

type GroupFilters = {
  discount: number | undefined;
  id: number | undefined;
  name: string;
};

const groups = ref<TGroup[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<GroupFilters>({
  discount: undefined,
  id: undefined,
  name: "",
});

const appliedFilters = reactive<GroupFilters>({
  discount: undefined,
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
  { colKey: "name", title: "名称", minWidth: 220, ellipsis: true },
  { colKey: "discount", title: "折扣", width: 140, align: "right" },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<GroupFormMode>("create");
const currentGroup = ref<TGroup | null>(null);

function getGroups(payload: GroupListParams) {
  return request.post("/group/getGroups", payload) as Promise<ApiResponse<GroupListData>>;
}

function addGroup(payload: GroupFormPayload) {
  return request.post("/group/addGroup", payload) as Promise<ApiResponse<null>>;
}

function editGroup(payload: GroupFormPayload & { id: number }) {
  return request.post("/group/editGroup", payload) as Promise<ApiResponse<string>>;
}

function deleteGroup(payload: { id: number }) {
  return request.post("/group/deleteGroup", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): GroupListParams {
  const payload: GroupListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 5),
  };

  if (appliedFilters.id !== undefined) {
    payload.id = appliedFilters.id;
  }
  if (appliedFilters.name.trim()) {
    payload.name = appliedFilters.name.trim();
  }
  if (appliedFilters.discount !== undefined) {
    payload.discount = appliedFilters.discount;
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.id = filters.id;
  appliedFilters.name = filters.name;
  appliedFilters.discount = filters.discount;
}

async function fetchGroupList() {
  listLoading.value = true;
  try {
    const response = await getGroups(createListPayload());
    groups.value = response.data?.data ?? [];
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
  fetchGroupList();
}

function handleReset() {
  filters.id = undefined;
  filters.name = "";
  filters.discount = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchGroupList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentGroup.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TGroup) {
  dialogMode.value = "edit";
  currentGroup.value = { ...row };
  dialogVisible.value = true;
}

async function handleSubmit(payload: GroupFormPayload) {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const response = await addGroup(payload);
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少分组 ID，无法编辑");
        return;
      }
      const response = await editGroup({ ...payload, id: payload.id });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchGroupList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: TGroup) {
  if (!row.id) {
    MessagePlugin.warning("缺少分组 ID，无法删除");
    return;
  }

  const groupId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除分组 ${row.name || "-"} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      const currentPage = Number(pagination.current || 1);
      if (groups.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deleteGroup({ id: groupId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchGroupList();
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
}

function formatDiscount(value?: number | null) {
  if (typeof value !== "number") return "-";
  return `${value}`;
}

onMounted(() => {
  syncAppliedFilters();
  fetchGroupList();
});
</script>

<style lang="scss" scoped>
.group-page {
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
  .group-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .group-page {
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
