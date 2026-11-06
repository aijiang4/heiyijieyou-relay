<template>
  <div class="console">
    <div class="menu fc jb ac" :class="{ shrink: shrink }">
      <div class="logoBox fc ac">
        <t-button class="userBtn" variant="outline" shape="round" size="large">
          <template #icon>
            <img :src="logo" class="brandLogo" alt="何以解忧API" />
          </template>
            <span v-if="!shrink" class="logoText">何以解忧API</span>
        </t-button>
      </div>
      <div class="btnBox fc ac c">
        <t-tooltip v-for="menu in btnList" :key="menu.path" :content="menu.name" placement="right" :show-arrow="true">
          <t-button
            class="btn"
            :class="{ active: $route.path === menu.path }"
            variant="outline"
            shape="round"
            size="large"
            @click="handleMenuClick(menu)">
            <template #icon>
              <img :src="menu.icon" class="icon" :class="{ 'icon-active': $route.path === menu.path }" style="width: 18px; height: 18px" />
            </template>
            <span v-if="!shrink" class="btnLabel">{{ menu.name }}</span>
          </t-button>
        </t-tooltip>
      </div>
      <div class="otherBox fc ac c">
        <t-tooltip content="系统公告" placement="right">
          <t-button class="userBtn" variant="outline" shape="round" size="large" @click="openNoticeDialog">
            <template #icon>
              <i-announcement class="icon" />
            </template>
            <span v-if="!shrink" class="btnLabel">系统公告</span>
          </t-button>
        </t-tooltip>
        <t-tooltip content="个人中心" placement="right">
          <t-button class="userBtn" variant="outline" shape="circle" size="large" @click="userDialogVisible = true">
            <template #icon>
              <i-user class="icon" />
            </template>
            <span v-if="!shrink" class="btnLabel">个人中心</span>
          </t-button>
        </t-tooltip>
        <t-button class="shrinkBtn" variant="outline" shape="circle" size="large" @click="shrink = !shrink">
          <template #icon>
            <i-left v-if="!shrink" />
            <i-right v-else />
          </template>
          <span v-if="!shrink" class="btnLabel">收起边栏</span>
        </t-button>
      </div>
    </div>
    <div class="viewBox">
      <div class="view">
        <router-view />
      </div>
      <notice v-model="noticeVisible" v-model:today-no-more="noticeTodayNoMore" :notices="noticeList" @close="handleNoticeClose" />
      <userDialog v-model="userDialogVisible" />
    </div>
  </div>

  <t-dialog
    v-model:visible="idCardDialogVisible"
    header="完善身份信息"
    :cancel-btn="null"
    :footer="false"
    width="420px"
    @close="handleIdCardDialogClose">
    <div style="padding: 8px 0 4px">
      <p style="color: var(--td-text-color-secondary); margin: 0 0 20px; font-size: 14px; line-height: 1.6">
        {{ idCardDialogBlocking ? "使用充值功能需要填写身份证号，请完善后继续。" : "为确保平台合规使用，请填写您的身份证号。" }}
      </p>
      <t-form :data="idCardFormData" :rules="idCardRules" @submit="onIdCardSubmit" labelWidth="0">
        <t-form-item name="realName">
          <t-input v-model="idCardFormData.realName" placeholder="请输入真实姓名" size="large">
            <template #prefixIcon>
              <i-user />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item name="idCard">
          <t-input v-model="idCardFormData.idCard" placeholder="请输入身份证号" size="large">
            <template #prefixIcon>
              <i-id-card-h />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item>
          <t-button theme="primary" type="submit" block size="large" :loading="idCardSubmitting">确认提交</t-button>
        </t-form-item>
      </t-form>
    </div>
  </t-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, provide } from "vue";
