<template>
  <div class="loginContainer">
    <div class="loginLeft">
      <div class="loginHeader">
        <img class="loginLogo" :src="logo" alt="何以解忧API" />
        <h1 class="loginTitle">
          登录到
          <br />
          何以解忧 API 管理后台
        </h1>
      </div>
      <t-form ref="loginForm" :data="formData" :rules="formRules" @submit="onSubmit" class="loginForm" labelWidth="0">
        <t-form-item name="account">
          <t-input v-model="formData.account" placeholder="请输入账号" size="large">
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
          <t-checkbox v-model="rememberMe">记住密码</t-checkbox>
        </t-form-item>
        <t-form-item>
          <t-button theme="primary" type="submit" block size="large">登录</t-button>
        </t-form-item>
      </t-form>
      <p class="loginCopyright">Copyright @ 2025-2026 何以解忧API. All Rights Reserved</p>
    </div>
    <div class="loginRight"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import type { FormRules, SubmitContext } from "tdesign-vue-next";
import { MessagePlugin } from "tdesign-vue-next";
import { useRouter, useRoute } from "vue-router";
import axios from "@/utils/axios";
import logo from "@/assets/logo.svg";
import useUserStore from "@/stores/user";

const router = useRouter();
const userStore = useUserStore();

onMounted(() => {
  rememberMe.value = !!localStorage.getItem("token");
});

const formData = reactive({
  account: "",
  password: "",
});

const rememberMe = ref(false);

const formRules: FormRules = {
  account: [{ required: true, message: "请输入账号", trigger: "blur" }],
  password: [{ required: true, message: "请输入密码", trigger: "blur" }],
};

async function onSubmit({ validateResult }: SubmitContext) {
  if (validateResult !== true) return;
  try {
    const { data } = await axios.post("/other/login", {
      username: formData.account,
      password: formData.password,
    });

    userStore.token = data.token;
    if (rememberMe.value) {
      localStorage.setItem("token", data.token);
      sessionStorage.removeItem("token");
    } else {
      sessionStorage.setItem("token", data.token);
      localStorage.removeItem("token");
    }
    MessagePlugin.success("登录成功");
    await router.replace("/home");
  } catch (err: any) {
    const errorMessage = err?.message || "登录失败，请稍后重试";

    if (errorMessage.includes("用户名") || errorMessage.includes("密码")) {
      MessagePlugin.error("账号或密码错误");
    } else {
      MessagePlugin.error(err?.message || "登录失败，请稍后重试");
    }
  }
}

</script>

<style lang="scss" scoped>
.loginContainer {
  display: flex;
  height: 100vh;
  width: 100%;

  .loginLeft {
    background-color: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(20px);
    position: relative;
    flex: 0 0 480px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 80px;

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

      :deep(.t-form__item) {
        margin-bottom: 24px;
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
