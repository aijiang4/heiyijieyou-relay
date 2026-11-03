<template>
  <div class="recharge-page">
    <t-card title="充值记录筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.amount" style="width: 100%" theme="normal" :min="0" placeholder="请输入金额" label="金额" />
        <div class="order-number-field">
          <t-input
            v-model="filters.orderNumber"
            clearable
            placeholder="请输入订单号"
            label="订单号"
            :disabled="batchOrderNumbers.length > 0"
            style="flex: 1; min-width: 0" />
          <t-button variant="outline" theme="default" class="batch-btn" @click="openBatchDialog">···</t-button>
          <div v-if="batchOrderNumbers.length > 0" class="batch-badge">
            已选 {{ batchOrderNumbers.length }} 个
            <span class="batch-clear" @click="clearBatch">×</span>
          </div>
        </div>
        <t-input v-model="filters.goodsName" clearable placeholder="请输入商品名称" label="商品名称" />
        <t-input-number v-model="filters.userId" style="width: 100%" theme="normal" :min="1" placeholder="请输入用户 ID" label="用户 ID" />
        <t-select v-model="filters.type" clearable placeholder="请选择类型" label="类型">
          <t-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
        <t-input v-model="filters.phone" clearable placeholder="请输入手机号" label="手机号" />
        <t-input v-model="filters.remark" clearable placeholder="请输入备注" label="备注" />
        <t-date-range-picker
          v-model="filters.paymentTimeRange"
          style="width: 100%"
          clearable
          enable-time-picker
          format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择支付时间区间"
          label="支付时间" />
        <t-date-range-picker
          v-model="filters.creationTimeRange"
          style="width: 100%"
          clearable
          enable-time-picker
          format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择创建时间区间"
          label="创建时间" />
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
            <div class="table-title">充值记录列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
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
        <template #goodsName="{ row }">
          {{ row.goodsName || "-" }}
        </template>
        <template #amount="{ row }">
          {{ formatAmount(row.amount) }}
        </template>
        <template #userName="{ row }">
          {{ row.userName || "-" }}
        </template>
        <template #phone="{ row }">
          {{ row.phone || "-" }}
        </template>
        <template #type="{ row }">
          {{ formatType(row.type) }}
        </template>
        <template #status="{ row }">
          <t-tag :theme="statusTheme(row.status)" variant="light">{{ formatStatus(row.status) }}</t-tag>
        </template>
        <template #paymentTime="{ row }">
          {{ formatTimestamp(row.paymentTime) }}
        </template>
        <template #creationTime="{ row }">
          {{ formatTimestamp(row.creationTime) }}
        </template>
        <template #remark="{ row }">
          {{ row.remark || "-" }}
        </template>
      </t-table>
    </t-card>

    <t-dialog
      v-model:visible="batchDialogVisible"
      header="批量输入订单号"
      width="480px"
      :on-confirm="confirmBatchDialog"
      @close="batchDialogVisible = false">
      <p class="batch-dialog-tip">每行输入一个订单号，也可用空格或逗号分隔</p>
      <t-textarea
        v-model="batchDialogText"
        :rows="10"
        placeholder="例如：&#10;ORD20240101001&#10;ORD20240101002 ORD20240101003&#10;ORD20240101004,ORD20240101005"
        autofocus />
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import dayjs from "dayjs";
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import type { ApiResponse, RechargeListData, RechargeListParams, TOrder } from "./types";

type RechargeFilters = {
  amount: number | undefined;
  creationTimeRange: string[];
  goodsName: string;
  orderNumber: string;
  paymentTimeRange: string[];
  phone: string;
  remark: string;
  type: number | undefined;
  userId: number | undefined;
};

const typeOptions = [
  { label: "管理员充值", value: 1 },
  { label: "消费充值", value: 2 },
  { label: "兑换码兑换", value: 3 },
];