import { useRouter } from "vue-router";
import dayjs from "dayjs";
import integral from "@/assets/menu/atom.svg";
import model from "@/assets/menu/layout-panel-left.svg";
import operationLog from "@/assets/menu/file-text.svg";
import topUp from "@/assets/menu/wallet.svg";
import order from "@/assets/menu/clipboard-list.svg";
import receipt from "@/assets/home/ticket.svg";
import consume from "@/assets/menu/search.svg";
import help from "@/assets/menu/circle-alert.svg";
import keyIcon from "@/assets/menu/key.svg";
import documentIcon from "@/assets/menu/document.svg";
import logo from "@/assets/logo.svg";
import notice from "@/pages/notice.vue";
import userDialog from "@/views/user/index.vue";
import axios from "@/utils/axios";
import userstore from "@/stores/user";
const router = useRouter();
const userStore = userstore();
const shrink = ref(false);
const noticeVisible = ref(false);
const noticeTodayNoMore = ref(false);
const userDialogVisible = ref(false);

const btnList: { name: string; icon: string; path: string; url?: string }[] = [
  {
    name: "余额预览",
    icon: integral,
    path: "/console/preview",
  },
  {
    name: "模型大全",
    icon: model,
    path: "/console/modelList",
  },
  {
    name: "充值中心",
    icon: topUp,
    path: "/console/recharge",
  },
  {
    name: "管理Key",
    icon: keyIcon,
    path: "/console/apiKey",
  },
  {
    name: "订单列表",
    icon: order,
    path: "/console/order",
  },
  {
    name: "发票管理",
    icon: receipt,
    path: "/console/receipt",
  },
  {
    name: "消耗查询",
    icon: consume,
    path: "/console/query",
  },
  {
    name: "操作日志",
    icon: operationLog,
    path: "/console/operationLog",
  },
  {
    name: "帮助中心",
    icon: help,
    path: "/console/helper",
  },
  {
    name: "在线文档",
    icon: documentIcon,
    path: "/console/document",
    url: "https://s.apifox.cn/d4e4c521-ca1e-4bdd-bc75-d004a5c83249",
  },
];
function handleMenuClick(menu: (typeof btnList)[number]) {
  if (menu.url) {
    window.open(menu.url, "_blank");
  } else {
    router.push(menu.path);
    getNotice();
  }
}
const noticeList = ref<
  {
    id: number;
    content: string;
    createTime: string;
  }[]
>([]);

function getTodayKey() {
  return dayjs().format("YYYY-MM-DD");
}

function getNoticeSignature(
  notices: {
    id: number;
    content: string;
    createTime: string;
  }[],
) {
  return JSON.stringify(
    notices.map((item) => ({
      id: item.id,
      content: item.content,
      createTime: item.createTime,
    })),
  );
}

async function getNotice() {
  const res = await axios.post("/api/web/announcement/getLatestAnnouncement");
  const latestNotices = res.data || [];
  const latestSignature = getNoticeSignature(latestNotices);
  const previousSignature = userStore.noticeCompareSignature;
  const isChanged = latestSignature !== previousSignature;
  const skipTodayMatched = userStore.noticeSkipToday.date === getTodayKey() && userStore.noticeSkipToday.signature === latestSignature;

  noticeList.value = latestNotices;

  if (!latestNotices.length) {
    noticeVisible.value = false;
    userStore.noticeCompareSignature = latestSignature;
    return;
  }

  if (isChanged) {
    userStore.noticeDismissedInSession = false;
    noticeTodayNoMore.value = false;
    noticeVisible.value = true;
  } else if (!skipTodayMatched && !userStore.noticeDismissedInSession) {
    noticeTodayNoMore.value = false;
    noticeVisible.value = true;
  } else {
    noticeVisible.value = false;
  }

  userStore.noticeCompareSignature = latestSignature;
}

async function openNoticeDialog() {
  const res = await axios.post("/api/web/announcement/getLatestAnnouncement");
  noticeList.value = res.data || [];
  noticeTodayNoMore.value = false;
  noticeVisible.value = true;
}

function handleNoticeClose(todayNoMore: boolean) {
  const latestSignature = getNoticeSignature(noticeList.value);
  if (!latestSignature) {
    return;
  }

  if (todayNoMore) {
    userStore.noticeSkipToday = {
      date: getTodayKey(),
      signature: latestSignature,
    };
    userStore.noticeDismissedInSession = false;
  } else {
    userStore.noticeDismissedInSession = true;
  }
}

