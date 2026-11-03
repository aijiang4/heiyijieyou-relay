<template>
  <div class="group-page">
    <t-card title="模型筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入模型ID" label="ID" />
        <t-input v-model="filters.name" clearable placeholder="请输入模型名称" label="名称" />
        <t-input v-model="filters.codeName" clearable placeholder="请输入代号" label="代号" />
        <t-select v-model="filters.type" clearable placeholder="请选择类型" label="类型">
          <t-option value="text" label="语言模型" />
          <t-option value="image" label="图片模型" />
          <t-option value="video" label="视频模型" />
          <t-option value="audio" label="音频模型" />
        </t-select>
        <t-select v-model="filters.state" clearable placeholder="请选择状态" label="状态">
          <t-option :value="1" label="上架" />
          <t-option :value="0" label="已下架" />
          <t-option :value="2" label="维护中" />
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
            <div class="table-title">模型列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增模型</t-button>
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
        @page-change="onPageChange">
        <template #type="{ row }">
          {{ formatType(row.type) }}
        </template>
        <template #supplierId="{ row }">
          {{ supplierMap[row.supplierId] || row.supplierId || "-" }}
        </template>
        <template #groupId="{ row }">
          {{ groupMap[row.groupId] || row.groupId || "-" }}
        </template>
        <template #state="{ row }">
          {{ formatState(row.state) }}
        </template>
        <template #returnOfViolations="{ row }">
          {{ formatBoolean(row.returnOfViolations) }}
        </template>
        <template #returnOnFailure="{ row }">
          {{ formatBoolean(row.returnOnFailure) }}
        </template>
        <template #fuse="{ row }">
          {{ formatFuseState(row.fuse) }}
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>
    <ModelFormDialog v-model:visible="dialogVisible" :item="currentGroup" :mode="dialogMode" :submitting="submitLoading" @submit="handleSubmit" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import axios from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import ModelFormDialog from "./components/modelFormDialog.vue";
import type { ApiResponse, GroupFormMode, GroupFormPayload, GroupListData, GroupListParams, TGroup } from "./types";

type GroupFilters = {
  id: number | undefined;
  name: string;
  codeName: string;
  type: string | null | undefined;
  state: number | null | undefined;
};

const groups = ref<TGroup[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);

const supplierMap = ref<Record<number, string>>({});
const groupMap = ref<Record<number, string>>({});

const filters = reactive<GroupFilters>({
  id: undefined,
  name: "",
  codeName: "",
  type: "",
  state: undefined,
});

