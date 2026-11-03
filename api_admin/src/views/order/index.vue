<template>
  <div class="groupPage">
    <t-card title="任务筛选" :bordered="false" class="filterCard">
      <div class="filterGrid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入任务ID" label="ID" />
        <t-input v-model="filters.taskICode" clearable placeholder="请输入任务编码" label="任务编码" />
        <t-input v-model="filters.modelName" clearable placeholder="请输入模型名称" label="模型名称" />
        <t-input-number v-model="filters.userId" style="width: 100%" theme="normal" :min="1" placeholder="请输入用户ID" label="用户ID" />
        <t-input-number v-model="filters.keyId" style="width: 100%" theme="normal" :min="1" placeholder="请输入Key ID" label="Key ID" />
        <t-input-number v-model="filters.supplierId" style="width: 100%" theme="normal" :min="1" placeholder="请输入供应商ID" label="供应商ID" />
        <t-select v-model="filters.state" clearable placeholder="请选择状态" label="状态">
          <t-option :value="-1" label="失败" />
          <t-option :value="1" label="进行中" />
          <t-option :value="2" label="已完成" />
        </t-select>
        <t-input v-model="filters.type" clearable placeholder="请输入任务类型" label="任务类型" />
      </div>
      <div class="filterActions">
        <t-button theme="primary" @click="handleSearch">查询</t-button>
        <t-button variant="outline" @click="handleReset">重置</t-button>
      </div>
    </t-card>

    <t-card :bordered="false" class="tableCard">
      <template #title>
        <div class="tableHeader">
          <div>
            <div class="tableTitle">任务列表</div>
            <div class="tableSubtitle">共 {{ pagination.total }} 条数据</div>
          </div>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="orders"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange">
        <template #state="{ row }">
          <t-tag :theme="stateTheme(row.state)" variant="light-outline" size="small">
            {{ formatState(row.state) }}
          </t-tag>
        </template>
        <template #creationTime="{ row }">
          {{ formatTime(row.creationTime) }}
        </template>
        <template #completionTime="{ row }">
          {{ formatTime(row.completionTime) }}
        </template>
        <template #operate="{ row }">
          <t-button size="small" variant="text" @click="handleShowDetail(row)">查看</t-button>
        </template>
      </t-table>
    </t-card>

    <OrderDetailDialog v-model:visible="detailVisible" :task="currentTask" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import axios from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import type { ApiResponse, TaskListData, TaskListParams, TTask } from "./types";
import OrderDetailDialog from "./components/orderDetailDialog.vue";

type TaskFilters = {
  id: number | undefined;
  taskICode: string;
  modelName: string;
  userId: number | undefined;
  keyId: number | undefined;
  supplierId: number | undefined;
  state: number | undefined;
  type: string;
};

const orders = ref<TTask[]>([]);
const listLoading = ref(false);

const filters = reactive<TaskFilters>({
  id: undefined,
  taskICode: "",
  modelName: "",
  userId: undefined,
  keyId: undefined,
  supplierId: undefined,
  state: undefined,
  type: "",
});

const appliedFilters = reactive<TaskFilters>({
  id: undefined,
  taskICode: "",
  modelName: "",
  userId: undefined,
  keyId: undefined,
  supplierId: undefined,
  state: undefined,
  type: "",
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
  { colKey: "id", title: "ID", width: 70, align: "center" },
  { colKey: "taskICode", title: "任务编码", minWidth: 200, ellipsis: true },
  { colKey: "modelName", title: "模型名称", minWidth: 160, ellipsis: true },
  { colKey: "type", title: "任务类型", width: 120, align: "center", ellipsis: true },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "price", title: "金额", width: 80, align: "center" },
  { colKey: "userName", title: "用户", width: 120, align: "center", ellipsis: true },
  { colKey: "keyId", title: "Key ID", width: 90, align: "center" },
  { colKey: "supplierName", title: "供应商", width: 120, align: "center", ellipsis: true },
  { colKey: "creationTime", title: "创建时间", width: 180, align: "center" },
  { colKey: "completionTime", title: "完成时间", width: 180, align: "center" },
  { colKey: "operate", title: "操作", width: 80, align: "center" },
];

