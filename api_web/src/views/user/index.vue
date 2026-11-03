<template>
  <t-dialog v-model:visible="visible" header="个人中心" width="420px" :footer="false" attach="body">
    <t-loading :loading="loading" size="small" style="min-height: 160px">
      <div class="userCenter">
        <div class="profileSection">
          <div class="avatar">
            <span class="avatarLetter">{{ firstChar }}</span>
          </div>
          <div class="profileInfo">
            <div class="nickNameRow">
              <template v-if="!editingName">
                <span class="nickName">{{ userData.userName }}</span>
                <t-button variant="text" shape="circle" size="small" @click="startEditName">
                  <template #icon><i-write theme="outline" size="14" /></template>
                </t-button>
              </template>
              <template v-else>
                <t-input v-model="editNameValue" size="small" style="width: 150px" @keyup.enter="saveNickname" />
                <t-button variant="text" shape="circle" size="small" :loading="savingName" @click="saveNickname">
                  <template #icon><i-check-one theme="outline" size="14" /></template>
                </t-button>
                <t-button variant="text" shape="circle" size="small" @click="cancelEditName">
                  <template #icon><i-close-one theme="outline" size="14" /></template>
                </t-button>
              </template>
            </div>
            <div class="phoneRow">
              <span class="phoneLabel">登录账号：</span>
              <span class="phoneValue">{{ userData.phone }}</span>
              <i-copy theme="outline" class="copyIcon" size="14" @click="copyFn(userData.phone)" />
            </div>
          </div>
        </div>
        <t-divider style="margin: 8px 0" />
        <div class="actionList">
          <div class="actionItem" @click="changePasswordVisible = true">
            <div class="actionIcon">
              <i-lock theme="outline" size="18" />
            </div>
            <span class="actionLabel">修改密码</span>
            <i-right theme="outline" size="16" class="actionArrow" />
          </div>
          <div class="actionItem dangerItem" @click="logoutFn">
            <div class="actionIcon dangerIcon">
              <i-logout theme="outline" size="18" />
            </div>
            <span class="actionLabel">退出登录</span>
            <i-right theme="outline" size="16" class="actionArrow" />
          </div>
        </div>
      </div>
    </t-loading>
  </t-dialog>
  <changePassword v-model="changePasswordVisible" />
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import axios from "@/utils/axios";
import changePassword from "./components/changePassword.vue";
import { MessagePlugin } from "tdesign-vue-next";
import userstore from "@/stores/user";

interface Props {
  modelValue: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits(["update:modelValue"]);

const visible = ref(props.modelValue);

watch(
  () => props.modelValue,
  (val) => {
    visible.value = val;
    if (val) getUserData();
  }
);
watch(visible, (val) => emit("update:modelValue", val));

const { token } = storeToRefs(userstore());

const userData = ref({
  userName: "",
  phone: "",
  totalPoints: 0,
  totalConsumption: 0,
});
const loading = ref(false);
const changePasswordVisible = ref(false);
const editingName = ref(false);
const editNameValue = ref("");
const savingName = ref(false);

const firstChar = computed(() => {
  const name = userData.value.userName;
  return name ? name.charAt(0).toUpperCase() : "U";
});

function getUserData() {
  loading.value = true;
  axios
    .get("/api/web/user/getUserData")
    .then((res) => {
      userData.value = res.data;
    })
    .finally(() => {
      loading.value = false;
    });
}

function startEditName() {
  editNameValue.value = userData.value.userName;
  editingName.value = true;
}

function cancelEditName() {
  editingName.value = false;
}

async function saveNickname() {
  const name = editNameValue.value.trim();
  if (!name) return MessagePlugin.warning("昵称不能为空");
  savingName.value = true;
  try {
    await axios.post("/api/web/user/updateUserName", { userName: name });
    userData.value.userName = name;
    MessagePlugin.success("昵称修改成功");
    editingName.value = false;
  } catch (err: any) {
    MessagePlugin.error(err?.message || "修改失败");
  } finally {
    savingName.value = false;
  }
}

const router = useRouter();

function logoutFn() {
  token.value = null;
  const rememberMe = localStorage.getItem("rememberMe");
  const savedAccount = localStorage.getItem("savedAccount");
  const savedPassword = localStorage.getItem("savedPassword");
  localStorage.clear();
  sessionStorage.clear();
  if (rememberMe) localStorage.setItem("rememberMe", rememberMe);
  if (savedAccount) localStorage.setItem("savedAccount", savedAccount);
  if (savedPassword) localStorage.setItem("savedPassword", savedPassword);
  router.push("/login");
}

function copyFn(value: string) {
  navigator.clipboard
    .writeText(value)
    .then(() => MessagePlugin.success("复制成功"))
    .catch(() => MessagePlugin.error("复制失败"));
}
</script>

<style lang="scss" scoped>
.userCenter {
  padding: 4px 0 8px;

  .profileSection {
    display: flex;
    align-items: center;
    padding: 8px 0 16px;
    gap: 16px;

    .avatar {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;

      .avatarLetter {
        color: #fff;
        font-size: 24px;
        font-weight: 600;
      }
    }

    .profileInfo {
      flex: 1;
      min-width: 0;

      .nickNameRow {
        display: flex;
        align-items: center;
        gap: 2px;
        margin-bottom: 8px;

        .nickName {
          font-size: 16px;
          font-weight: 600;
          color: #333;
        }
      }

      .phoneRow {
        display: flex;
        align-items: center;
        gap: 2px;

        .phoneLabel {
          font-size: 13px;
          color: #999;
        }

        .phoneValue {
          font-size: 13px;
          color: #555;
        }

        .copyIcon {
          cursor: pointer;
          color: #999;
          margin-left: 4px;
          transition: color 0.2s;

          &:hover {
            color: #333;
          }
        }
      }
    }
  }

  .actionList {
    .actionItem {
      display: flex;
      align-items: center;
      padding: 12px 8px;
      cursor: pointer;
      border-radius: 10px;
      transition: background-color 0.2s;

      &:hover {
        background-color: #f8f9fc;
      }

      &.dangerItem:hover {
        background-color: #fff1f0;

        .actionIcon {
          background-color: #ffe7e7;
        }

        .actionLabel {
          color: #e34d59;
        }
      }

      .actionIcon {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background-color: #f5f6f9;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-right: 12px;
        flex-shrink: 0;
        transition: background-color 0.2s;
      }

      .actionLabel {
        flex: 1;
        font-size: 14px;
        color: #333;
        font-weight: 400;
        transition: color 0.2s;
      }

      .actionArrow {
        color: #ccc;
      }
    }
  }
}
</style>
