<template>
  <div class="payment-config-page">
    <t-card title="YunGouOS 支付配置" :bordered="false" class="config-card">
      <t-alert theme="info" :close="false" class="tip">
        YunGouOS 是微信/支付宝官方服务商,支持个人/个体户/企业接入,
        资金由微信/支付宝直清。开通地址: <a href="https://www.yungouos.com" target="_blank">https://www.yungouos.com</a>。
        配置完成后请使用下方「测试通道」按钮验证连通性。
      </t-alert>

      <t-form :data="formData" label-align="right" label-width="160px" @submit="onSubmit">
        <t-form-item label="启用支付" name="enabled">
          <t-switch v-model="formData.enabled" />
          <span class="hint">关闭后用户充值将提示「支付未启用」</span>
        </t-form-item>

        <t-form-item label="账户类型" name="channelType">
          <t-select v-model="formData.channelType">
            <t-option value="merchant" label="个体户 / 企业 (官方直清)" />
            <t-option value="personal" label="个人用户 (免营业执照)" />
          </t-select>
          <span class="hint">对应 YunGouOS 后台开通的类型</span>
        </t-form-item>

        <t-form-item label="商户号 (mchId)" name="mchId">
          <t-input v-model="formData.mchId" clearable placeholder="请输入 YunGouOS 商户号" />
        </t-form-item>

        <t-form-item label="应用 ID (appId)" name="appId">
          <t-input v-model="formData.appId" clearable placeholder="微信/支付宝应用 AppId (扫码支付可不填)" />
          <span class="hint">扫码支付可留空;公众号/小程序必填</span>
        </t-form-item>

        <t-form-item label="支付密钥 (payKey)" name="payKey">
          <t-input-password
            v-model="payKeyInput"
            :placeholder="hasStoredKey ? '留空保持原密钥不变' : '请输入 YunGouOS 商户密钥'"
          />
          <span class="hint">
            <span v-if="hasStoredKey">当前已配置: {{ maskedKey }}</span>
            <span v-else>尚未配置</span>
          </span>
        </t-form-item>

        <t-form-item label="支付回调地址" name="notifyUrl">
          <t-input v-model="formData.notifyUrl" clearable placeholder="https://api.fcgjsm.com/api/other/payNotify" />
          <span class="hint">需公网可达</span>
        </t-form-item>

        <t-form-item label="支付方式" name="payWay">
          <t-select v-model="formData.payWay">
            <t-option value="native" label="扫码支付 (Native, 推荐)" />
            <t-option value="jsapi" label="JSAPI (公众号/小程序)" />
            <t-option value="h5" label="H5支付 (手机浏览器)" />
            <t-option value="app" label="APP支付" />
          </t-select>
        </t-form-item>

        <t-form-item label="备注" name="remark">
          <t-textarea v-model="formData.remark" :maxlength="255" placeholder="可选" />
        </t-form-item>

        <t-form-item>
          <t-space>
            <t-button theme="primary" type="submit" :loading="saveLoading">保存配置</t-button>
            <t-button variant="outline" theme="default" :loading="testLoading" @click="onTest">
              测试通道
            </t-button>
          </t-space>
        </t-form-item>
      </t-form>

      <t-alert v-if="testResult" :theme="testResult.ok ? 'success' : 'error'" :close="true" class="test-result" @close="testResult = null">
        <template #message>
          <div>
            <strong>{{ testResult.ok ? '✓ 连接成功' : '✗ 连接失败' }}</strong>
            <span v-if="testResult.elapsed"> ({{ testResult.elapsed }}ms)</span>
            <div class="test-msg">{{ testResult.message }}</div>
          </div>
        </template>
      </t-alert>
    </t-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
import axios from "@/utils/axios";

const formData = ref({
  enabled: false,
  channelType: "merchant" as "merchant" | "personal",
  payBaseUrl: "",
  mchId: "",
  appId: "",
  notifyUrl: "",
  payWay: "native",
  remark: "",
});

const payKeyInput = ref("");
const hasStoredKey = ref(false);
const maskedKey = ref("");
const saveLoading = ref(false);
const testLoading = ref(false);
const testResult = ref<{ ok: boolean; message: string; elapsed?: number } | null>(null);

async function loadConfig() {
  try {
    const { data } = await axios.get("payment/getPaymentConfig");
    const row = data.data || {};
    formData.value = {
      enabled: !!row.enabled,
      channelType: row.channelType || "merchant",
      payBaseUrl: row.payBaseUrl || "",
      mchId: row.mchId || "",
      appId: row.appId || "",
      notifyUrl: row.notifyUrl || "",
      payWay: row.payWay || "native",
      remark: row.remark || "",
    };
    hasStoredKey.value = !!(row.payKey && row.payKey.startsWith("******"));
    maskedKey.value = row.payKey || "";
  } catch (e: any) {
    MessagePlugin.error(`加载失败: ${e?.response?.data?.msg || e?.message}`);
  }
}

async function onSubmit({ validateResult }: any) {
  if (validateResult !== true) return;
  saveLoading.value = true;
  try {
    const body: any = { ...formData.value };
    if (payKeyInput.value) body.payKey = payKeyInput.value;
    else delete body.payKey;

    await axios.post("payment/updatePaymentConfig", body);
    MessagePlugin.success("保存成功");
    payKeyInput.value = "";
    await loadConfig();
  } catch (e: any) {
    MessagePlugin.error(`保存失败: ${e?.response?.data?.msg || e?.message}`);
  } finally {
    saveLoading.value = false;
  }
}

async function onTest() {
  testResult.value = null;
  testLoading.value = true;
  try {
    if (payKeyInput.value || !hasStoredKey.value) {
      const body: any = { ...formData.value };
      if (payKeyInput.value) body.payKey = payKeyInput.value;
      else delete body.payKey;
      await axios.post("payment/updatePaymentConfig", body);
      payKeyInput.value = "";
      await loadConfig();
    }

    const { data } = await axios.post("payment/testPaymentConfig");
    testResult.value = {
      ok: !!data.ok,
      message: data.msg || (data.ok ? "连接成功" : "网关返回错误"),
      elapsed: data.elapsed,
    };
    if (data.ok) MessagePlugin.success("支付通道测试成功");
    else MessagePlugin.warning(`通道测试失败: ${data.msg}`);
  } catch (e: any) {
    testResult.value = { ok: false, message: e?.response?.data?.msg || e?.message };
    MessagePlugin.error("测试失败");
  } finally {
    testLoading.value = false;
  }
}

onMounted(loadConfig);
</script>

<style scoped lang="scss">
.payment-config-page {
  padding: 24px;
  max-width: 920px;
}
.config-card {
  margin-bottom: 16px;
}
.tip {
  margin-bottom: 24px;
}
.hint {
  margin-left: 12px;
  color: var(--td-text-color-secondary);
  font-size: 12px;
}
.test-result {
  margin-top: 24px;
}
.test-msg {
  margin-top: 6px;
  font-size: 13px;
  color: var(--td-text-color-secondary);
}
</style>