const getOrders = (payload: TaskListParams) => {
  return axios.get("/order/getOrder", { params: payload }) as Promise<ApiResponse<TaskListData>>;
};

const createListPayload = (): TaskListParams => {
  const payload: TaskListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };

  if (appliedFilters.id !== undefined) payload.id = appliedFilters.id;
  if (appliedFilters.taskICode.trim()) payload.taskICode = appliedFilters.taskICode.trim();
  if (appliedFilters.modelName.trim()) payload.modelName = appliedFilters.modelName.trim();
  if (appliedFilters.userId !== undefined) payload.userId = appliedFilters.userId;
  if (appliedFilters.keyId !== undefined) payload.keyId = appliedFilters.keyId;
  if (appliedFilters.supplierId !== undefined) payload.supplierId = appliedFilters.supplierId;
  if (appliedFilters.state !== undefined) payload.state = appliedFilters.state;
  if (appliedFilters.type.trim()) payload.type = appliedFilters.type.trim();

  return payload;
};
const detailVisible = ref(false);
const currentTask = ref<TTask | null>(null);

function handleShowDetail(row: TTask) {
  currentTask.value = row;
  detailVisible.value = true;
}
const syncAppliedFilters = () => {
  appliedFilters.id = filters.id;
  appliedFilters.taskICode = filters.taskICode;
  appliedFilters.modelName = filters.modelName;
  appliedFilters.userId = filters.userId;
  appliedFilters.keyId = filters.keyId;
  appliedFilters.supplierId = filters.supplierId;
  appliedFilters.state = filters.state;
  appliedFilters.type = filters.type;
};

const fetchOrderList = async () => {
  listLoading.value = true;
  try {
    const response = await getOrders(createListPayload());
    orders.value = response.data?.data ?? [];
    pagination.total = Number(response.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    listLoading.value = false;
  }
};

const handleSearch = () => {
  syncAppliedFilters();
  pagination.current = 1;
  fetchOrderList();
};

const handleReset = () => {
  filters.id = undefined;
  filters.taskICode = "";
  filters.modelName = "";
  filters.userId = undefined;
  filters.keyId = undefined;
  filters.supplierId = undefined;
  filters.state = undefined;
  filters.type = "";
  handleSearch();
};

const onPageChange: TableProps["onPageChange"] = (pageInfo) => {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchOrderList();
};

const stateMap: Record<number, string> = { [-1]: "失败", 1: "进行中", 2: "已完成" };
const stateThemeMap: Record<number, string> = { [-1]: "danger", 1: "warning", 2: "success" };

const formatState = (value?: number | null) => {
  return value != null && stateMap[value] ? stateMap[value] : "-";
};

const stateTheme = (value?: number | null): "danger" | "warning" | "success" | "default" => {
  return (value != null ? stateThemeMap[value] : undefined) as "danger" | "warning" | "success" ?? "default";
};

const formatTime = (value?: number | null) => {
  if (!value) return "-";
  return new Date(value).toLocaleString("zh-CN", { hour12: false });
};

onMounted(() => {
  syncAppliedFilters();
  fetchOrderList();
});
</script>

<style lang="scss" scoped>
.groupPage {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;

  .filterCard,
  .tableCard {
    border-radius: 12px;
  }

  .filterGrid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }

  .filterActions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 16px;
  }

  .tableHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;

    .tableTitle {
      font-size: 16px;
      font-weight: 600;
      color: var(--td-text-color-primary);
    }

    .tableSubtitle {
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
  .groupPage {
    .filterGrid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .groupPage {
    padding: 12px;

    .filterGrid {
      grid-template-columns: 1fr;
    }

    .filterActions {
      justify-content: flex-start;
      flex-wrap: wrap;
    }
  }
}
</style>