const idCardDialogVisible = ref(false);
const idCardDialogBlocking = ref(false);
const idCardSubmitting = ref(false);
const idCardFormData = reactive({ realName: "", idCard: "" });
const idCardRules: any = {
  realName: [{ required: true, message: "请输入真实姓名", trigger: "blur" }],
  idCard: [{ required: true, message: "请输入身份证号", trigger: "blur" }],
};
const userHasIdCard = ref(true);
const pendingCallback = ref<(() => void) | null>(null);

function requireIdCard(callback: () => void) {
  if (userHasIdCard.value) {
    callback();
    return;
  }
  idCardFormData.realName = "";
  idCardFormData.idCard = "";
  pendingCallback.value = callback;
  idCardDialogVisible.value = true;
}

function handleIdCardDialogClose() {
  pendingCallback.value = null;
  idCardDialogBlocking.value = false;
}

provide("requireIdCard", requireIdCard);

async function checkIdCard() {
  try {
    const res = await axios.get("/api/web/user/getUserData");
    userHasIdCard.value = !!res.data?.idCard;
  } catch {
    // silently fail, don't block on error
  }
}

async function onIdCardSubmit({ validateResult }: any) {
  if (validateResult !== true) return;
  if (!/^\d{17}[\dXx]$/.test(idCardFormData.idCard)) {
    MessagePlugin.error("身份证号输入有误，请检查后重新输入");
    return;
  }
  idCardSubmitting.value = true;
  try {
    await axios.post("/api/web/user/updateIdCard", { realName: idCardFormData.realName, idCard: idCardFormData.idCard });
    MessagePlugin.success("身份信息提交成功");
    userHasIdCard.value = true;
    idCardDialogVisible.value = false;
    idCardDialogBlocking.value = false;
    if (pendingCallback.value) {
      pendingCallback.value();
      pendingCallback.value = null;
    }
  } catch {
    MessagePlugin.error("身份证号输入有误，请检查后重新输入");
  } finally {
    idCardSubmitting.value = false;
  }
}

onMounted(() => {
  getNotice();
  checkIdCard();
});
</script>

<style lang="scss" scoped>
.console {
  display: flex;
  height: 100vh;
  .menu {
    width: 140px;
    padding: 16px 10px 20px;
    transition: width 0.25s ease;
    overflow: hidden;
    flex-shrink: 0;
    flex-direction: column;
    justify-content: space-between;
    align-items: stretch;
    &.shrink {
      width: 60px;
      .btn,
      .userBtn,
      .shrinkBtn {
        width: 40px !important;
        min-width: 40px !important;
        padding: 0 !important;
        justify-content: center;
      }
    }

    .logoBox {
      display: flex;
      justify-content: center;
      margin-bottom: 8px;
      .userBtn {
        width: 100%;
        overflow: hidden;
        .brandLogo {
          width: 22px;
          height: 22px;
          display: block;
        }
        .logoText {
          font-size: 15px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-left: 5px;
        }
      }
    }

    .btnBox {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 20px;
      overflow: hidden;
      .btn {
        width: 100%;
        overflow: hidden;
        transition: all 0.2s;
        &.active {
          color: #ffffff;
          background: #000;
        }

        .icon {
          flex-shrink: 0;
          filter: brightness(0);
          &.icon-active {
            filter: brightness(0) invert(1);
          }
        }

        .btnLabel {
          flex: 1;
          text-align: left;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 13px;
          margin-left: 5px;
          font-weight: 400;
        }
      }
    }

    .otherBox {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
      padding-top: 12px;

      .userBtn,
      .shrinkBtn {
        width: 100%;
        overflow: hidden;

        .btnLabel {
          flex: 1;
          text-align: left;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 13px;
          margin-left: 5px;
        }
      }
    }
  }

  .viewBox {
    flex: 1;
    min-width: 0;
    height: 100vh;

    .view {
      height: 100%;
      overflow: hidden;
    }
  }
}
</style>