const statusOptions = [
  { label: "订单创建失败", value: -1 },
  { label: "订单生成", value: 0 },
  { label: "支付中", value: 1 },
  { label: "支付成功", value: 2 },
  { label: "支付失败", value: 3 },
  { label: "已撤销", value: 4 },
  { label: "已退款", value: 5 },
  { label: "订单关闭", value: 6 },
];

const orders = ref<TOrder[]>([]);
const listLoading = ref(false);

const batchOrderNumbers = ref<string[]>([]);
const batchDialogVisible = ref(false);
const batchDialogText = ref("");

const filters = reactive<RechargeFilters>({
  amount: undefined,
  creationTimeRange: [],
  goodsName: "",
  orderNumber: "",
  paymentTimeRange: [],
  phone: "",
  remark: "",
  type: undefined,
  userId: undefined,
});

const appliedFilters = reactive<RechargeFilters>({
  amount: undefined,
  creationTimeRange: [],
  goodsName: "",
  orderNumber: "",
  paymentTimeRange: [],
  phone: "",
  remark: "",
  type: undefined,
  userId: undefined,
});

const appliedBatchOrderNumbers = ref<string[]>([]);

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: 10,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [10, 20, 50],
});

const columns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 70, align: "center" },
  { colKey: "orderNumber", title: "订单号", width: 200 },
  { colKey: "goodsName", title: "商品名称", width: 200 },
  { colKey: "amount", title: "充值金额", width: 100 },
  { colKey: "points", title: "到账金额", width: 100, align: "center" },
  { colKey: "userName", title: "用户账号", ellipsis: true },
  { colKey: "phone", title: "手机号", width: 140 },
  { colKey: "type", title: "类型", width: 110 },
  { colKey: "status", title: "状态", width: 110 },
  { colKey: "paymentTime", title: "支付时间", width: 180 },
  { colKey: "creationTime", title: "创建时间", width: 180 },
  { colKey: "remark", title: "备注", ellipsis: true },
];

function getRechargeList(payload: RechargeListParams) {
  return request.get("/recharge/getRecharge", { params: payload }) as Promise<ApiResponse<RechargeListData>>;
}

function createListPayload(): RechargeListParams {
  const payload: RechargeListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };
  const paymentRange = normalizeRange(appliedFilters.paymentTimeRange);
  const creationRange = normalizeRange(appliedFilters.creationTimeRange);

  if (appliedFilters.amount !== undefined) {
    payload.amount = appliedFilters.amount;
  }
  if (appliedBatchOrderNumbers.value.length > 0) {
    payload.orderNumber = appliedBatchOrderNumbers.value.join(",");
  } else if (appliedFilters.orderNumber.trim()) {
    payload.orderNumber = appliedFilters.orderNumber.trim();
  }
  if (appliedFilters.goodsName.trim()) {
    payload.goodsName = appliedFilters.goodsName.trim();
  }
  if (appliedFilters.userId !== undefined) {
    payload.userId = appliedFilters.userId;
  }
  if (appliedFilters.phone.trim()) {
    payload.phone = appliedFilters.phone.trim();
  }
  if (appliedFilters.remark.trim()) {
    payload.remark = appliedFilters.remark.trim();
  }
  if (appliedFilters.type !== undefined) {
    payload.type = appliedFilters.type;
  }
  if (paymentRange) {
    payload.paymentTimeStart = paymentRange[0];
    payload.paymentTimeEnd = paymentRange[1];
  }
  if (creationRange) {
    payload.creationTimeStart = creationRange[0];
    payload.creationTimeEnd = creationRange[1];
  }

  return payload;
}

function syncAppliedFilters() {
  appliedFilters.amount = filters.amount;
  appliedFilters.goodsName = filters.goodsName;
  appliedFilters.orderNumber = filters.orderNumber;
  appliedFilters.phone = filters.phone;
  appliedFilters.userId = filters.userId;
  appliedFilters.remark = filters.remark;
  appliedFilters.type = filters.type;
  appliedFilters.paymentTimeRange = [...filters.paymentTimeRange];
  appliedFilters.creationTimeRange = [...filters.creationTimeRange];
  appliedBatchOrderNumbers.value = [...batchOrderNumbers.value];
}

