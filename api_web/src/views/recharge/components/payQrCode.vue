<template>
  <div class="payQrCode">
    <t-dialog :visible.sync="visible" @close="visible = false" width="500px" :footer="false" :closeOnOverlayClick="false">
      <div class="priceTitle">
        <div class="text c">
          <span>何以解忧API套餐(使用{{ payType === 'alipay' ? '支付宝' : '微信' }}扫码支付)</span>
        </div>
      </div>
      <div class="payQrCodeContent ac c">
        <t-image :src="orderData.payImageUrl" style="width: 100%; height: 100%"></t-image>
        <div class="qrMask c" v-if="orderStatus !== null && orderStatus !== 0 && orderStatus !== 1">
          <div class="maskText">{{ orderStatusText }}</div>
        </div>
      </div>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import axios from "@/utils/axios";
const visible = defineModel<boolean>();
const props = defineProps({
  price: {
    type: Number,
    default: 0,
  },
  orderData: {
    type: Object,
    default: {},
  },
  payType: {
    type: String,
    default: "alipay",
  },
});
const emit = defineEmits(["submit"]);
let pollTimer: ReturnType<typeof setInterval> | null = null;
const orderStatus = ref<number | null>(null);
const stateRecord: Record<string, string> = {
  "-1": "订单创建失败",
  "0": "订单生成",
  "1": "支付中",
  "2": "支付成功",
  "3": "支付失败",
  "4": "已撤销",
  "5": "已退款",
  "6": "订单关闭",
};
const orderStatusText = computed(() => {
  if (orderStatus.value === null) return "";
  return stateRecord[String(orderStatus.value)] ?? "未知状态";
});


function startPollOrder() {
  stopPollOrder();
  pollTimer = setInterval(async () => {
    try {
      const { data } = await axios.get("/api/web/recharge/queryOrder", {
        params: { orderNumber: props.orderData.orderNumber },
      });
      orderStatus.value = data?.status ?? null;
      if (data?.status == 2) {
        stopPollOrder();
        visible.value = false;
        window.$message.success("支付成功！");
        emit("submit");
      } else if (data?.status !== 0 && data?.status !== 1) {
        stopPollOrder();
      }
    } catch (e) {
      stopPollOrder();
    }
  }, 3000);
}

function stopPollOrder() {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
onMounted(() => {
  if (props.orderData.orderNumber) startPollOrder();
});
onUnmounted(() => {
  stopPollOrder();
});
</script>

<style lang="scss" scoped>
.payQrCode {
  .priceTitle {
    font-weight: 700;
    .text {
      span {
        font-size: 16px;
      }
    }
    .price {
      margin-top: 20px;
      .unit {
        font-size: 18px;
      }
      .data {
        font-size: 35px;
      }
    }
  }
  .payQrCodeContent {
    position: relative;
    width: 300px;
    height: 300px;
    margin: auto;
    margin-top: 20px;
    .qrMask {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.6);
      border-radius: 4px;
      .maskText {
        color: #fff;
        font-size: 20px;
        font-weight: 700;
      }
    }
  }
}
</style>
