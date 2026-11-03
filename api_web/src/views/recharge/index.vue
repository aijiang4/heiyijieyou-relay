<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="recharge">
      <div class="head jb ac">
        <div class="info">
          <t-comment avatar="https://tdesign.gtimg.com/site/avatar.jpg" :author="userData.userName">
            <template #content>
              <span class="balanceText">
                账户剩余余额:
                <em class="balanceNum">{{ balance }}</em>
              </span>
            </template>
          </t-comment>
        </div>
        <div class="exchange">
          <t-input placeholder="请输入您的兑换码" class="customSearchInput" v-model="redeemCode">
            <template #suffix>
              <t-button shape="round" theme="default" class="innerSearchBtn" @click="exchangeFn">兑换</t-button>
            </template>
          </t-input>
        </div>
      </div>
      <div class="data f">
        <div class="combo">
          <span class="text">选择充值套餐</span>
          <div class="list">
            <div v-for="(item, index) in comboData" :key="index" class="item c"
              :class="{ active: selectCombo === item.id }" @click="selectCombo = item.id">
              <div class="itemBox">
                <!-- <div class="money">￥{{ item.money }}</div> -->
                <div class="integral">
                  <span class="integralData">￥{{ item.money }}</span>
                  <!-- <span class="unit">积分</span> -->
                  <!-- <t-tag
                    :theme="selectCombo === item.id ? undefined : 'danger'"
                    variant="light"
                    :style="
                      selectCombo === item.id
                        ? 'margin-left: 10px; background: linear-gradient(to right, #dcb053, #fcc964); border: none; color: #6b3a00'
                        : 'margin-left: 10px'
                    ">
                    送{{ ((item.giveAway ?? 0) * 100).toFixed(0) }}%
                  </t-tag> -->
                </div>
                <div class="describe">
                  <span>{{ item.describe }}</span>
                </div>
              </div>
              <div class="select ac c">
                <div class="radio" :class="{ checked: selectCombo === item.id }">
                  <svg v-if="selectCombo === item.id" viewBox="0 0 24 24" fill="none"
                    xmlns="http://www.w3.org/2000/svg">
                    <polyline points="5,12 10,17 19,7" stroke="white" stroke-width="2.5" stroke-linecap="round"
                      stroke-linejoin="round" />
                  </svg>
                </div>
              </div>
            </div>
            <!-- 自定义金额套餐 -->
            <div class="item c" :class="{ active: isCustom }" @click="openCustomDialog">
              <div class="itemBox">
                <div class="integral">
                  <span class="integralData">{{ isCustom ? "￥" + customAmount : "自定义" }}</span>
                </div>
                <div class="describe">
                  <span>{{ isCustom ? "已设置自定义金额" : "自由输入充值金额" }}</span>
                </div>
              </div>
              <div class="select ac c">
                <div class="radio" :class="{ checked: isCustom }">
                  <svg v-if="isCustom" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <polyline points="5,12 10,17 19,7" stroke="white" stroke-width="2.5" stroke-linecap="round"
                      stroke-linejoin="round" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="pay">
          <div class="payInfo">
            <span>支付信息</span>
          </div>
          <!-- <div class="integral jb ac">
            <span class="text">获得积分</span>
            <span class="number">{{ getPoints ?? 0 }}</span>
          </div> -->
          <div class="originalPrice jb ac">
            <span class="text">原价</span>
            <span class="number">￥{{ getOriginalPrice ?? 0 }}</span>
          </div>
          <!-- <div class="discount jb ac">
            <span class="text">优惠</span>
            <span class="number">-{{ getDiscount ?? 0 }}</span>
          </div> -->
          <div class="payPrice jb ac">
            <span class="text">实际支付</span>
            <div class="number">
              <span class="icon">￥</span>
              <span class="money">{{ getPayPrice ?? 0 }}</span>
            </div>
          </div>
          <div class="payMethod">
            <span class="payMethodLabel">支付方式</span>
            <div class="payMethodOptions">
              <div class="payMethodItem" :class="{ active: payType === 'wechat' }" @click="payType = 'wechat'">
                <span class="payIcon wechatPayIcon">微</span>
                <span>微信支付</span>
              </div>
              <!-- <div class="payMethodItem" :class="{ active: payType === 'alipay' }" @click="payType = 'alipay'">
                <span class="payIcon aliPayIcon">支</span>
                <span>支付宝</span>
              </div> -->
            </div>
          </div>
          <div class="payBtn">
            <t-button theme="primary" shape="round" variant="base" size="large" style="width: 100%" @click="payFn"
              :loading="payLoading">
              {{ payTypeLabel }}支付
            </t-button>
          </div>
        </div>
      </div>
      <payQrCode v-model="visible" v-if="visible" :orderData="orderData" :payType="payType" @submit="submiePay()" />
      <!-- 自定义金额弹窗 -->
      <t-dialog v-model:visible="customDialogVisible" header="自定义充值金额" width="420px" :closeOnOverlayClick="false"
        @confirm="confirmCustomAmount" @cancel="cancelCustomAmount">
        <div class="customDialogBody">
          <div class="customDialogLabel">请输入您要充值的金额</div>
          <div>
            <t-input-number v-model="customDialogAmount" placeholder="最低充值 1 元" type="number" :min="1"
              :decimalPlaces="0" size="large" class="customDialogInput" autofocus>
              <template #suffix>
                <span class="dialogUnitText">元</span>
              </template>
            </t-input-number>
          </div>

          <div class="customDialogTip" v-if="dialogAmountNum > 0">
            实际支付
            <em class="dialogPayPrice">￥{{ dialogPayPrice }}</em>
          </div>
        </div>
      </t-dialog>
    </div>
  </t-loading>
