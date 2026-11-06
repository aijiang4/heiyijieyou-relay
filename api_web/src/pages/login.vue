<template>
  <div class="loginContainer">
    <div class="loginLeft">
      <div class="loginHeader">
        <img class="loginLogo" :src="logo" alt="何以解忧API" />
        <h1 class="loginTitle">
          {{ activeTab === "login" ? "登录到" : "注册" }}
          <br />
          何以解忧API
          <br />
          AI 接口中转平台
        </h1>
      </div>
      <div class="tabBar">
        <span :class="['tabItem', { active: activeTab === 'login' }]" @click="activeTab = 'login'">登录</span>
        <span :class="['tabItem', { active: activeTab === 'register' }]" @click="activeTab = 'register'">注册</span>
      </div>
      <t-form v-show="activeTab === 'login'" ref="loginForm" :data="formData" :rules="formRules" @submit="onSubmit"
        class="loginForm" labelWidth="0">
        <t-form-item name="account">
          <t-input v-model="formData.account" placeholder="请输入手机号/邮箱" size="large">
            <template #prefixIcon>
              <i-user />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item name="password">
          <t-input v-model="formData.password" type="password" placeholder="请输入密码" size="large">
            <template #prefixIcon>
              <i-lock />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item>
          <div class="btn jb ac">
            <t-checkbox v-model="rememberMe">记住账号</t-checkbox>
            <div class="migrate" @click="forgotPasswordShow = true">
              <span>忘记密码</span>
            </div>
          </div>
        </t-form-item>
        <t-form-item>
          <t-button theme="primary" type="submit" block size="large">登录</t-button>
        </t-form-item>
      </t-form>
      <t-form v-show="activeTab === 'register'" ref="registerForm" :data="registerData" :rules="registerRules"
        @submit="onRegister" class="loginForm" labelWidth="0">
        <t-form-item name="phone">
          <t-input v-model="registerData.phone" placeholder="请输入手机号码" size="large">
            <template #prefixIcon>
              <i-phone />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item name="username">
          <t-input v-model="registerData.username" placeholder="请输入昵称" size="large">
            <template #prefixIcon>
              <i-user />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item name="password">
          <t-input v-model="registerData.password" type="password" placeholder="请输入密码" size="large">
            <template #prefixIcon>
              <i-lock />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item name="confirmPassword">
          <t-input v-model="registerData.confirmPassword" type="password" placeholder="请再次输入密码" size="large">
            <template #prefixIcon>
              <i-lock />
            </template>
          </t-input>
        </t-form-item>
        <t-form-item>
          <t-button theme="primary" type="submit" block size="large">注册</t-button>
        </t-form-item>
      </t-form>
      <p class="loginCopyright">Copyright @ 2025-2026 何以解忧API. All Rights Reserved</p>
    </div>
    <div class="loginRight"></div>

    <t-dialog v-model:visible="forgotPasswordShow" header="忘记密码" :footer="false" width="440px" @close="onForgotDialogClose">
      <t-form ref="forgotForm" :data="forgotData" :rules="forgotRules" @submit="onForgotSubmit" labelWidth="0" style="padding: 8px 0">
        <t-form-item name="phone">
          <t-input v-model="forgotData.phone" placeholder="请输入手机号" size="large">
            <template #prefixIcon><i-phone /></template>
          </t-input>
        </t-form-item>
        <t-form-item name="newPassword">
          <t-input v-model="forgotData.newPassword" type="password" placeholder="请输入新密码" size="large">
            <template #prefixIcon><i-lock /></template>
          </t-input>
        </t-form-item>
        <t-form-item name="confirmPassword">
          <t-input v-model="forgotData.confirmPassword" type="password" placeholder="请再次输入新密码" size="large">
            <template #prefixIcon><i-lock /></template>
          </t-input>
        </t-form-item>
        <t-form-item>
          <t-button theme="primary" type="submit" block size="large" :loading="forgotLoading">重置密码</t-button>
        </t-form-item>
      </t-form>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import axios from "@/utils/axios";
import logo from "@/assets/logo.svg";
import { ref, reactive, onMounted } from "vue";
import { storeToRefs } from "pinia";
import type { FormRules, SubmitContext, FormInstanceFunctions } from "tdesign-vue-next";
import { MessagePlugin } from "tdesign-vue-next";
import userstore from "@/stores/user";
const { token, userInfo } = storeToRefs(userstore());
const activeTab = ref<"login" | "register">("login");
const formData = reactive({
  account: localStorage.getItem("savedAccount") ?? "",
  password: localStorage.getItem("savedPassword") ?? "",
});
const router = useRouter();
const rememberMe = ref(localStorage.getItem("rememberMe") === "true");
const formRules: FormRules = {
  account: [{ required: true, message: "请输入账号", trigger: "blur" }],
  password: [{ required: true, message: "请输入密码", trigger: "blur" }],
};

onMounted(() => {
  if (token.value) {
    router.push("/console/preview");
  }
});
function onSubmit({ validateResult }: SubmitContext) {
  if (validateResult === true) {
    axios
      .post("/api/user/login", {
        userName: formData.account,
        password: formData.password,
      })
      .then(({ data }) => {
        if (rememberMe.value) {
          localStorage.setItem("token", data.token);
          localStorage.setItem("rememberMe", "true");
          localStorage.setItem("savedAccount", formData.account);
          localStorage.setItem("savedPassword", formData.password);
        } else {
          sessionStorage.setItem("token", data.token);
          localStorage.removeItem("rememberMe");
          localStorage.removeItem("savedAccount");
          localStorage.removeItem("savedPassword");
        }
        token.value = data.token;
        userInfo.value.info = data.info;
        MessagePlugin.success("登录成功");
        router.push("/console/preview");
      })
      .catch((err) => {
        MessagePlugin.error(err?.message ?? "登录失败");
      });
  }
}
const registerData = ref({
  phone: "",
  username: "",
  password: "",
  confirmPassword: "",
});

