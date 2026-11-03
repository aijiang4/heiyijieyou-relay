<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="apiKeyPage">
      <div class="apiKeyData">
        <div class="select jb ac">
          <div class="text">管理您的 API Key</div>
          <div class="search">
            <t-input placeholder="请输入 API Key 进行搜索" v-model="searchKey" class="customSearchInput">
              <template #suffix>
                <t-button shape="round" theme="default" class="innerSearchBtn" @click="queryData">
                  <span style="margin-left: 5px">搜索</span>
                </t-button>
              </template>
            </t-input>
            <t-button shape="round" theme="primary" variant="base" class="clearBtn" @click="addFn">
              <template #icon>
                <i-plus theme="outline" size="20" />
              </template>
              <span style="margin-left: 10px">创建API Key</span>
            </t-button>
          </div>
        </div>
        <div class="sheet">
          <t-table ref="tableRef" row-key="id" :columns="columns" :data="tableData" :select-on-row-click="true"
            :keyboardRowHover="false" hover stripe :pagination="pagination" lazy-load table-layout="fixed"
            :row-class-name="({ row }) => (row.state === 0 ? 'row-disabled' : '')" @page-change="handlePageChange">
            <template #apiKey="{ row }">
              <span>
                {{ String(row.key).length > 10 ? String(row.key).slice(0, 6) + "..." + String(row.key).slice(-5) :
                  row.key }}
              </span>
              <i-copy theme="outline" style="cursor: pointer; margin-left: 5px" @click="copyApiKey(String(row.key))" />
            </template>
            <template #remainingPoints="{ row }">
              <span v-if="row.quotaType == 1">{{ formatBalance(row.balance) }}</span>
              <span v-else>无限制</span>
            </template>
            <template #expirationTime="{ row }">
              <span v-if="row.expirationType == 1">{{ dayjs(row.expirationTime).format("YYYY-MM-DD HH:mm:ss") }}</span>
              <span v-else>永久</span>
            </template>
            <template #creationTime="{ row }">
              <span>{{ dayjs(row.creationTime).format("YYYY-MM-DD HH:mm:ss") }}</span>
            </template>
            <template #operation="{ row, rowIndex }">
              <t-space :size="0">
                <t-button theme="danger" variant="text" @click="editFn(row)" v-if="row.state == 1">
                  <template #icon>
                    <img :src="edit" alt="" />
                  </template>
                </t-button>
                <t-popconfirm :visible="popconfirmVisible[rowIndex]" :content="`确认${row.state === 1 ? '禁用' : '启用'}吗`"
                  @confirm="disableFn(row, rowIndex)" @cancel="popconfirmVisible[rowIndex] = false">
                  <t-tooltip :content="row.state === 1 ? '禁用' : '启用'" placement="top">
                    <t-button theme="primary" variant="text" @click="popconfirmVisible[rowIndex] = true">
                      <template #icon>
                        <img :src="disable" v-if="row.state == 1" />
                        <i-check-one theme="outline" v-else size="22" />
                      </template>
                    </t-button>
                  </t-tooltip>
                </t-popconfirm>
                <t-popconfirm :visible="delConfirmVisible[rowIndex]" content="确认删除吗" @confirm="delFn(row, rowIndex)"
                  @cancel="delConfirmVisible[rowIndex] = false">
                  <t-tooltip content="删除" placement="top">
                    <t-button theme="danger" variant="text" @click="delConfirmVisible[rowIndex] = true">
                      <template #icon>
                        <img :src="del" alt="" />
                      </template>
                    </t-button>
                  </t-tooltip>
                </t-popconfirm>
              </t-space>
            </template>
          </t-table>
        </div>
      </div>
      <editData v-model="visible" :form="form" :state="state" @queryData="queryData" />
    </div>
  </t-loading>
</template>

<script setup lang="ts">
import { ref } from "vue";
import dayjs from "dayjs";
import axios from "@/utils/axios";
import disable from "@/assets/user/ban.svg";
import edit from "@/assets/user/pencil.svg";
import del from "@/assets/user/trash.svg";
import editData from "@/views/user/components/editData.vue";
import { MessagePlugin } from "tdesign-vue-next";

