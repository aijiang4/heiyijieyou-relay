<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="logs">
      <div class="header jb ac">
        <div class="headerTitle">
          <div class="textA">操作日志</div>
          <div class="textB">您的最新操作请求日志</div>
        </div>
        <div class="refresh">
          <t-button theme="primary" shape="round" variant="base" @click="queryData()">
            <template #icon>
              <i-refresh theme="outline" />
              <span style="margin-left: 5px">刷新</span>
            </template>
          </t-button>
        </div>
      </div>
      <div class="logsData">
        <div class="select jb ac">
          <div class="text">任务ID搜索</div>
          <div class="search">
            <t-input v-model="selectData" placeholder="输入任务 ID 搜索" class="customSearchInput">
              <template #suffix>
                <t-button shape="round" theme="default" class="innerSearchBtn" @click="queryData">
                  <template #icon>
                    <i-search theme="outline" />
                  </template>
                  <span style="margin-left: 5px">搜索</span>
                </t-button>
              </template>
            </t-input>
            <t-button shape="round" variant="outline" class="clearBtn" @click="clearData">清除</t-button>
          </div>
        </div>
        <div class="sheet">
          <t-table ref="tableRef" row-key="id" :columns="columns" :data="logsData" :select-on-row-click="true"
            :keyboardRowHover="false" hover max-height="600px" stripe :pagination="pagination" lazy-load
            table-layout="fixed" @page-change="handlePageChange">
            <template #creationTime="{ row }">
              <span v-if="row.creationTime">{{ dayjs(row.creationTime).format("YYYY-MM-DD HH:mm:ss") }}</span>
            </template>
            <template #completionTime="{ row }">
              <span v-if="row.completionTime">{{ dayjs(row.completionTime).format("YYYY-MM-DD HH:mm:ss") }}</span>
            </template>
            <template #state="{ row }">
              <t-tag :theme="typeTheme[String(row.state)]" variant="light">
                {{ typeLabel[String(row.state)] }}
              </t-tag>
            </template>
            <template #timeConsuming="{ row }">
              <span v-if="row.timeConsuming">{{ row.timeConsuming }}s</span>
              <span v-else>-</span>
            </template>
            <template #extractUrl="{ row }">
              <div class="resultData" @click="showDialog(row.extractUrl)">
                {{ row.extractUrl }}
              </div>
            </template>
            <template #errorReason="{ row }">
              <div class="resultData" @click="showDialog(row.errorReason)">
                {{ row.errorReason }}
              </div>
            </template>
          </t-table>
        </div>
      </div>
    </div>
  </t-loading>
  <ResultData v-model:visible="dialogVisible" :jsonData="dialogData" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import dayjs from "dayjs";
import axios from "@/utils/axios";
import ResultData from "./components/resultData.vue";

interface Logs {
  id: number;
  modelName: string;
  price: number;
  timeConsuming: number;
  type: string;
  extractUrl: string;
  creationTime: number;
  errorReason: string;
  state: string;
}

onMounted(() => {
  queryData();
});

const typeTheme: Record<string, "primary" | "danger" | "success"> = {
  "1": "primary", // 蓝色
  "-1": "danger", // 红色
  "2": "success", // 绿色
};

const typeLabel: Record<string, string> = {
  "1": "进行中",
  "-1": "失败",
  "2": "已完成",
};

const logsData = ref<Logs[]>([]);
//查询数据
const selectData = ref("");
//清除查询数据
function clearData() {
  selectData.value = "";
  queryData();
}
//查询数据
function queryData() {
  loading.value = true;
  axios
    .get("/api/web/operationLog/getOperationLog", {
      params: {
        page: pagination.value.page,
        limit: pagination.value.pageSize,
        taskICode: selectData.value,
      },
    })
    .then((res) => {
      if (res.data.total !== 0) {
        pagination.value.total = res.data.total;
      }
      logsData.value = res.data.data;
    })
    .finally(() => {
      loading.value = false;
    });
}
// 处理分页变化
function handlePageChange(pageInfo: { current: number; pageSize: number }) {
  pagination.value.page = pageInfo.current;
  pagination.value.pageSize = pageInfo.pageSize;
  queryData();
}
// 加载状态
const loading = ref(true);
const dialogVisible = ref(false);
const dialogData = ref<Record<string, unknown> | unknown[] | string | null>(null);

function showDialog(data: string) {
  try {
    dialogData.value = typeof data === "string" ? JSON.parse(data) : data;
  } catch {
    dialogData.value = data;
  }
  dialogVisible.value = true;
}

const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0,
});

// 表头
const columns = ref<Record<string, unknown>[]>([
  {
    title: "任务ID",
    colKey: "taskICode",
    width: 200,
    align: "left",
  },
  {
    title: "模型名称",
    colKey: "modelName",
    width: 160,
    align: "left",
  },
  {
    title: "令牌",
    colKey: "keyName",
    width: 100,
    align: "left",
  },
  {
    title: "消费金额",
    colKey: "price",
    width: 80,
    align: "left",
  },
  {
    title: "完成耗时（秒）",
    colKey: "timeConsuming",
    width: 120,
    align: "left",
  },
  {
    title: "结果类型",
    colKey: "state",
    width: 100,
    align: "left",
  },
  {
    title: "结果URL",
    colKey: "extractUrl",
    width: 120,
    align: "left",
  },
  {
    title: "创建时间",
    colKey: "creationTime",
    width: 160,
    align: "left",
  },
  {
    title: "完成时间",
    colKey: "completionTime",
    width: 160,
    align: "left",
  },
  {
    title: "失败原因",
    colKey: "errorReason",
    width: 120,
    align: "left",
  },
]);
</script>

<style lang="scss" scoped>
.logs {
  width: 100%;
  height: 97%;
  padding: 24px;
  border-radius: 32px;
  margin-top: 1%;
  background-color: #ffffff;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .header {
    border-bottom: 1px solid rgb(245, 244, 244);

    .headerTitle {
      .textA {
        font-size: 28px;
        font-weight: 500;
        line-height: 1.2;
      }

      .textB {
        font-size: 14px;
        font-weight: 300;
        line-height: 1.8;
        margin-bottom: 10px;
      }
    }
  }

  .logsData {
    margin-top: 20px;
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;

    .text {
      font-size: 18px;
      font-weight: 500;
    }

    .search {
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
        height: 48px;
        padding: 0 24px;
        color: #999999;
        border-color: #e5e5e5;
      }

      .clearBtn:hover {
        color: #666;
        border-color: #ccc;
      }
    }

    .sheet {
      margin-top: 20px;
      flex: 1;
      overflow: auto;

      .resultData {
        cursor: pointer;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 120px;
      }
    }
  }
}
</style>
