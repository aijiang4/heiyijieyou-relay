<template>
  <div class="migrate">
    <t-dialog
      theme="warning"
      header="积分数据迁移(仅支持newApi平台老用户)"
      :visible.sync="migrateShow"
      :cancelBtn="null"
      width="25%"
      :footer="false"
      :closeBtn="false"
      :closeOnOverlayClick="true"
      @overlay-click="cancel">
      <div class="data">
        <div class="firstStep" v-if="step == 'To1'">
          <t-form :data="mailData" labelAlign="top" :labelWidth="100">
            <t-form-item name="mail">
              <template #label><span>邮箱</span></template>
              <t-input v-model="mailData.mail" placeholder="请输入邮箱地址">
                <template #suffix>
                  <t-button
                    class="codeBtn"
                    theme="default"
                    variant="outline"
                    size="small"
                    :disabled="codeCooling || getCodeLoading"
                    :loading="getCodeLoading"
                    @click="handleGetCode">
                    {{ codeCooling ? `${countdown}s 后重发` : "获取验证码" }}
                  </t-button>
                </template>
              </t-input>
            </t-form-item>
            <t-form-item name="verificationCode">
              <template #label><span class="labelText">验证码</span></template>
              <t-input clearable v-model="mailData.code" placeholder="请输入验证码" />
            </t-form-item>
          </t-form>
        </div>
        <div class="nextStep" v-else>
          <t-form ref="registerForm" :data="registerData" :rules="registerRules" class="loginForm" labelWidth="0">
            <t-form-item name="phone">
              <t-input v-model="registerData.phone" placeholder="请输入手机号码" size="large">
                <template #prefixIcon>
                  <i-phone />
                </template>
              </t-input>
            </t-form-item>
            <t-form-item name="username">
              <t-input v-model="registerData.username" placeholder="请输入用户名" size="large">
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
          </t-form>
        </div>
      </div>
      <div class="btn f">
        <t-button theme="default" variant="outline" @click="cancel" v-if="step == 'To1'">取消</t-button>
        <t-button theme="primary" variant="base" @click="nextStep" v-if="step == 'To1'">下一步</t-button>
        <t-button theme="default" variant="outline" @click="previousStep" v-if="step == 'To2'">上一步</t-button>
        <t-button theme="primary" variant="base" @click="keep" :loading="confirmLoading" v-if="step == 'To2'">确定</t-button>
      </div>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import axios from "@/utils/axios";
const migrateShow = defineModel<boolean>();
const codeCooling = ref(false);
const getCodeLoading = ref(false);
const confirmLoading = ref(false);
// 验证码倒计时
const countdown = ref();
//邮箱验证
const mailData = ref({
  mail: "",
  code: "",
});
let timer: ReturnType<typeof setInterval> | null = null;
function handleGetCode() {
  if (getCodeLoading.value) return;
  if (!mailData.value.mail) {
    MessagePlugin.warning("请先输入邮箱地址");
    return;
  }
  const emailReg = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailReg.test(mailData.value.mail)) {
    MessagePlugin.warning("请输入正确的邮箱格式");
    return;
  }
  getCodeLoading.value = true;
  axios
    .post("/migrate/sendEmail", { email: mailData.value.mail })
    .then((res: any) => {
      countdown.value = res.data;
      MessagePlugin.success(res.message);
      codeCooling.value = true;
      timer = setInterval(() => {
        countdown.value--;
        if (countdown.value <= 0) {
          clearInterval(timer!);
          timer = null;
          codeCooling.value = false;
        }
      }, 1000);
    })
    .catch((err) => {
      MessagePlugin.warning(err.data.message);
    })
    .finally(() => {
      getCodeLoading.value = false;
    });
}
//注册
const registerData = ref({
  phone: "",
  username: "",
  password: "",
  confirmPassword: "",
});
//注册校验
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
const step = ref("To1");
const registerForm = ref();
function nextStep() {
  if (!mailData.value.mail || !mailData.value.code) return MessagePlugin.warning("请输入邮箱和验证码");
  axios
    .post("/migrate/verify", {
      mail: mailData.value.mail,
      code: mailData.value.code,
    })
    .then((res) => {
      console.log(res);
      step.value = "To2";
    })
    .catch((err) => {
      MessagePlugin.warning(err.message);
    });
}
function previousStep() {
  step.value = "To1";
}
async function keep() {
  if (confirmLoading.value) return;
  const result = await registerForm.value?.validate();
  if (result !== true) return;
  confirmLoading.value = true;
  axios
    .post("/migrate/migrate", {
      mail: mailData.value.mail,
      userName: registerData.value.username,
      phone: registerData.value.phone,
      password: registerData.value.password,
    })
    .then((res) => {
      MessagePlugin.success("迁移成功");
      cancel();
    })
    .catch((err) => {
      MessagePlugin.warning(err.message);
    })
    .finally(() => {
      confirmLoading.value = false;
    });
}
//取消
function cancel() {
  step.value = "To1";
  mailData.value = {
    mail: "",
    code: "",
  };
  registerData.value = {
    phone: "",
    username: "",
    password: "",
    confirmPassword: "",
  };
  migrateShow.value = false;
}
</script>

<style lang="scss" scoped>
.migrate {
  .data {
    .firstStep {
      .codeBtn {
        white-space: nowrap;
        border-radius: 4px;
        font-size: 12px;
        padding: 0 10px;
        height: 24px;
        line-height: 24px;
        transition: opacity 0.2s;
        &:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      }
    }
  }
  .btn {
    margin-top: 20px;
    gap: 10px;
    justify-content: flex-end;
  }
}
</style>
