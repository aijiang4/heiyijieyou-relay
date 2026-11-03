<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="order">
      <div class="header jb ac">
        <div class="headerTitle">
          <div class="textA">订单列表</div>
          <div class="textB">查看您的充值订单记录</div>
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
      <div class="orderData">
        <t-table ref="tableRef" row-key="id" :columns="columns" :data="orderData" :select-on-row-click="true"
          :keyboardRowHover="false" hover stripe :pagination="pagination" lazy-load table-layout="fixed"
          max-height="600px" @page-change="handlePageChange">
          <template #type="{ row }">
            <span>{{ row.type === 1 ? "管理员充值" : row.type === 2 ? "消费充值" : "兑换码兑换" }}</span>
          </template>
          <template #paymentTime="{ row }">
            <span>{{ row.paymentTime ? dayjs(row.paymentTime).format("YYYY-MM-DD HH:mm:ss") : "-" }}</span>
          </template>
          <template #creationTime="{ row }">
            <span>{{ row.creationTime ? dayjs(row.creationTime).format("YYYY-MM-DD HH:mm:ss") : "-" }}</span>
          </template>
          <template #status="{ row }">
            <t-tag v-if="row.status === -1" theme="danger" variant="light">订单创建失败</t-tag>
            <t-tag v-else-if="row.status === 0" theme="default" variant="light">订单生成</t-tag>
            <t-tag v-else-if="row.status === 1" theme="warning" variant="light">支付中</t-tag>
            <t-tag v-else-if="row.status === 2" theme="success" variant="light">成功</t-tag>
            <t-tag v-else-if="row.status === 3" theme="danger" variant="light">支付失败</t-tag>
            <t-tag v-else-if="row.status === 4" theme="default" variant="light">已撤销</t-tag>
            <t-tag v-else-if="row.status === 5" theme="warning" variant="light">已退款</t-tag>
            <t-tag v-else-if="row.status === 6" theme="default" variant="light">订单关闭</t-tag>
            <span v-else>-</span>
          </template>
          <template #receipt="{ row }">
            <template v-if="row.type === 2 && row.status === 2">
              <t-button v-if="!row.receiptStatus" size="small" theme="primary" variant="outline" @click="openReceiptDialog(row)">
                申请发票
              </t-button>
              <t-tag v-else-if="row.receiptStatus === 1" theme="warning" variant="light">申请中</t-tag>
              <t-tag v-else-if="row.receiptStatus === 2" theme="success" variant="light">已开票</t-tag>
              <t-button v-else-if="row.receiptStatus === -1" size="small" theme="danger" variant="outline" @click="openReceiptDialog(row)">
                重新申请
              </t-button>
              <span v-else>-</span>
            </template>
            <span v-else>-</span>
          </template>
        </t-table>
      </div>
    </div>

    <t-dialog v-model:visible="receiptDialogVisible" header="申请发票" :confirm-btn="{ content: '提交申请', loading: receiptSubmitting }" @confirm="submitReceipt">
      <t-form ref="receiptFormRef" :data="receiptForm" :rules="receiptRules" label-width="90px">
        <t-form-item label="发票抬头" name="title">
          <t-input v-model="receiptForm.title" placeholder="请输入发票抬头" />
        </t-form-item>
        <t-form-item label="税号" name="taxId">
          <t-input v-model="receiptForm.taxId" placeholder="请输入纳税人识别号" />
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
interface Order {
  id: number;
  goodsName: string;
  amount: number;
  remark: string;
  paymentTime: number;
  creationTime: number;
  type: number;
  status: number;
  receiptStatus: number | null;
}
// 加载状态
const loading = ref(true);
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0,
});
//表头
const columns = ref<Record<string, unknown>[]>([
  {
    title: "订单ID",
    colKey: "orderNumber",
    width: 200,
    align: "left",
  },
  {
    title: "商品名称",
    colKey: "goodsName",
    width: 200,
    align: "left",
  },
  {
    title: "充值金额",
    colKey: "amount",
    width: 200,
    align: "left",
  },
  // {
  //   title: "余额新增",
  //   colKey: "amount",
  //   width: 200,
  //   align: "left",
  // },
  {
    title: "订单类型",
    colKey: "type",
    width: 200,
    align: "left",
  },
  {
    title: "状态",
    colKey: "status",
    align: "left",
  },
  {
    title: "支付时间",
    colKey: "paymentTime",
    width: 200,
    align: "left",
  },
  {
    title: "创建时间",
    colKey: "creationTime",
    width: 200,
    ellipsis: true,
  },
  {
    title: "备注",
    colKey: "remark",
    align: "left",
  },
  {
    title: "发票",
    colKey: "receipt",
    width: 120,
    align: "left",
    fixed: "right",
  },
]);
const orderData = ref<Order[]>([]);
onMounted(() => {
  queryData();
});
function queryData() {
  loading.value = true;
  axios
    .get("/api/web/order/getOrder", {
      params: {
        page: pagination.value.page,
        limit: pagination.value.pageSize,
      },
    })
    .then((res) => {
      if (res.data.total || res.data.total == 0) {
        pagination.value.total = res.data.total;
      }
      orderData.value = res.data.data;
    })
    .finally(() => {
      loading.value = false;
    });
}
// 处理分页变化
function handlePageChange(pageInfo: { current: number; pageSize: number }) {
  pagination.value.page = pageInfo.current;
  pagination.value.pageSize = pageInfo.pageSize;
  queryData();
}

// ============ 申请发票 ============
const receiptDialogVisible = ref(false);
const receiptSubmitting = ref(false);
const receiptFormRef = ref();
const currentOrderId = ref<number | null>(null);
const receiptForm = reactive({ title: "", taxId: "" });
const receiptRules: any = {
  title: [{ required: true, message: "请输入发票抬头", trigger: "blur" }],
  taxId: [{ required: true, message: "请输入税号", trigger: "blur" }],
};

function openReceiptDialog(row: Order) {
  currentOrderId.value = row.id;
  receiptForm.title = "";
  receiptForm.taxId = "";
  receiptDialogVisible.value = true;
}

async function submitReceipt() {
  const valid = await receiptFormRef.value?.validate();
  if (valid !== true) return;
  if (!currentOrderId.value) return;
  receiptSubmitting.value = true;
  try {
    await axios.post("/api/web/receipt/applyReceipt", {
      orderId: currentOrderId.value,
      title: receiptForm.title.trim(),
      taxId: receiptForm.taxId.trim(),
    });
    MessagePlugin.success("发票申请已提交");
    receiptDialogVisible.value = false;
    queryData();
  } finally {
    receiptSubmitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.order {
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

  .orderData {
    margin-top: 20px;
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}
</style>
