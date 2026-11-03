<template>
  <div class="receipt-page">
    <t-card title="发票管理筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-select v-model="filters.status" clearable placeholder="发票状态" label="状态">
          <t-option v-for="o in statusOptions" :key="o.value" :label="o.label" :value="o.value" />
        </t-select>
        <t-input-number v-model="filters.userId" style="width: 100%" theme="normal" :min="1" placeholder="请输入用户 ID" label="用户 ID" />
        <t-input v-model="filters.title" clearable placeholder="请输入发票抬头" label="发票抬头" />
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
            <div class="table-title">发票申请列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="receipts"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange">
        <template #status="{ row }">
          <t-tag :theme="statusTheme(row.status)" variant="light">{{ formatStatus(row.status) }}</t-tag>
        </template>
        <template #amount="{ row }">
          {{ row.amount != null ? row.amount.toLocaleString("zh-CN") : "-" }}
        </template>
        <template #path="{ row }">
          <t-link v-if="row.path" :href="row.path" target="_blank" theme="primary">查看PDF</t-link>
          <span v-else>-</span>
        </template>
        <template #reason="{ row }">
          {{ row.reason || "-" }}
        </template>
        <template #operation="{ row }">
          <t-space>
            <t-button size="small" :disabled="row.status !== 1" @click="openUploadDialog(row)">上传发票</t-button>
            <t-button size="small" theme="danger" variant="outline" :disabled="row.status !== 1" @click="openRejectDialog(row)">驳回</t-button>
          </t-space>
        </template>
      </t-table>
    </t-card>

    <!-- 上传发票 dialog -->
    <t-dialog
      v-model:visible="uploadDialog.visible"
      header="上传发票"
      :confirm-btn="{ loading: uploadDialog.loading, content: '确认上传' }"
      @confirm="handleUpload"
      @close="resetUploadDialog">
      <div class="dialog-info">
        <div class="info-row"><span class="label">发票抬头：</span>{{ uploadDialog.row?.title || "-" }}</div>
        <div class="info-row"><span class="label">税号：</span>{{ uploadDialog.row?.taxId || "-" }}</div>
        <div class="info-row"><span class="label">订单号：</span>{{ uploadDialog.row?.orderNumber || "-" }}</div>
      </div>
      <t-upload
        v-model="uploadDialog.files"
        accept=".pdf"
        :max="1"
        :size-limit="{ size: 20, unit: 'MB' }"
        :auto-upload="false"
        drag
        placeholder="仅支持上传 PDF 文件">
        <template #dragContent>
          <div class="upload-drag-area">
            <t-icon name="upload" size="32px" />
            <div>点击或拖拽上传 PDF 文件（≤20MB）</div>
          </div>
        </template>
      </t-upload>
    </t-dialog>

    <!-- 驳回 dialog -->
    <t-dialog
      v-model:visible="rejectDialog.visible"
      header="驳回发票申请"
      :confirm-btn="{ loading: rejectDialog.loading, content: '确认驳回', theme: 'danger' }"
      @confirm="handleReject"
      @close="resetRejectDialog">
      <t-form>
        <t-form-item label="驳回原因">
          <t-textarea
            v-model="rejectDialog.reason"
            placeholder="请输入驳回原因"
            :autosize="{ minRows: 3 }"
            :maxlength="200"
            show-limit-number />
        </t-form-item>
      </t-form>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { MessagePlugin } from "tdesign-vue-next";
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps, UploadFile } from "tdesign-vue-next";
import type { ApiResponse, PutUrlData, ReceiptListData, ReceiptListParams, TReceipt } from "./types";

const statusOptions = [
  { label: "未申请", value: 0 },
  { label: "申请中", value: 1 },
  { label: "已开具", value: 2 },
  { label: "已驳回", value: -1 },
];

const receipts = ref<TReceipt[]>([]);
const listLoading = ref(false);

const filters = reactive({ status: undefined as number | undefined, userId: undefined as number | undefined, title: "" });
const appliedFilters = reactive({ status: undefined as number | undefined, userId: undefined as number | undefined, title: "" });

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
  { colKey: "userName", title: "用户", width: 120 },
  { colKey: "phone", title: "手机号", width: 140 },
  { colKey: "title", title: "发票抬头", ellipsis: true, minWidth: 120 },
  { colKey: "taxId", title: "税号", width: 180 },
  { colKey: "orderNumber", title: "订单号", width: 200 },
  { colKey: "amount", title: "金额", width: 100 },
  { colKey: "status", title: "状态", width: 100, align: "center" },
  { colKey: "path", title: "发票文件", width: 100, align: "center" },
  { colKey: "reason", title: "驳回原因", ellipsis: true, minWidth: 120 },
  { colKey: "operation", title: "操作", width: 180, fixed: "right" },
];