const registerRules: any = {
  phone: [
    { required: true, message: "请输入手机号码", trigger: "blur" },
    { pattern: /^1[3-9]\d{9}$/, message: "请输入正确的手机号码", trigger: "blur" },
  ],
  username: [
    { required: true, message: "请输入用户名", trigger: "blur" },
    { min: 2, max: 20, message: "用户名长度为 2-20 个字符", trigger: "blur" },
  ],
  password: [
    { required: true, message: "请输入密码", trigger: "blur" },
    { min: 6, message: "密码至少 6 位", trigger: "blur" },
  ],
  confirmPassword: [
    { required: true, message: "请再次输入密码", trigger: "blur" },
    {
      validator: (val: string) => {
        if (val !== registerData.value.password) {
          return { result: false, message: "两次输入的密码不一致", type: "error" as const };
        }
        return { result: true, type: "success" as const };
      },
      trigger: "blur",
    },
  ],
};

function onRegister({ validateResult }: SubmitContext) {
  if (validateResult === true) {
    axios
      .post("/api/user/register", {
        phone: registerData.value.phone,
        userName: registerData.value.username,
        password: registerData.value.password,
      })
      .then(() => {
        MessagePlugin.success("注册成功，请登录");
        activeTab.value = "login";
      })
      .catch((err: any) => {
        MessagePlugin.error(err?.message ?? "注册失败");
      });
  }
}
// 忘记密码
const forgotPasswordShow = ref(false);
const forgotLoading = ref(false);
const forgotForm = ref<FormInstanceFunctions>();
const forgotData = ref({
  phone: "",
  newPassword: "",
  confirmPassword: "",
});
const forgotRules: any = {
  phone: [
    { required: true, message: "请输入手机号码", trigger: "blur" },
    { pattern: /^1[3-9]\d{9}$/, message: "请输入正确的手机号码", trigger: "blur" },
  ],
  newPassword: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 6, message: "密码至少 6 位", trigger: "blur" },
  ],
  confirmPassword: [
    { required: true, message: "请再次输入新密码", trigger: "blur" },
    {
      validator: (val: string) => {
        if (val !== forgotData.value.newPassword) {
          return { result: false, message: "两次输入的密码不一致", type: "error" as const };
        }
        return { result: true, type: "success" as const };
      },
      trigger: "blur",
    },
  ],
};
function onForgotDialogClose() {
  forgotData.value = { phone: "", newPassword: "", confirmPassword: "" };
  forgotForm.value?.reset();
}
function onForgotSubmit({ validateResult }: SubmitContext) {
  if (validateResult === true) {
    forgotLoading.value = true;
    axios
      .post("/api/user/forgotPassword", {
        phone: forgotData.value.phone,
        newPassword: forgotData.value.newPassword,
        confirmPassword: forgotData.value.confirmPassword,
      })
      .then(() => {
        MessagePlugin.success("密码重置成功，请重新登录");
        forgotPasswordShow.value = false;
        onForgotDialogClose();
      })
      .catch((err: any) => {
        MessagePlugin.error(err?.message ?? "密码重置失败");
      })
      .finally(() => {
        forgotLoading.value = false;
      });
  }
}
</script>

<style lang="scss" scoped>
.loginContainer {
  display: flex;
  height: 100vh;
  width: 100%;
  overflow: hidden;

  .loginLeft {
    background-color: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(20px);
    position: relative;
    flex: 0 0 480px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 80px;
    overflow-y: auto;
    scrollbar-gutter: stable;

    .loginHeader {
      margin-bottom: 40px;

      .loginLogo {
        width: 56px;
        height: 56px;
        display: block;
        margin-bottom: 20px;
      }

      .loginTitle {
        font-size: 36px;
        font-weight: 700;
        line-height: 1.4;
        margin: 0 0 8px;
        color: var(--td-text-color-primary);
      }
    }

    .loginForm {
      width: 100%;
      height: 420px;

      :deep(.t-form__item) {
        margin-bottom: 24px;
      }

      .btn {
        width: 100%;

        .migrate {
          font-size: 13px;
          cursor: pointer;
        }
      }
    }

    .tabBar {
      display: flex;
      gap: 24px;
      margin-bottom: 28px;

      .tabItem {
        font-size: 16px;
        font-weight: 500;
        color: var(--td-text-color-secondary);
        cursor: pointer;
        padding-bottom: 6px;
        border-bottom: 2px solid transparent;
        transition:
          color 0.2s,
          border-color 0.2s;

        &.active {
          color: var(--td-brand-color);
          border-bottom-color: var(--td-brand-color);
        }

        &:hover:not(.active) {
          color: var(--td-text-color-primary);
        }
      }
    }

    .loginCopyright {
      position: absolute;
      bottom: 32px;
      left: 80px;
      color: var(--td-text-color-placeholder);
      font-size: 12px;
      margin: 0;
    }
  }

  .loginRight {
    flex: 1;
    background-image: url("@/assets/bg.png");
    background-size: cover;
  }
}
</style>
