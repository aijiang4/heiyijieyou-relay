<template>
  <div class="edit">
    <t-dialog :visible.sync="visible" @close="visible = false" :header="`${props.state}API Key`" width="500px" @confirm="keep">
      <t-form :data="props.form" labelAlign="top" :labelWidth="100">
        <t-form-item label="分组" name="groupId">
          <t-select v-model="props.form.groupId" placeholder="请选择">
            <t-option v-for="(item, index) in groupList" :key="index" :label="item.name" :value="item.id" />
          </t-select>
        </t-form-item>
        <t-form-item label="名称" name="name">
          <t-input v-model="props.form.name" placeholder="请输入名称"></t-input>
        </t-form-item>
        <t-form-item label="额度类型" name="quotaType">
          <t-select v-model="props.form.quotaType">
            <t-option :key="0" label="无限制额度" :value="0" />
            <t-option :key="1" label="限制额度" :value="1" />
          </t-select>
        </t-form-item>
        <t-form-item label="金额额度" name="remainingPoints" v-if="props.form.quotaType == 1">
          <t-input-number v-model="props.form.balance" theme="column" style="width: 100%"></t-input-number>
        </t-form-item>
        <t-form-item label="到期时间" name="expirationType">
          <t-select v-model="props.form.expirationType">
            <t-option :key="0" label="无限制" :value="0" />
            <t-option :key="1" label="自定义" :value="1" />
          </t-select>
        </t-form-item>
        <t-form-item label="选择到期时间" name="expirationTime" v-if="props.form.expirationType == 1">
          <t-date-picker
            style="width: 100%"
            v-model="props.form.expirationTime"
            placeholder="选择到期时间"
            enable-time-picker
            clearable
            allow-input
            :popup-props="{ overlayInnerStyle: { borderRadius: '16px' } }">
            <template #suffix-icon><span /></template>
          </t-date-picker>
        </t-form-item>
      </t-form>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import axios from "@/utils/axios";
import { MessagePlugin } from "tdesign-vue-next";
const visible = defineModel<boolean>();
interface Data {
  id: number;
  groupId: number;
  name: string; //名称
  key: string; //apikey
  lumpSum: number; //总积分
  balance: number; //剩余积分
  quotaType: number; //0是无限额度，1是限制额度
  expirationType: number; //到期类型，0是永久，1是自定义
  expirationTime: number; //到期时间
  creationTime: number; //创建时间
  state: number; //状态，0是禁用，1是启用
}
onMounted(() => {
  groupData();
});
const groupList = ref<{ id: number; name: string }[]>([]);
//获取分组数据
function groupData() {
  axios.get("/api/web/group/getGroupData").then((res) => {
    groupList.value = res.data;
  });
}
const emit = defineEmits(["queryData"]); //查询数据
const props = defineProps({
  state: {
    type: String,
  },
  form: {
    type: Object as () => Partial<Data>,
    default: () => ({
      id: 0,
      groupId: 0,
      name: "",
      quotaType: 0,
      apiKey: 0,
      remainingPoints: 0,
      expirationType: 0,
      expirationTime: 0,
      creationTime: 0,
      state: 0,
    }),
  },
});
async function keep() {
  if (!props.form.groupId) return MessagePlugin.warning("请选择分组");
  if (!props.form.name || props.form.name.trim() === "") return MessagePlugin.warning("请输入名称");
  const obj: Record<string, any> = {
    name: props.form.name,
    groupId: props.form.groupId,
    quotaType: props.form.quotaType,
    expirationType: props.form.expirationType,
  };
  if (props.form.quotaType == 1) obj.balance = parseInt(String(props.form.balance)) || 0;
  if (props.form.expirationType == 1) obj.expirationTime = props.form.expirationTime ? new Date(props.form.expirationTime).getTime() : 0;
  if (props.form.id !== 0 && props.form.id !== undefined) {
    const updateObj: Record<string, any> = { id: props.form.id, ...obj };
    if (props.form.quotaType == 1) updateObj.balance = parseInt(String(props.form.balance)) || 0;
    if (props.form.expirationType == 1) updateObj.expirationTime = props.form.expirationTime ? new Date(props.form.expirationTime).getTime() : 0;
    await axios
      .post(`/web/key/updateKey`, updateObj)
      .then(() => {
        MessagePlugin.success("修改成功");
        emit("queryData");
      })
      .catch((err) => {
        MessagePlugin.error(err.response.data.message);
      });
  } else {
    await axios
      .post(`/web/key/addKey`, obj)
      .then(() => {
        MessagePlugin.success("添加成功");
        emit("queryData");
      })
      .catch((err) => {
        MessagePlugin.error(err.response.data.message);
      });
  }
  visible.value = false;
}
</script>

<style lang="scss" scoped></style>