</template>

<script setup lang="ts">
import { ref, inject } from "vue";
import axios from "@/utils/axios";
import { MessagePlugin } from "tdesign-vue-next";
import payQrCode from "./components/payQrCode.vue";
import { round, multiply } from "mathjs";
const userData = ref({
  userName: "",
  phone: "",
  discount: 0,
  totalPoints: 0,
  totalConsumption: 0,
});
function getUserData() {
  axios.get("/api/web/user/getUserData").then((res) => {
    userData.value = res.data;
  });
}
const payLoading = ref(false);
//支付方式：alipay | wechat
const payType = ref<"alipay" | "wechat">("wechat");
const payTypeLabel = computed(() => (payType.value === "alipay" ? "支付宝" : "微信"));
//计算剩余积分
const balance = computed(() => {
  const points = userData.value?.totalPoints ?? 0;
  return Math.round(points * 100) / 100;
});
const orderData = ref({
  orderNumber: "",
  payImageUrl: "",
});
interface ComboData {
  id: number;
  money: number; //价格
  integral: number; //积分
  giveAway: number; //赠送
  describe: string; //描述
}
//套餐数据
const comboData = ref<ComboData[]>([]);
const loading = ref(true);
//获取数据
function getData() {
  loading.value = true;
  axios
    .get("/api/web/recharge/getRechargeData")
    .then((res) => {
      comboData.value = res.data;
      if (comboData.value.length > 0) {
        selectCombo.value = comboData.value[0].id;
      }
    })
    .finally(() => {
      loading.value = false;
    });
}
onMounted(() => {
  getUserData();
  getData();
});