const appliedFilters = reactive<GroupFilters>({
  id: undefined,
  name: "",
  codeName: "",
  type: "",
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
  { colKey: "id", title: "ID", width: 80, align: "center" },
  { colKey: "name", title: "模型名称", minWidth: 140, ellipsis: true },
  { colKey: "codeName", title: "代号", width: 130, ellipsis: true },
  { colKey: "supplierId", title: "供应商", width: 100, align: "center" },
  { colKey: "type", title: "类型", width: 90, align: "center" },
  { colKey: "groupId", title: "分组", width: 100, align: "center" },
  { colKey: "returnOfViolations", title: "违规返还", width: 90, align: "center" },
  { colKey: "returnOnFailure", title: "失败返还", width: 90, align: "center" },
  { colKey: "fuse", title: "熔断状态", width: 90, align: "center" },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

const dialogVisible = ref(false);
const dialogMode = ref<GroupFormMode>("create");
const currentGroup = ref<TGroup | null>(null);

const getModels = (payload: GroupListParams) => {
  return axios.get("/model/getModel", { params: payload }) as Promise<ApiResponse<GroupListData>>;
};

const addModel = (payload: GroupFormPayload) => {
  return axios.post("/model/addModel", payload) as Promise<ApiResponse<null>>;
};

const editModel = (payload: GroupFormPayload & { id: number }) => {
  return axios.post("/model/updateModel", payload) as Promise<ApiResponse<string>>;
};

const deleteModel = (payload: { id: number }) => {
  return axios.post("/model/delModel", payload) as Promise<ApiResponse<string>>;
};

async function getSupplier() {
  const res = (await axios.get("/model/getSupplier")) as ApiResponse<any[]>;
  const list = res.data || [];
  list.forEach((item: any) => {
    if (item.id != null) supplierMap.value[item.id] = item.name || "";
  });
}

async function getGroup() {
  const res = (await axios.get("/model/getGroup")) as ApiResponse<any[]>;
  const list = res.data || [];
  list.forEach((item: any) => {
    if (item.id != null) groupMap.value[item.id] = item.name || "";
  });
}

const createListPayload = (): GroupListParams => {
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
  if (appliedFilters.codeName.trim()) {
    payload.codeName = appliedFilters.codeName.trim();
  }
  if (appliedFilters.type != null && appliedFilters.type !== "") {
    payload.type = appliedFilters.type;
  }
  if (appliedFilters.state != null) {
    payload.state = appliedFilters.state;
  }

  return payload;
};

const syncAppliedFilters = () => {
  appliedFilters.id = filters.id;
  appliedFilters.name = filters.name;
  appliedFilters.codeName = filters.codeName;
  appliedFilters.type = filters.type;
  appliedFilters.state = filters.state;
};

const fetchGroupList = async () => {
  listLoading.value = true;
  try {
    const response = await getModels(createListPayload());
    groups.value = response.data?.data ?? [];
    pagination.total = Number(response.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    listLoading.value = false;
  }
};

const resolveActionMessage = (response: ApiResponse<null | string>, fallback: string) => {
  if (typeof response.data === "string" && response.data) {
    return response.data;
  }
  if (response.message) {
    return response.message;
  }
  return fallback;
};

const handleSearch = () => {
  syncAppliedFilters();
  pagination.current = 1;
  fetchGroupList();
};

const handleReset = () => {
  filters.id = undefined;
  filters.name = "";
  filters.codeName = "";
  filters.type = "";
  filters.state = undefined;
  handleSearch();
};

const onPageChange: TableProps["onPageChange"] = (pageInfo) => {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchGroupList();
};

const openCreateDialog = () => {
  dialogMode.value = "create";
  currentGroup.value = null;
  dialogVisible.value = true;
};

const openEditDialog = (row: TGroup) => {
  dialogMode.value = "edit";
  currentGroup.value = { ...row };
  dialogVisible.value = true;
};

const handleSubmit = async (payload: GroupFormPayload) => {
  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const response = await addModel(payload);
      MessagePlugin.success(resolveActionMessage(response, "新增成功"));
      pagination.current = 1;
    } else {
      if (!payload.id) {
        MessagePlugin.warning("缺少模型ID，无法编辑");
        return;
      }
      const response = await editModel({ ...payload, id: payload.id });
      MessagePlugin.success(resolveActionMessage(response, "更新成功"));
    }

    dialogVisible.value = false;
    await fetchGroupList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
};

const handleDelete = (row: TGroup) => {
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
      const response = await deleteModel({ id: groupId });
      MessagePlugin.success(resolveActionMessage(response, "删除成功"));
      await fetchGroupList();
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
};

const formatType = (value?: string | null) => {
  const map: Record<string, string> = { text: "语言", image: "图片", video: "视频", audio: "音频" };
  return value != null && map[value] ? map[value] : "-";
};

const formatState = (value?: number | null) => {
  const map: Record<number, string> = { 0: "已下架", 1: "上架", 2: "维护中" };
  return value != null && map[value] !== undefined ? map[value] : "-";
};

const formatBoolean = (value?: number | null) => {
  if (value === 1) return "是";
  if (value === 0) return "否";
  return "-";
};

function formatFuseState(value: number) {
  if (value === 1) return "正常";
  if (value === 0) return "半熔断";
  if (value === -1) return "熔断";
}

onMounted(() => {
  syncAppliedFilters();
  fetchGroupList();
  getSupplier();
  getGroup();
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