function openBatchDialog() {
  batchDialogText.value = batchOrderNumbers.value.join("\n");
  batchDialogVisible.value = true;
}

function confirmBatchDialog() {
  batchOrderNumbers.value = batchDialogText.value
    .split(/[\s,，\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  batchDialogVisible.value = false;
}

function clearBatch() {
  batchOrderNumbers.value = [];
  batchDialogText.value = "";
}

async function fetchRechargeList() {
  listLoading.value = true;
  try {
    const response = await getRechargeList(createListPayload());
    orders.value = response.data?.data ?? [];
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
  fetchRechargeList();
}

function handleReset() {
  filters.amount = undefined;
  filters.goodsName = "";
  filters.orderNumber = "";
  filters.phone = "";
  filters.userId = undefined;
  filters.remark = "";
  filters.type = undefined;
  filters.paymentTimeRange = [];
  filters.creationTimeRange = [];
  clearBatch();
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchRechargeList();
};

function formatAmount(value?: number | null) {
  if (typeof value !== "number") return "0";
  return value.toLocaleString("zh-CN");
}

const typeMap: Record<number, string> = {
  [1]: "管理员充值",
  [2]: "消费充值",
  [3]: "兑换码兑换",
};

const statusMap: Record<number, string> = {
  [-1]: "订单创建失败",
  [0]: "订单生成",
  [1]: "支付中",
  [2]: "支付成功",
  [3]: "支付失败",
  [4]: "已撤销",
  [5]: "已退款",
  [6]: "订单关闭",
};

const statusThemeMap: Record<number, string> = {
  [-1]: "danger",
  [0]: "default",
  [1]: "warning",
  [2]: "success",
  [3]: "danger",
  [4]: "default",
  [5]: "warning",
  [6]: "default",
};

function formatType(value?: number | null) {
  if (value === undefined || value === null) return "-";
  return typeMap[value] ?? "-";
}

function formatStatus(value?: number | null) {
  if (value === undefined || value === null) return "-";
  return statusMap[value] ?? "-";
}

function statusTheme(value?: number | null): any {
  if (value === undefined || value === null) return "default";
  return statusThemeMap[value] ?? "default";
}

function normalizeRange(value: string[]) {
  if (!Array.isArray(value) || value.length !== 2 || !value[0] || !value[1]) {
    return null;
  }

  return [dayjs(value[0]).valueOf(), dayjs(value[1]).valueOf()] as const;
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

onMounted(function () {
  syncAppliedFilters();
  fetchRechargeList();
});
</script>

<style lang="scss" scoped>
.recharge-page {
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

  .order-number-field {
    display: flex;
    align-items: center;
    gap: 6px;
    position: relative;

    .batch-btn {
      flex-shrink: 0;
      height: 32px;
      padding: 0 10px;
      font-size: 16px;
      letter-spacing: 2px;
    }

    .batch-badge {
      position: absolute;
      top: -8px;
      right: 40px;
      background: var(--td-brand-color);
      color: #fff;
      font-size: 11px;
      border-radius: 10px;
      padding: 1px 6px;
      white-space: nowrap;
      display: flex;
      align-items: center;
      gap: 4px;

      .batch-clear {
        cursor: pointer;
        font-size: 13px;
        line-height: 1;

        &:hover {
          opacity: 0.7;
        }
      }
    }
  }

  .filter-tip {
    margin-top: 12px;
    font-size: 12px;
    color: var(--td-text-color-placeholder);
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
}

.batch-dialog-tip {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--td-text-color-secondary);
}

@media (max-width: 1200px) {
  .recharge-page {
    .filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}

@media (max-width: 768px) {
  .recharge-page {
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