const uploadDialog = reactive<{ visible: boolean; loading: boolean; row: TReceipt | null; files: UploadFile[] }>({
  visible: false,
  loading: false,
  row: null,
  files: [],
});

const rejectDialog = reactive<{ visible: boolean; loading: boolean; row: TReceipt | null; reason: string }>({
  visible: false,
  loading: false,
  row: null,
  reason: "",
});

function openUploadDialog(row: TReceipt) {
  uploadDialog.row = row;
  uploadDialog.files = [];
  uploadDialog.visible = true;
}

function resetUploadDialog() {
  uploadDialog.row = null;
  uploadDialog.files = [];
  uploadDialog.loading = false;
}

function openRejectDialog(row: TReceipt) {
  rejectDialog.row = row;
  rejectDialog.reason = "";
  rejectDialog.visible = true;
}

function resetRejectDialog() {
  rejectDialog.row = null;
  rejectDialog.reason = "";
  rejectDialog.loading = false;
}

async function handleUpload() {
  if (!uploadDialog.row) return;
  const file = uploadDialog.files[0]?.raw;
  if (!file) return MessagePlugin.warning("请先选择 PDF 文件");
  if (file.type !== "application/pdf") return MessagePlugin.warning("仅支持 PDF 文件");

  uploadDialog.loading = true;
  try {
    // 1. 获取预签名上传 URL
    const urlRes = await request.get("/receipt/getPutUrl", {
      params: { receiptId: uploadDialog.row.id },
    }) as ApiResponse<PutUrlData>;
    const { url, key } = urlRes.data;

    // 2. 通知后端确认
    await request.post("/receipt/approveReceipt", { receiptId: uploadDialog.row.id, key });

    MessagePlugin.success("发票上传成功");
    uploadDialog.visible = false;
    fetchReceiptList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "上传失败");
  } finally {
    uploadDialog.loading = false;
  }
}

async function handleReject() {
  if (!rejectDialog.row) return;
  if (!rejectDialog.reason.trim()) return MessagePlugin.warning("请填写驳回原因");

  rejectDialog.loading = true;
  try {
    await request.post("/receipt/rejectReceipt", {
      receiptId: rejectDialog.row.id,
      reason: rejectDialog.reason.trim(),
    });
    MessagePlugin.success("已驳回");
    rejectDialog.visible = false;
    fetchReceiptList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    rejectDialog.loading = false;
  }
}

function getReceiptList(params: ReceiptListParams) {
  return request.get("/receipt/getReceipt", { params }) as Promise<ApiResponse<ReceiptListData>>;
}

function buildParams(): ReceiptListParams {
  const params: ReceiptListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };
  if (appliedFilters.status !== undefined) params.status = appliedFilters.status;
  if (appliedFilters.userId !== undefined) params.userId = appliedFilters.userId;
  if (appliedFilters.title.trim()) params.title = appliedFilters.title.trim();
  return params;
}

async function fetchReceiptList() {
  listLoading.value = true;
  try {
    const res = await getReceiptList(buildParams());
    receipts.value = res.data?.data ?? [];
    pagination.total = Number(res.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "获取列表失败");
  } finally {
    listLoading.value = false;
  }
}

function syncFilters() {
  appliedFilters.status = filters.status;
  appliedFilters.userId = filters.userId;
  appliedFilters.title = filters.title;
}

function handleSearch() {
  syncFilters();
  pagination.current = 1;
  fetchReceiptList();
}

function handleReset() {
  filters.status = undefined;
  filters.userId = undefined;
  filters.title = "";
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = (pageInfo) => {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchReceiptList();
};

const statusThemeMap: Record<number, string> = { [-1]: "danger", [0]: "default", [1]: "warning", [2]: "success" };
const statusLabelMap: Record<number, string> = { [-1]: "已驳回", [0]: "未申请", [1]: "申请中", [2]: "已开具" };

function statusTheme(v?: number | null): any {
  return v != null ? (statusThemeMap[v] ?? "default") : "default";
}

function formatStatus(v?: number | null) {
  return v != null ? (statusLabelMap[v] ?? "-") : "-";
}

onMounted(() => {
  syncFilters();
  fetchReceiptList();
});
</script>

<style lang="scss" scoped>
.receipt-page {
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

  .dialog-info {
    margin-bottom: 16px;

    .info-row {
      margin-bottom: 8px;
      font-size: 14px;

      .label {
        color: var(--td-text-color-secondary);
      }
    }
  }

  .upload-drag-area {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 16px;
    color: var(--td-text-color-secondary);
  }
}
</style>