const columns = ref<Record<string, unknown>[]>([
  {
    title: "名称",
    colKey: "name",
    width: 160,
    align: "left",
  },
  {
    title: "API Key",
    colKey: "apiKey",
    width: 160,
    align: "left",
  },
  {
    title: "剩余金额",
    colKey: "remainingPoints",
    width: 160,
    align: "left",
  },
  {
    title: "到期时间",
    colKey: "expirationTime",
    width: 160,
    ellipsis: true,
  },
  {
    title: "创建时间",
    colKey: "creationTime",
    width: 160,
    align: "left",
  },
  { colKey: "operation", title: "操作", width: 160, align: "center" },
]);

interface Data {
  id: number;
  groupId: number;
  name: string;
  key: string;
  balance: number;
  quotaType: number;
  expirationType: number;
  expirationTime: number;
  creationTime: number;
  state: number;
}

const tableData = ref<Data[]>([]);
const loading = ref(true);
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0,
});
const searchKey = ref("");

function queryData() {
  loading.value = true;
  axios
    .get("/api/web/key/getKeyData", {
      params: {
        page: pagination.value.page,
        limit: pagination.value.pageSize,
        key: searchKey.value,
      },
    })
    .then((res) => {
      if (res.data.total || res.data.total == 0) {
        pagination.value.total = res.data.total;
      }
      tableData.value = res.data.data;
    })
    .finally(() => {
      loading.value = false;
    });
}

function handlePageChange(pageInfo: { current: number; pageSize: number }) {
  pagination.value.page = pageInfo.current;
  pagination.value.pageSize = pageInfo.pageSize;
  queryData();
}

const state = ref("");
function addFn() {
  state.value = "新增";
  form.value = {
    id: 0,
    quotaType: 0,
    expirationType: 0,
  };
  visible.value = true;
}

const popconfirmVisible = ref<Record<number, boolean>>({});
const delConfirmVisible = ref<Record<number, boolean>>({});

function disableFn(value: Data, index: number) {
  axios
    .post("/api/web/key/disableKey", {
      id: value.id,
      state: value.state == 1 ? 0 : 1,
    })
    .then(() => {
      MessagePlugin.success("操作成功");
      queryData();
    })
    .catch((err) => {
      MessagePlugin.error(err.message);
    });
  popconfirmVisible.value[index] = false;
}

const visible = ref(false);
const form = ref<Partial<Data>>();

function editFn(value: Data) {
  state.value = "编辑";
  form.value = { ...value };
  visible.value = true;
}

function delFn(value: Data, index: number) {
  delConfirmVisible.value[index] = false;
  axios
    .post("/api/web/key/delKey", {
      id: value.id,
    })
    .then(() => {
      MessagePlugin.success("删除成功");
      queryData();
    })
    .catch((err) => {
      MessagePlugin.error(err.message);
    });
}

function copyApiKey(key: string) {
  const textarea = document.createElement("textarea");
  textarea.value = key;
  textarea.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none;";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    const success = document.execCommand("copy");
    success ? MessagePlugin.success("复制成功") : MessagePlugin.error("复制失败，请手动复制");
  } catch (err) {
    MessagePlugin.error("复制失败，请手动复制");
  } finally {
    document.body.removeChild(textarea);
  }
}

function formatBalance(value: any) {
  if (value === null || value === undefined) return "0.00";
  return Number(value).toFixed(2);
}

onMounted(() => {
  queryData();
});
</script>

<style lang="scss" scoped>
.apiKeyPage {
  width: 100%;
  height: 100%;

  .apiKeyData {
    height: 100%;
    width: 100%;
    background-color: #ffffff;
    border-radius: 32px;
    padding: 25px;

    .text {
      font-size: 18px;
      font-weight: 500;
    }

    :deep(.row-disabled) {
      color: #bfbfbf;
      background-color: #f5f5f5 !important;

      td {
        color: #bfbfbf !important;
      }

      &:hover td {
        background-color: #f5f5f5 !important;
      }
    }

    .search {
      display: flex;
      align-items: center;
      gap: 5px;

      :deep(.customSearchInput .t-input) {
        width: 400px;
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
        height: 48px;
        padding: 0 29px;
      }
    }
  }
}
</style>
