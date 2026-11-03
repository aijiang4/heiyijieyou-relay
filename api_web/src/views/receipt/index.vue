<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="receipt">
      <div class="header jb ac">
        <div class="headerTitle">
          <div class="textA">发票管理</div>
          <div class="textB">查看您的发票申请记录</div>
        </div>
        <div class="refresh">
          <t-button theme="primary" shape="round" variant="base" @click="queryData()">
            <template #icon>
              <i-refresh theme="outline" />
              <span style="margin-left: 5px">刷新</span>
            </template>
          </t-button>
        </div>
      </div>
      <div class="receiptData">
        <t-table ref="tableRef" row-key="id" :columns="columns" :data="receiptData" :keyboardRowHover="false" hover stripe
          :pagination="pagination" lazy-load table-layout="fixed" max-height="600px" @page-change="handlePageChange">
          <template #amount="{ row }">
            <span>{{ row.amount ?? "-" }}</span>
          </template>
          <template #creationTime="{ row }">
            <span>{{ row.creationTime ? dayjs(row.creationTime).format("YYYY-MM-DD HH:mm:ss") : "-" }}</span>
          </template>
          <template #status="{ row }">
            <t-tag v-if="row.status === 1" theme="warning" variant="light">申请中</t-tag>
            <t-tag v-else-if="row.status === 2" theme="success" variant="light">已开票</t-tag>
            <t-tag v-else-if="row.status === -1" theme="danger" variant="light">已驳回</t-tag>
            <span v-else>-</span>
          </template>
          <template #reason="{ row }">
            <span>{{ row.reason || "-" }}</span>
          </template>
          <template #operation="{ row }">
            <t-button v-if="row.path" size="small" theme="primary" variant="text" @click="downloadReceipt(row.path)">
              下载发票
            </t-button>
            <t-button v-else-if="row.status === -1" size="small" theme="danger" variant="text" @click="openResubmitDialog(row)">
              重新提交
            </t-button>
            <span v-else>-</span>
          </template>
        </t-table>
      </div>
    </div>

    <t-dialog v-model:visible="resubmitDialogVisible" header="重新提交发票" :confirm-btn="{ content: '提交申请', loading: resubmitting }" @confirm="submitResubmit">
      <t-form ref="resubmitFormRef" :data="resubmitForm" :rules="resubmitRules" label-width="90px">
        <t-form-item label="发票抬头" name="title">
          <t-input v-model="resubmitForm.title" placeholder="请输入发票抬头" />
        </t-form-item>
        <t-form-item label="税号" name="taxId">
          <t-input v-model="resubmitForm.taxId" placeholder="请输入纳税人识别号" />
        </t-form-item>
      </t-form>
    </t-dialog>
  </t-loading>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue";
import dayjs from "dayjs";
import { MessagePlugin } from "tdesign-vue-next";
import axios from "@/utils/axios";
interface Receipt {
  id: number;
  orderId: number;
  orderNumber: string;
  goodsName: string;
  amount: number;
  creationTime: number;
  title: string;
  taxId: string;
  status: number | null;
  reason: string | null;
  path: string | null;
}
const loading = ref(true);
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0,
});
const columns = ref<Record<string, unknown>[]>([
  {
    title: "订单号",
    colKey: "orderNumber",
    width: 200,
    align: "left",
  },
  {
    title: "发票抬头",
    colKey: "title",
    width: 200,
    align: "left",
  },
  {
    title: "税号",
    colKey: "taxId",
    width: 200,
    align: "left",
  },
  {
    title: "金额",
    colKey: "amount",
    width: 120,
    align: "left",
  },
  {
    title: "状态",
    colKey: "status",
    width: 120,
    align: "left",
  },
  {
    title: "申请时间",
    colKey: "creationTime",
    width: 200,
    align: "left",
  },
  {
    title: "驳回原因",
    colKey: "reason",
    align: "left",
  },
  {
    title: "操作",
    colKey: "operation",
    width: 120,
    align: "left",
    fixed: "right",
  },
]);
const receiptData = ref<Receipt[]>([]);
onMounted(() => {
  queryData();
});
function queryData() {
  loading.value = true;
  axios
    .get("/api/web/receipt/getReceipt", {
      params: {
        page: pagination.value.page,
        limit: pagination.value.pageSize,
      },
    })
    .then((res: any) => {
      if (res.data.total || res.data.total == 0) {
        pagination.value.total = res.data.total;
      }
      receiptData.value = res.data.data;
    })
    .finally(() => {
      loading.value = false;
    });
}
function handlePageChange(pageInfo: { current: number; pageSize: number }) {
  pagination.value.page = pageInfo.current;
  pagination.value.pageSize = pageInfo.pageSize;
  queryData();
}
function downloadReceipt(path: string) {
  window.open(path, "_blank");
}

// ============ 已驳回重新提交 ============
const resubmitDialogVisible = ref(false);
const resubmitting = ref(false);
const resubmitFormRef = ref();
const currentOrderId = ref<number | null>(null);
const resubmitForm = reactive({ title: "", taxId: "" });
const resubmitRules: any = {
  title: [{ required: true, message: "请输入发票抬头", trigger: "blur" }],
  taxId: [{ required: true, message: "请输入税号", trigger: "blur" }],
};

function openResubmitDialog(row: Receipt) {
  currentOrderId.value = row.orderId;
  resubmitForm.title = row.title || "";
  resubmitForm.taxId = row.taxId || "";
  resubmitDialogVisible.value = true;
}

async function submitResubmit() {
  const valid = await resubmitFormRef.value?.validate();
  if (valid !== true) return;
  if (!currentOrderId.value) return;
  resubmitting.value = true;
  try {
    await axios.post("/api/web/receipt/applyReceipt", {
      orderId: currentOrderId.value,
      title: resubmitForm.title.trim(),
      taxId: resubmitForm.taxId.trim(),
    });
    MessagePlugin.success("发票申请已提交");
    resubmitDialogVisible.value = false;
    queryData();
  } finally {
    resubmitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.receipt {
  width: 100%;
  height: 97%;
  padding: 24px;
  border-radius: 32px;
  margin-top: 1%;
  background-color: #ffffff;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .header {
    border-bottom: 1px solid rgb(245, 244, 244);

    .headerTitle {
      .textA {
        font-size: 28px;
        font-weight: 500;
        line-height: 1.2;
      }

      .textB {
        font-size: 14px;
        font-weight: 300;
        line-height: 1.8;
        margin-bottom: 10px;
      }
    }
  }

  .receiptData {
    margin-top: 20px;
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}
</style>
