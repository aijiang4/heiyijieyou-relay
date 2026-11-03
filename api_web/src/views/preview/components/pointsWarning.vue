<template>
  <div class="pointsWarning">
    <t-dialog theme="warning" header="积分预警设置" :visible.sync="visible" :cancelBtn="null" width="400px" :footer="false" :closeBtn="false">
      <div class="data">
        <div class="currentPoints jb">
          <span class="text">当前积分余额</span>
          <span class="integral">{{ props.currentPoints }}</span>
        </div>
        <div class="whetherToEnable">
          <div class="jb">
            <span class="text">
              <i-caution theme="outline" size="18" fill="#e37318" />
              是否启用积分预警
            </span>
            <t-switch v-model="switchValue" @change="switchChange" />
          </div>
          <div class="describe">
            <span>开启后，当积分低于设定阈值时会向您的发送短信提醒</span>
          </div>
        </div>
        <t-form :data="formData" labelAlign="top" :labelWidth="100" style="margin-top: 20px" v-if="switchValue == true">
          <t-form-item name="earlyWarningValue">
            <template #label>
              <i-config theme="outline" size="18" fill="#4a4a4a" />
              <span style="margin-left: 5px">预警阈值</span>
            </template>
            <t-input-number v-model="formData.earlyWarningValue" theme="column" :min="0" style="width: 100%" />
          </t-form-item>
        </t-form>
      </div>
      <div class="btn f">
        <t-button block variant="outline" @click="cancel">取消</t-button>
        <t-button block theme="primary" variant="base" @click="keep">保存设置</t-button>
      </div>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import axios from "@/utils/axios";
import type { SwitchValue } from "tdesign-vue-next";
import { ref } from "vue";
import { MessagePlugin } from "tdesign-vue-next";
const visible = defineModel<boolean>();
const switchValue = ref(false);
//当前积分
const props = defineProps({
  currentPoints: {
    type: Number,
    default: 0,
  },
});
watch(
  () => visible.value,
  (newVal) => {
    if (newVal) {
      // 打开对话框时获取当前设置
      axios.post("/api/web/earlyWarning/getWarningSetting").then((res) => {
        switchValue.value = res.data.earlyWarning == 1 ? true : false;
        formData.value.earlyWarningValue = res.data.earlyWarningValue;
      });
    }
  },
);
//确定
function keep() {
  axios
    .post("/api/web/earlyWarning/pointsWarning", {
      earlyWarning: switchValue.value == true ? 1 : 0,
      earlyWarningValue: formData.value.earlyWarningValue,
    })
    .then((res) => {
      MessagePlugin.success("设置成功");
    });
  visible.value = false;
}
//取消
function cancel() {
  visible.value = false;
}
//开关
function switchChange(val: SwitchValue) {
  switchValue.value != val;
}
const formData = ref({
  earlyWarningValue: 100,
});
</script>

<style lang="scss" scoped>
.pointsWarning {
  .data {
    width: 100%;
    .currentPoints {
      padding: 20px;
      background-color: #f9fafb;
      .text {
        color: #4a5565;
      }
      .integral {
        color: #000;
        font-weight: 600;
        font-size: 16px;
      }
    }
    .whetherToEnable {
      margin-top: 30px;
      .text {
        font-weight: 600;
      }
      .describe {
        margin-top: 5px;
        font-size: 12px;
        color: #4a5565;
      }
    }
  }
  .btn {
    gap: 10px;
    margin-top: 50px;
  }
}
</style>