function submiePay() {
  getUserData();
  getData();
}
//选中套餐
const selectCombo = ref<number>(1);
//自定义金额
const customAmount = ref<number | string>("");
//是否选中自定义
const isCustom = computed(() => selectCombo.value === -1);
//自定义金额弹窗
const customDialogVisible = ref(false);
const customDialogAmount = ref<number | string>("");
const dialogAmountNum = computed(() => Number(customDialogAmount.value) || 0);
const dialogPayPrice = computed(() => {
  if (dialogAmountNum.value <= 0) return 0;
  const discount = userData.value?.discount ?? 0;
  return round(multiply(dialogAmountNum.value, discount), 2);
});
//打开自定义金额弹窗
function openCustomDialog() {
  // 如果已有自定义金额，预填
  customDialogAmount.value = isCustom.value ? customAmount.value : "";
  customDialogVisible.value = true;
}
//确认自定义金额
function confirmCustomAmount() {
  const num = dialogAmountNum.value;
  if (!num || num <= 0) {
    MessagePlugin.warning("请输入有效的充值金额");
    return;
  }
  customAmount.value = num;
  selectCombo.value = -1;
  customDialogVisible.value = false;
}
//取消自定义金额
function cancelCustomAmount() {
  customDialogVisible.value = false;
  // 如果取消时之前没有设置过自定义金额，回到第一个套餐
  if (!isCustom.value) {
    selectCombo.value = comboData.value.length > 0 ? comboData.value[0].id : 1;
  }
}
//获取积分
const getPoints = computed(() => {
  const item = comboData.value.find((i) => i.id === selectCombo.value);
  return item?.integral ?? 0;
});
//获取原价
const getOriginalPrice = computed(() => {
  if (isCustom.value) {
    return Number(customAmount.value) || 0;
  }
  const item = comboData.value.find((i) => i.id === selectCombo.value);
  return item?.money ?? 0;
});
//实际支付价格
const getPayPrice = computed(() => {
  if (isCustom.value) {
    const money = Number(customAmount.value) || 0;
    const discount = userData.value?.discount ?? 0;
    return round(multiply(money, discount), 2);
  }
  const item = comboData.value.find((i) => i.id === selectCombo.value);
  return item?.money ?? 0;
});
const requireIdCard = inject<(cb: () => void) => void>("requireIdCard");

//支付
const visible = ref(false);
function payFn() {
  if (requireIdCard) {
    requireIdCard(doPayFn);
  } else {
    doPayFn();
  }
}
async function doPayFn() {
  try {
    payLoading.value = true;
    const payParams: Record<string, any> = {
      comboId: selectCombo.value,
      payType: payType.value,
    };
    // 自定义金额时传递自定义金额
    if (isCustom.value) {
      payParams.customMoney = Number(customAmount.value) || 0;
    }
    const { data } = await axios.post("/api/web/recharge/pay", payParams);
    if (data) {
      orderData.value = {
        payImageUrl: data.payUrl,
        orderNumber: data.orderNumber,
      };
      visible.value = true;
    }
  } catch (e) {
    window.$message.error((e as any)?.message ?? "下单失败");
  } finally {
    payLoading.value = false;
  }
}
//兑换
const redeemCode = ref("");
function exchangeFn() {
  axios
    .post("/api/web/recharge/exchange", { code: redeemCode.value })
    .then((res) => {
      MessagePlugin.success("兑换成功");
      getUserData();
      getData();
    })
    .catch((err) => {
      MessagePlugin.error(err.message);
    });
}
</script>

