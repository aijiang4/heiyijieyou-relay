<template>
  <div class="admin-user-page">
    <t-card title="账号筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input v-model="filters.username" clearable placeholder="请输入用户名" label="用户名" />
        <t-input v-model="filters.phone" clearable placeholder="请输入手机号" label="手机号" />
        <t-select v-model="filters.state" clearable placeholder="请选择状态" label="状态">
          <t-option v-for="item in stateOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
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
            <div class="table-title">账号列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增账号</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="adminUsers"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        :row-class-name="({ row }) => (row.state !== 1 ? 'row-disabled' : '')"
        @page-change="onPageChange">
        <template #state="{ row }">
          <t-tag :theme="row.state === 1 ? 'success' : 'warning'" variant="light-outline">
            {{ row.state === 1 ? "启用" : "禁用" }}
          </t-tag>
        </template>
        <template #phone="{ row }">
          {{ row.phone || "-" }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button
              :theme="row.state === 1 ? 'warning' : 'success'"
              variant="text"
              :loading="stateLoadingIds.has(row.id)"
              @click="handleStateChange(row, row.state !== 1)">
              {{ row.state === 1 ? "禁用" : "启用" }}
            </t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <AdminUserFormDialog
      v-model:visible="dialogVisible"
      :mode="dialogMode"
      :submitting="submitLoading"
      :admin-user="currentAdminUser"
      @submit-create="handleCreateSubmit"
      @submit-update="handleUpdateSubmit" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import AdminUserFormDialog from "./components/adminUserFormDialog.vue";
import type {
  ApiResponse,
  TAdminUser,
  AdminUserFormMode,
  AdminUserCreatePayload,
  AdminUserUpdatePayload,
  AdminUserDisabledPayload,
  AdminUserListData,
  AdminUserListParams,
} from "./types";

type AdminUserFilters = {
  username: string;
  phone: string;
  state: number | undefined;
};

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

const adminUsers = ref<TAdminUser[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<AdminUserFilters>({
  username: "",
  phone: "",
  state: undefined,
});

const appliedFilters = reactive<AdminUserFilters>({
  username: "",
  phone: "",
  state: undefined,
});

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: 10,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [5, 10, 20],
});

const columns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 90, align: "center" },
  { colKey: "username", title: "用户名", minWidth: 160, ellipsis: true },
  { colKey: "phone", title: "手机号", minWidth: 180, ellipsis: true },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "action", title: "操作", width: 220, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<AdminUserFormMode>("create");
const currentAdminUser = ref<TAdminUser | null>(null);
const stateLoadingIds = ref(new Set<number>());

function getAdminUsers(payload: AdminUserListParams) {
  return request.post("/adminUser/getAdminUser", payload) as Promise<ApiResponse<AdminUserListData>>;
}

function addAdminUser(payload: AdminUserCreatePayload) {
  return request.post("/adminUser/addAdminUser", payload) as Promise<ApiResponse<null | string>>;
}

function updateAdminUser(payload: AdminUserUpdatePayload) {
  return request.post("/adminUser/updateAdminUser", payload) as Promise<ApiResponse<null | string>>;
}

function disabledAdminUser(payload: AdminUserDisabledPayload) {
  return request.post("/adminUser/disabledAdminUser", payload) as Promise<ApiResponse<null | string>>;
}

function delAdminUser(payload: { id: number }) {
  return request.post("/adminUser/delAdminUser", payload) as Promise<ApiResponse<null | string>>;
}

function createListPayload(): AdminUserListParams {
  const payload: AdminUserListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };

  if (appliedFilters.username.trim()) {
    payload.username = appliedFilters.username.trim();
  }
  if (appliedFilters.phone.trim()) {
    payload.phone = appliedFilters.phone.trim();
  }
  if (appliedFilters.state !== undefined) {
    payload.state = appliedFilters.state;
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.username = filters.username;
  appliedFilters.phone = filters.phone;
  appliedFilters.state = filters.state;
}

async function fetchAdminUserList() {
  listLoading.value = true;
  try {
    const response = await getAdminUsers(createListPayload());
    adminUsers.value = response.data?.data ?? [];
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
  fetchAdminUserList();
}

function handleReset() {
  filters.username = "";
  filters.phone = "";
  filters.state = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchAdminUserList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentAdminUser.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TAdminUser) {
  dialogMode.value = "edit";
  currentAdminUser.value = { ...row };
  dialogVisible.value = true;
}

async function handleCreateSubmit(payload: AdminUserCreatePayload) {
  submitLoading.value = true;
  try {
    const response = await addAdminUser(payload);
    MessagePlugin.success(resolveActionMessage(response, "新增成功"));
    pagination.current = 1;
    dialogVisible.value = false;
    await fetchAdminUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

async function handleUpdateSubmit(payload: AdminUserUpdatePayload) {
  submitLoading.value = true;
  try {
    const response = await updateAdminUser(payload);
    MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    dialogVisible.value = false;
    await fetchAdminUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

async function handleStateChange(row: TAdminUser, val: boolean) {
  if (!row.id) return;
  stateLoadingIds.value = new Set(stateLoadingIds.value).add(row.id);
  try {
    const newState = val ? 1 : 0;
    await disabledAdminUser({ id: row.id, state: newState });
    row.state = newState;
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    const next = new Set(stateLoadingIds.value);
    next.delete(row.id);
    stateLoadingIds.value = next;
  }
}

function handleDelete(row: TAdminUser) {
  if (!row.id) {
    MessagePlugin.warning("缺少账号 ID，无法删除");
    return;
  }

  const adminUserId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除账号 ${row.username || "-"} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async function () {
      const currentPage = Number(pagination.current || 1);
      if (adminUsers.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await delAdminUser({ id: adminUserId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchAdminUserList();
      dialog.hide();
    },
    onClose: function () {
      dialog.hide();
    },
  });
}

onMounted(function () {
  syncAppliedFilters();
  fetchAdminUserList();
});
</script>

<style lang="scss" scoped>
.admin-user-page {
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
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

:global(.row-disabled) {
  td {
    color: var(--td-text-color-disabled) !important;
    background-color: var(--td-bg-color-page) !important;
  }
}

@media (max-width: 1200px) {
  .admin-user-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .admin-user-page {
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
