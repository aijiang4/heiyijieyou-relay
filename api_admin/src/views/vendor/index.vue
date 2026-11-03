<template>
  <div class="vendor-page">
    <t-card title="供应商筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入供应商 ID"
          label="ID" />
        <t-input v-model="filters.name" clearable placeholder="请输入供应商名称" label="名称" />
        <t-input-number v-model="filters.weight" style="width: 100%" theme="normal" :min="0" placeholder="请输入权重"
          label="权重" />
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
            <div class="table-title">供应商列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增供应商</t-button>
        </div>
      </template>

      <t-table row-key="id" :data="suppliers" :columns="columns" :loading="listLoading" :pagination="pagination"
        :hover="true" table-layout="fixed" @page-change="onPageChange">
        <template #action="{ row }">
          <t-space>
              <t-button :theme="row.state == 1 ? 'danger':'primary'" variant="text" @click="changeState(row)">{{row.state == 1 ? '禁用' : '启用'}}</t-button>
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </t-space>
           
        </template>
      </t-table>
    </t-card>

    <VendorFormDialog v-model:visible="dialogVisible" :item="currentSupplier" :mode="dialogMode"
      :submitting="submitLoading" @submit="handleSubmit" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import VendorFormDialog from "./components/vendorFormDialog.vue";
import type { ApiResponse, FuseValue, SupplierFormMode, SupplierFormPayload, SupplierListData, SupplierListParams, TSupplier } from "./types";

type SupplierFilters = {
  id: number | undefined;
  name: string;
  code: string;
  weight: number | undefined;
};

const suppliers = ref<TSupplier[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const filters = reactive<SupplierFilters>({
  id: undefined,
  name: "",
  code: "",
  weight: undefined,
});

const appliedFilters = reactive<SupplierFilters>({
  id: undefined,
  name: "",
  code: "",
  weight: undefined,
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
  { colKey: "id", title: "ID",  align: "center" },
  { colKey: "name", title: "名称",  ellipsis: true },
  { colKey: "code", title: "代码", ellipsis: true },
  { colKey: "weight", title: "权重", align: "right" },
  { colKey: "action", title: "操作",  align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<SupplierFormMode>("create");
const currentSupplier = ref<TSupplier | null>(null);

function getSupplier(params: SupplierListParams) {
  return request.post("/supplier/getSupplier", params) as Promise<ApiResponse<SupplierListData>>;
}

function addSupplier(payload: Omit<SupplierFormPayload, "id">) {
  return request.post("/supplier/addSupplier", payload) as Promise<ApiResponse<null>>;
}

function editSupplier(payload: SupplierFormPayload & { id: number }) {
  return request.post("/supplier/editSupplier", payload) as Promise<ApiResponse<string>>;
}

function deleteSupplier(payload: { id: number }) {
  return request.post("/supplier/deleteSupplier", payload) as Promise<ApiResponse<string>>;
}

function createListPayload(): SupplierListParams {
  const payload: SupplierListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };

  if (appliedFilters.id !== undefined) payload.id = appliedFilters.id;
  if (appliedFilters.name.trim()) payload.name = appliedFilters.name.trim();
  if (appliedFilters.code.trim()) payload.code = appliedFilters.code.trim();
  if (appliedFilters.weight !== undefined) payload.weight = appliedFilters.weight;

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.id = filters.id;
  appliedFilters.name = filters.name;
  appliedFilters.code = filters.code;
  appliedFilters.weight = filters.weight;
}

async function fetchSupplierList() {
  listLoading.value = true;
  try {
    const response = await getSupplier(createListPayload());
    suppliers.value = response.data?.data ?? [];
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
  fetchSupplierList();
}

function handleReset() {
  filters.id = undefined;
  filters.name = "";
  filters.code = "";
  filters.weight = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchSupplierList();
};

function openCreateDialog() {
  dialogMode.value = "create";
  currentSupplier.value = null;
  dialogVisible.value = true;
}

function openEditDialog(row: TSupplier) {
  dialogMode.value = "edit";
  currentSupplier.value = { ...row };
  dialogVisible.value = true;
}
function changeState(row: TSupplier){
  request.post("/supplier/changeSupplierState", { id: row.id ,state: row.state == 1 ? 0 : 1}).then((res)=>{
    MessagePlugin.success(row.state == 1 ? "禁用成功":"启用成功");
    row.state = row.state == 1 ? 0 : 1
  }).catch((err:any)=>{
    MessagePlugin.error(err?.message ?? "操作失败");
  })
}
async function handleSubmit(payload: SupplierFormPayload) {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const { id: _id, ...createPayload } = payload;
      const response = await addSupplier(createPayload);
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少供应商 ID，无法编辑");
        return;
      }
      const response = await editSupplier({ ...payload, id: payload.id });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchSupplierList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: TSupplier) {
  if (!row.id) {
    MessagePlugin.warning("缺少供应商 ID，无法删除");
    return;
  }

  const supplierId = row.id;

  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除供应商 ${row.name || "-"} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      const currentPage = Number(pagination.current || 1);
      if (suppliers.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      const response = await deleteSupplier({ id: supplierId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchSupplierList();
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
}

onMounted(() => {
  syncAppliedFilters();
  fetchSupplierList();
});
</script>

<style lang="scss" scoped>
.vendor-page {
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
  .vendor-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .vendor-page {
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
