<template>
  <div class="key-page">
    <t-card title="Key 筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" theme="normal" :min="1" style="width: 100%" placeholder="请输入 Key ID" label="ID" />
        <t-input v-model="filters.key" clearable placeholder="请输入 Key" label="Key" />
        <t-input v-model="filters.name" clearable placeholder="请输入名称" label="名称" />
        <t-input-number style="width: 100%" v-model="filters.userId" theme="normal" :min="0" placeholder="请输入用户 ID" label="用户 ID" />
        <t-input-number style="width: 100%" v-model="filters.groupId" theme="normal" :min="0" placeholder="请输入分组 ID" label="分组 ID" />
        <t-select v-model="filters.quotaType" clearable placeholder="请选择额度类型" label="额度类型">
          <t-option v-for="item in quotaTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
        <t-select v-model="filters.expirationType" clearable placeholder="请选择到期类型" label="到期类型">
          <t-option v-for="item in expirationTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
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
            <div class="table-title">Key 列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增 Key</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="keys"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange">
        <template #quotaType="{ row }">
          <t-tag :theme="row.quotaType === 0 ? 'primary' : 'warning'" variant="light-outline">
            {{ getQuotaTypeText(row.quotaType) }}
          </t-tag>
        </template>
        <template #expirationType="{ row }">
          <t-tag :theme="row.expirationType === 0 ? 'success' : 'warning'" variant="light-outline">
            {{ getExpirationTypeText(row.expirationType) }}
          </t-tag>
        </template>
        <template #state="{ row }">
          <t-tag :theme="row.state === 1 ? 'success' : 'warning'" variant="light-outline">
            {{ getStateText(row.state) }}
          </t-tag>
        </template>
        <template #balance="{ row }">
          <span>{{ row.quotaType === 0 ? '无限' : formatAmount(row.balance) }}</span>
        </template>
        <template #creationTime="{ row }">
          {{ formatTimestamp(row.creationTime) }}
        </template>
        <template #expirationTime="{ row }">
          {{ formatExpirationTime(row.expirationType, row.expirationTime) }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <KeyFormDialog v-model:visible="dialogVisible" :item="currentKey" :mode="dialogMode" :submitting="submitLoading" @submit="handleSubmit" />
  </div>
</template>

<script setup lang="ts">
import dayjs from "dayjs";
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import KeyFormDialog from "./components/KeyFormDialog.vue";
import type { ApiResponse, KeyFormMode, KeyFormPayload, KeyListData, KeyListParams, TKey } from "./types";

type KeyFilters = {
  expirationType: number | undefined;
  groupId: number | undefined;
  id: number | undefined;
  key: string;
  name: string;
  quotaType: number | undefined;
  state: number | undefined;
  userId: number | undefined;
};

const quotaTypeOptions = [
  { label: "无限额度", value: 0 },
  { label: "限制额度", value: 1 },
];

const expirationTypeOptions = [
  { label: "永久", value: 0 },
  { label: "自定义", value: 1 },
];

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

const keys = ref<TKey[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<KeyFilters>({
  expirationType: undefined,
  groupId: undefined,
  id: undefined,
  key: "",
  name: "",
  quotaType: undefined,
  state: undefined,
  userId: undefined,
});

const appliedFilters = reactive<KeyFilters>({
  expirationType: undefined,
  groupId: undefined,
  id: undefined,
  key: "",
  name: "",
  quotaType: undefined,
  state: undefined,
  userId: undefined,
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
  { colKey: "key", title: "Key", minWidth: 360, ellipsis: true },
  { colKey: "name", title: "名称", minWidth: 160, ellipsis: true },
  { colKey: "userId", title: "用户 ID", width: 110, align: "center" },
  { colKey: "userName", title: "用户账号", minWidth: 160, ellipsis: true },
  { colKey: "groupId", title: "分组 ID", width: 110, align: "center" },
  { colKey: "groupName", title: "分组名称", minWidth: 160, ellipsis: true },
  { colKey: "quotaType", title: "额度类型", width: 120, align: "center" },
  { colKey: "balance", title: "余额", width: 130, align: "right" },
  { colKey: "expirationType", title: "到期类型", width: 120, align: "center" },
  { colKey: "expirationTime", title: "到期时间", minWidth: 180, ellipsis: true },
  { colKey: "creationTime", title: "创建时间", minWidth: 180, ellipsis: true },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<KeyFormMode>("create");
const currentKey = ref<TKey | null>(null);

function getKeys(payload: KeyListParams) {
  return request.post("/key/getKeys", payload) as Promise<ApiResponse<KeyListData>>;
}

function addKey(payload: KeyFormPayload) {
  return request.post("/key/addKey", payload) as Promise<ApiResponse<null>>;
}

function editKey(payload: KeyFormPayload & { id: number }) {
  return request.post("/key/editKey", payload) as Promise<ApiResponse<string>>;
}

function deleteKey(payload: { id: number }) {
  return request.post("/key/deleteKey", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): KeyListParams {
  const payload: KeyListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 5),
  };

  if (appliedFilters.id !== undefined) {
    payload.id = appliedFilters.id;
  }
  if (appliedFilters.key.trim()) {
    payload.key = appliedFilters.key.trim();
  }
  if (appliedFilters.name.trim()) {
    payload.name = appliedFilters.name.trim();
  }
  if (appliedFilters.userId !== undefined) {
    payload.userId = appliedFilters.userId;
  }
  if (appliedFilters.groupId !== undefined) {
    payload.groupId = appliedFilters.groupId;
  }
  if (appliedFilters.quotaType !== undefined) {
    payload.quotaType = appliedFilters.quotaType;
  }
  if (appliedFilters.expirationType !== undefined) {
    payload.expirationType = appliedFilters.expirationType;
  }
  if (appliedFilters.state !== undefined) {
    payload.state = appliedFilters.state;
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.id = filters.id;
  appliedFilters.key = filters.key;
  appliedFilters.name = filters.name;
  appliedFilters.userId = filters.userId;
  appliedFilters.groupId = filters.groupId;
  appliedFilters.quotaType = filters.quotaType;
  appliedFilters.expirationType = filters.expirationType;
  appliedFilters.state = filters.state;
}

async function fetchKeyList() {
  listLoading.value = true;
  try {
    const response = await getKeys(createListPayload());
    keys.value = response.data?.data ?? [];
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
  fetchKeyList();
}

function handleReset() {
  filters.id = undefined;
  filters.key = "";
  filters.name = "";
  filters.userId = undefined;
  filters.groupId = undefined;
  filters.quotaType = undefined;
  filters.expirationType = undefined;
  filters.state = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchKeyList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentKey.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TKey) {
  dialogMode.value = "edit";
  currentKey.value = { ...row };
  dialogVisible.value = true;
}

async function handleSubmit(payload: KeyFormPayload) {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const normalizedKey = (payload.key ?? "").trim();
      const response = await addKey({
        ...payload,
        // 不输入 key 时不传/传 undefined，让后端自动生成；输入时使用输入值
        key: normalizedKey ? normalizedKey : undefined,
      });
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少 Key ID，无法编辑");
        return;
      }
      const normalizedKey = (payload.key ?? "").trim();
      const response = await editKey({
        ...payload,
        id: payload.id,
        // 同上：空则让后端处理，不为空则使用输入值
        key: normalizedKey ? normalizedKey : undefined,
      });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchKeyList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: TKey) {
  if (!row.id) {
    MessagePlugin.warning("缺少 Key ID，无法删除");
    return;
  }

  const keyId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除 Key ${row.name || row.key || "-"} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      const currentPage = Number(pagination.current || 1);
      if (keys.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deleteKey({ id: keyId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchKeyList();
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
}

function getQuotaTypeText(quotaType?: number | null) {
  return quotaTypeOptions.find((item) => item.value === quotaType)?.label || "-";
}

function getExpirationTypeText(expirationType?: number | null) {
  return expirationTypeOptions.find((item) => item.value === expirationType)?.label || "-";
}

function getStateText(state?: number | null) {
  return state === 1 ? "启用" : "禁用";
}

function formatAmount(value?: number | null) {
  if (typeof value !== "number") return "0";
  return value.toLocaleString("zh-CN");
}

function normalizeTimestamp(value?: number | null) {
  if (typeof value !== "number" || value <= 0) return null;
  return String(value).length === 10 ? value * 1000 : value;
}

function formatTimestamp(value?: number | null) {
  const timestamp = normalizeTimestamp(value);
  if (!timestamp) return "-";
  return dayjs(timestamp).format("YYYY-MM-DD HH:mm:ss");
}

function formatExpirationTime(expirationType?: number | null, expirationTime?: number | null) {
  if (expirationType === 0) {
    return "永久";
  }
  return formatTimestamp(expirationTime);
}

onMounted(() => {
  syncAppliedFilters();
  fetchKeyList();
});
</script>

<style lang="scss" scoped>
.key-page {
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

  .quota-progress {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .quota-progress-text {
    font-size: 12px;
    line-height: 1.4;
    color: var(--td-text-color-placeholder);
    white-space: nowrap;
  }
}

@media (max-width: 1200px) {
  .key-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .key-page {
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
