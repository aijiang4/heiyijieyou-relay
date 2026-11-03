<template>
  <div class="user-page">
    <t-card title="用户筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" theme="normal" style="width: 100%" :min="1" placeholder="请输入用户 ID"
          label="ID" />
        <t-input v-model="filters.userName" clearable placeholder="请输入账号" label="账号" />
        <t-input v-model="filters.phone" clearable placeholder="请输入手机号" label="手机号" />
        <t-input v-model="filters.email" clearable placeholder="请输入邮箱" label="邮箱" />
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
            <div class="table-title">用户列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增用户</t-button>
        </div>
      </template>

      <t-table row-key="id" :data="users" :columns="columns" :loading="listLoading" :pagination="pagination"
        :hover="true" table-layout="fixed" :row-class-name="({ row }) => (row.state !== 1 ? 'row-disabled' : '')"
        @page-change="onPageChange">
        <template #state="{ row }">
          <t-tag :theme="row.state === 1 ? 'success' : 'warning'" variant="light-outline">
            {{ row.state === 1 ? "启用" : "禁用" }}
          </t-tag>
        </template>
        <template #discount="{ row }">
          {{ row.discount || "-" }}
        </template>
        <template #phone="{ row }">
          {{ row.phone || "-" }}
        </template>
        <template #totalConsumption="{ row }">
          {{ formatPoints(row.totalConsumption) }}
        </template>
        <template #totalPoints="{ row }">
          {{ formatPoints(row.totalPoints) }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openRechargeDialog(row)">充值</t-button>
            <t-button theme="danger" variant="text" @click="openRefundDialog(row)">退款</t-button>
            <t-button theme="primary" variant="text" @click="openEditInfoDialog(row)">基本信息</t-button>
            <t-button theme="primary" variant="text" @click="openEditPointsDialog(row)">金额</t-button>
            <t-button theme="primary" variant="text" @click="openEditDiscountDialog(row)">折扣</t-button>
            <t-button theme="primary" variant="text" @click="openConcurrencyDialog(row)">并发</t-button>
            <t-button :theme="row.state === 1 ? 'warning' : 'success'" variant="text"
              :loading="stateLoadingIds.has(row.id)" @click="handleStateChange(row, row.state !== 1)">
              {{ row.state === 1 ? "禁用" : "启用" }}
            </t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <UserFormDialog v-model:visible="dialogVisible" :mode="dialogMode" :submitting="submitLoading" :user="currentUser"
      @submit-create="handleCreateSubmit" @submit-edit-info="handleEditInfoSubmit" />
    <UserPointsDialog v-model:visible="pointsDialogVisible" :submitting="pointsSubmitting" :user="currentPointsUser"
      @submit="handleEditPointsSubmit" />
    <UserDiscountDialog v-model:visible="discountDialogVisible" :submitting="discountSubmitting"
      :user="currentDiscountUser" @submit="handleEditDiscountSubmit" />
    <UserRechargeDialog v-model:visible="rechargeDialogVisible" :submitting="rechargeSubmitting"
      :user="currentRechargeUser" @submit="handleRechargeSubmit" />
    <UserRefundDialog v-model:visible="refundDialogVisible" :submitting="refundSubmitting"
      :user="currentRefundUser" @submit="handleRefundSubmit" />
    <UserConcurrencyDialog v-model:visible="concurrencyDialogVisible" :submitting="concurrencySubmitting"
      :user="currentConcurrencyUser" @submit="handleEditConcurrencySubmit" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import UserFormDialog from "./components/UserFormDialog.vue";
import UserPointsDialog from "./components/userPointsDialog.vue";
import UserDiscountDialog from "./components/userDiscountDialog.vue";
import UserRechargeDialog from "./components/userRechargeDialog.vue";
import UserRefundDialog from "./components/userRefundDialog.vue";
import UserConcurrencyDialog from "./components/userConcurrencyDialog.vue";
import type {
  ApiResponse,
  TUser,
  UserFormMode,
  UserCreatePayload,
  UserEditInfoPayload,
  UserEditPointsPayload,
  UserEditDiscountPayload,
  UserEditConcurrencyPayload,
  UserEditStatePayload,
  UserListData,
  UserListParams,
  UserRechargePayload,
  UserRefundPayload,
} from "./types";

type UserFilters = {
  email: string;
  id: number | undefined;
  phone: string;
  state: number | undefined;
  userName: string;
};

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

const users = ref<TUser[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<UserFilters>({
  email: "",
  id: undefined,
  userName: "",
  phone: "",
  state: undefined,
});

const appliedFilters = reactive<UserFilters>({
  email: "",
  id: undefined,
  userName: "",
  phone: "",
  state: undefined,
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
  { colKey: "userName", title: "账号", minWidth: 160, ellipsis: true },
  { colKey: "phone", title: "手机号", minWidth: 160, ellipsis: true },
  { colKey: "email", title: "邮箱", minWidth: 160, ellipsis: true },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "discount", title: "折扣", width: 100, align: "center" },
  { colKey: "totalConsumption", title: "总消耗金额", width: 120, align: "right" },
  { colKey: "totalPoints", title: "总金额", width: 120, align: "right" },
  { colKey: "action", title: "操作", width: 430, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<UserFormMode>("create");
const currentUser = ref<TUser | null>(null);
const pointsDialogVisible = ref(false);
const pointsSubmitting = ref(false);
const currentPointsUser = ref<TUser | null>(null);
const discountDialogVisible = ref(false);
const discountSubmitting = ref(false);
const currentDiscountUser = ref<TUser | null>(null);
const stateLoadingIds = ref(new Set<number>());
const rechargeDialogVisible = ref(false);
const rechargeSubmitting = ref(false);
const currentRechargeUser = ref<TUser | null>(null);
const refundDialogVisible = ref(false);
const refundSubmitting = ref(false);
const currentRefundUser = ref<TUser | null>(null);
const concurrencyDialogVisible = ref(false);
const concurrencySubmitting = ref(false);
const currentConcurrencyUser = ref<TUser | null>(null);

function getUsers(payload: UserListParams) {
  return request.post("/user/getUsers", payload) as Promise<ApiResponse<UserListData>>;
}

function addUser(payload: UserCreatePayload) {
  return request.post("/user/addUser", payload) as Promise<ApiResponse<null>>;
}

function editUserInfo(payload: UserEditInfoPayload) {
  return request.post("/user/editUserInfo", payload) as Promise<ApiResponse<string>>;
}

function editUserPoints(payload: UserEditPointsPayload) {
  return request.post("/user/editUserPoints", payload) as Promise<ApiResponse<string>>;
}

function editUserDiscount(payload: UserEditDiscountPayload) {
  return request.post("/user/editUserDiscount", payload) as Promise<ApiResponse<string>>;
}

function editUserState(payload: UserEditStatePayload) {
  return request.post("/user/editUserState", payload) as Promise<ApiResponse<string>>;
}

function editUserConcurrency(payload: UserEditConcurrencyPayload) {
  return request.post("/user/editConcurrency", payload) as Promise<ApiResponse<string>>;
}

function deleteUser(payload: { id: number }) {
  return request.post("/user/deleteUser", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): UserListParams {
  const payload: UserListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 5),
  };

  if (appliedFilters.id !== undefined) {
    payload.id = appliedFilters.id;
  }
  if (appliedFilters.userName.trim()) {
    payload.userName = appliedFilters.userName.trim();
  }
  if (appliedFilters.phone.trim()) {
    payload.phone = appliedFilters.phone.trim();
  }
  if (appliedFilters.email.trim()) {
    payload.email = appliedFilters.email.trim();
  }
  if (appliedFilters.state !== undefined) {
    payload.state = appliedFilters.state;
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.email = filters.email;
  appliedFilters.id = filters.id;
  appliedFilters.userName = filters.userName;
  appliedFilters.phone = filters.phone;
  appliedFilters.state = filters.state;
}

async function fetchUserList() {
  listLoading.value = true;
  try {
    const response = await getUsers(createListPayload());
    users.value = response.data?.data ?? [];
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
  fetchUserList();
}

function handleReset() {
  filters.email = "";
  filters.id = undefined;
  filters.userName = "";
  filters.phone = "";
  filters.state = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchUserList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentUser.value = null;
  dialogVisible.value = true;
}

function openEditInfoDialog(row: TUser) {
  dialogMode.value = "edit";
  currentUser.value = { ...row };
  dialogVisible.value = true;
}

function openEditPointsDialog(row: TUser) {
  currentPointsUser.value = { ...row };
  pointsDialogVisible.value = true;
}

function openEditDiscountDialog(row: TUser) {
  currentDiscountUser.value = { ...row };
  discountDialogVisible.value = true;
}

function openRechargeDialog(row: TUser) {
  currentRechargeUser.value = { ...row };
  rechargeDialogVisible.value = true;
}

function openRefundDialog(row: TUser) {
  currentRefundUser.value = { ...row };
  refundDialogVisible.value = true;
}

function openConcurrencyDialog(row: TUser) {
  currentConcurrencyUser.value = { ...row };
  concurrencyDialogVisible.value = true;
}

async function handleRefundSubmit(payload: UserRefundPayload) {
  refundSubmitting.value = true;
  try {
    await request.post("/recharge/refund", {
      userId: payload.id,
      amount: payload.amount,
      remark: payload.remark,
    });
    MessagePlugin.success("退款成功");
    fetchUserList();
    refundDialogVisible.value = false;
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    refundSubmitting.value = false;
  }
}

async function handleRechargeSubmit(payload: UserRechargePayload) {
  rechargeSubmitting.value = true;
  try {
    await request.post("/recharge/adminCharge", {
      userId: payload.id,
      // points: payload.points,
      amount: payload.amount,
      remark: payload.remark,
    });
    MessagePlugin.success("充值成功");
    fetchUserList();
    rechargeDialogVisible.value = false;
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    rechargeSubmitting.value = false;
  }
}

async function handleCreateSubmit(payload: UserCreatePayload) {
  submitLoading.value = true;
  try {
    const response = await addUser(payload);
    MessagePlugin.success(resolveActionMessage(response, "新增成功"));
    pagination.current = 1;
    dialogVisible.value = false;
    await fetchUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

async function handleEditInfoSubmit(payload: UserEditInfoPayload) {
  submitLoading.value = true;
  try {
    const response = await editUserInfo(payload);
    MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    dialogVisible.value = false;
    await fetchUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

async function handleEditPointsSubmit(payload: UserEditPointsPayload) {
  pointsSubmitting.value = true;
  try {
    const response = await editUserPoints(payload);
    MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    pointsDialogVisible.value = false;
    await fetchUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    pointsSubmitting.value = false;
  }
}

async function handleEditConcurrencySubmit(payload: UserEditConcurrencyPayload) {
  concurrencySubmitting.value = true;
  try {
    const response = await editUserConcurrency(payload);
    MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    concurrencyDialogVisible.value = false;
    await fetchUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    concurrencySubmitting.value = false;
  }
}

async function handleEditDiscountSubmit(payload: UserEditDiscountPayload) {
  discountSubmitting.value = true;
  try {
    const response = await editUserDiscount(payload);
    MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    discountDialogVisible.value = false;
    await fetchUserList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    discountSubmitting.value = false;
  }
}

async function handleStateChange(row: TUser, val: boolean) {
  if (!row.id) return;
  stateLoadingIds.value = new Set(stateLoadingIds.value).add(row.id);
  try {
    const newState = val ? 1 : 0;
    await editUserState({ id: row.id, state: newState });
    row.state = newState;
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    const next = new Set(stateLoadingIds.value);
    next.delete(row.id);
    stateLoadingIds.value = next;
  }
}

function handleDelete(row: TUser) {
  if (!row.id) {
    MessagePlugin.warning("缺少用户 ID，无法删除");
    return;
  }

  const userId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除用户 ${row.userName || "-"} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async function () {
      const currentPage = Number(pagination.current || 1);
      if (users.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deleteUser({ id: userId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchUserList();
      dialog.hide();
    },
    onClose: function () {
      dialog.hide();
    },
  });
}

function formatPoints(value?: number | string | null) {
  if (value === undefined || value === null || value === "") return "0";

  const num = typeof value === "number" ? value : Number(value);

  if (isNaN(num)) return "0";

  // 保留5位小数，并去掉末尾的零
  return parseFloat(num.toFixed(5)).toString();
}

onMounted(function () {
  syncAppliedFilters();
  fetchUserList();
});
</script>

<style lang="scss" scoped>
.user-page {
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
    grid-template-columns: repeat(5, minmax(0, 1fr));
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
  .user-page {
    .filter-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .user-page {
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