<style lang="scss" scoped>
.recharge {
  width: 100%;
  height: 100%;

  .head {
    height: 10%;
    padding: 24px;
    border-radius: 32px;
    margin-top: 1%;
    background-color: #ffffff;

    .info {
      .balanceText {
        font-size: 14px;
        font-weight: 400;
        color: #cb9125;
      }
    }

    .exchange {
      display: flex;
      align-items: center;
      gap: 5px;

      :deep(.customSearchInput .t-input) {
        width: 380px;
        height: 48px;
        border-radius: 24px;
        background-color: #f4f5f8;
        border: none;
        padding-right: 6px;
        padding-left: 21px;
      }

      .innerSearchBtn {
        background-color: #ffffff;
        border: none;
        color: #333;
        width: 80px;
        height: 36px;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
      }

      .clearBtn {
        height: 40px;
        padding: 0 24px;
        color: #999999;
        border-color: #e5e5e5;
      }

      .clearBtn:hover {
        color: #666;
        border-color: #ccc;
      }
    }
  }

  .data {
    height: 86%;
    margin-top: 10px;
    gap: 10px;

    .combo {
      width: 80%;
      height: 100%;
      background-color: #ffffff;
      border-radius: 32px;
      padding: 25px;

      .text {
        font-weight: 400;
        font-size: 18px;
      }

      .list {
        margin-top: 20px;
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 20px;
        max-height: calc(100% - 60px);
        overflow-y: auto;

        .item {
          width: 100%;
          height: 150px;
          border: 1px solid #e9e9e9;
          border-radius: 24px;
          padding: 10px;
          cursor: pointer;
          transition: border-color 0.2s;

          &.active {
            border-color: #e8a317;
            background: linear-gradient(to bottom, #feedce, #ffffff);

            .itemBox {

              .money,
              .integral .integralData,
              .integral .unit,
              .describe span {
                color: #6b3a00;
              }
            }
          }

          .itemBox {
            width: 90%;
            margin-left: 10px;

            .money {
              font-weight: 400;
              font-size: 16px;
            }

            .integral {
              .integralData {
                font-weight: 700;
                font-size: 32px;
              }

              .unit {
                font-weight: 500;
                font-size: 12px;
                margin-left: 5px;
              }
            }

            .describe {
              margin-top: 10px;
              font-weight: 300;
              font-size: 14px;
            }
          }

          .select {
            width: 10%;
            height: 100%;

            .radio {
              width: 22px;
              height: 22px;
              border-radius: 50%;
              border: 2px solid #d0d0d0;
              display: flex;
              align-items: center;
              justify-content: center;
              transition: all 0.2s;

              svg {
                width: 14px;
                height: 14px;
              }

              &.checked {
                background-color: #e8a317;
                border-color: #e8a317;
              }
            }
          }
        }

        // 自定义充值卡片
        .customItem {
          border-style: dashed;

          &.active {
            .itemBox {
              .integral .customLabel {
                color: #6b3a00;
              }
            }
          }

          .itemBox {
            .integral .customLabel {
              font-weight: 700;
              font-size: 32px;
              color: #999;
            }
          }
        }
      }

      // 自定义金额输入区域
      .customDialogBody {
        padding: 8px 0;

        .customDialogLabel {
          font-weight: 400;
          font-size: 14px;
          color: #666;
          margin-bottom: 16px;
        }

        .customDialogTip {
          margin-top: 16px;
          font-size: 13px;
          color: #999;
          text-align: right;

          .dialogPayPrice {
            font-style: normal;
            font-weight: 700;
            font-size: 16px;
            color: #cb9125;
          }
        }
      }
    }

    .pay {
      width: 20%;
      height: 100%;
      background-color: #ffffff;
      border-radius: 32px;
      padding: 25px;

      .payInfo {
        font-weight: 500;
        font-size: 18px;
      }

      .integral {
        margin-top: 20px;

        .text {
          font-weight: 300;
          font-size: 14px;
        }

        .number {
          font-weight: 500;
          font-size: 14px;
        }
      }

      .originalPrice {
        margin-top: 20px;

        .text {
          font-weight: 300;
          font-size: 14px;
        }

        .number {
          font-weight: 500;
          font-size: 14px;
        }
      }

      .discount {
        margin-top: 20px;

        .text {
          font-weight: 300;
          font-size: 14px;
        }

        .number {
          font-weight: 500;
          font-size: 14px;
          color: #fd4949;
        }
      }

      .payPrice {
        border-top: 1px solid #e6e6e6;
        margin-top: 20px;

        .text {
          font-weight: 300;
          font-size: 14px;
        }

        .number {
          font-weight: 500;
          font-weight: 700;
          background-image: linear-gradient(90deg, #b38019 0%, #cb911c 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          font-size: 24px;

          .icon {
            font-size: 18px;
          }

          .money {
            font-size: 32px;
          }
        }
      }

      .payMethod {
        margin-top: 20px;

        .payMethodLabel {
          font-weight: 300;
          font-size: 14px;
          display: block;
          margin-bottom: 10px;
        }

        .payMethodOptions {
          display: flex;
          gap: 10px;

          .payMethodItem {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            padding: 10px 12px;
            border: 1.5px solid #e9e9e9;
            border-radius: 12px;
            cursor: pointer;
            font-size: 13px;
            font-weight: 500;
            color: #666;
            transition: all 0.2s;

            .payIcon {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 20px;
              height: 20px;
              border-radius: 4px;
              font-size: 12px;
              font-weight: 700;
              color: #fff;
            }

            .aliPayIcon {
              background: #1677ff;
            }

            .wechatPayIcon {
              background: #07c160;
            }

            &.active {
              border-color: #e8a317;
              background: #fffdf5;
              color: #6b3a00;

              .payIcon {
                opacity: 1;
              }
            }
          }
        }
      }

      .payBtn {
        width: 100%;
        margin-top: 10px;
      }
    }
  }
}

.customDialogInput {
  width: 100% !important;

  .dialogUnitText {
    font-weight: 400;
    font-size: 14px;
    color: #999;
    padding-right: 8px;
  }
}
</style>
