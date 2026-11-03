<template>
  <div class="query ac">
    <div class="title">
      <div class="icon c">
        <i-search theme="outline" size="60" fill="#4a4a4a" />
      </div>
      <div class="textA ac c">
        <span>金额消耗查询</span>
      </div>
      <div class="textB">
        <span>按日期范围查询金额消耗情况，可选择性地根据特定 API Key 进行筛选</span>
      </div>
    </div>
    <t-divider></t-divider>
    <div class="select">
      <div class="input c">
        <div class="apiKey">
          <span>API key</span>
          <div class="selectInput">
            <t-input v-model="key" placeholder="请输入要查询的API Key" class="customSearchInput" />
          </div>
        </div>
        <div class="time">
          <span>选择日期</span>
          <div class="timeInput">
            <div class="selectTime f c">
              <div class="start c">
                <t-date-picker
                  v-model="time[0]"
                  placeholder="选择开始日期"
                  clearable
                  allow-input
                  enable-time-picker
                  :popup-props="{ overlayInnerStyle: { borderRadius: '16px' } }">
                  <template #suffix-icon><span /></template>
                </t-date-picker>
              </div>
              <span>-</span>
              <div class="finish">
                <t-date-picker
                  v-model="time[1]"
                  placeholder="选择结束日期"
                  clearable
                  enable-time-picker
                  allow-input
                  :popup-props="{ overlayInnerStyle: { borderRadius: '16px' } }">
                  <template #suffix-icon><span /></template>
                </t-date-picker>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="btn c">
        <t-button theme="primary" shape="round" variant="base" size="large" :loading="searchLoading" style="width: 150px" @click="queryFn">
          <template #icon>
            <i-search theme="outline" />
          </template>
          <span style="margin-left: 5px">搜索</span>
        </t-button>
        <t-button theme="primary" shape="round" variant="base" size="large" style="margin-left: 10px; width: 150px" @click="resetFn">重置</t-button>
      </div>
    </div>
    <div class="data" v-if="show">
      <div class="text">
        <i-trending-down theme="outline" size="20" fill="#000000" />
        <span style="margin-left: 5px">查询结果</span>
      </div>
      <div class="item">
        <div class="itemA jb">
          <div class="timeScope">
            <div style="color: #4a5579">
              <span>查询时间范围</span>
            </div>
            <div style="font-size: 15px">
              <span>{{ dayjs(time[0]).format("YYYY-MM-DD HH:mm:ss") }}至{{ dayjs(time[1]).format("YYYY-MM-DD HH:mm:ss") }}</span>
            </div>
          </div>
          <div class="totalConsumption">
            <div style="color: #4a5579">
              <span>总消耗金额</span>
            </div>
            <div style="font-size: 18px; font-weight: 600">
              <span>{{ formatPoints(integerOption.total) }}</span>
            </div>
          </div>
          <div class="numberOfRequests">
            <div style="color: #4a5579">
              <span>请求次数</span>
              <span style="font-size: 12px">(包含失败的请求)</span>
            </div>
            <div style="font-size: 18px; font-weight: 600">
              <span>{{ integerOption.count }}</span>
            </div>
          </div>
        </div>
        <div class="itemB">
          <div style="color: #4a5579">
            <span>平均每次请求消耗金额</span>
          </div>
          <div style="font-size: 18px; font-weight: 600">
            <span>{{ formatAveragePoints() }} 元/次</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import dayjs from "dayjs";
import axios from "@/utils/axios";
import { MessagePlugin } from "tdesign-vue-next";

//是否显示数据
const show = ref(false);
//查询的KEY
const key = ref("");
const integerOption = ref({
  total: 0,
  count: 0,
});
//日期
const time = ref<number[]>([new Date().getTime() - 60 * 60 * 1000, new Date().getTime()]);
const searchLoading = ref(false);
const debounceTimer = ref<ReturnType<typeof setTimeout> | null>(null);
// 格式化金额：保留两位小数，四舍五入
const formatPoints = (value: number) => {
  // 确保 value 是数字类型
  const num = Number(value);
  if (isNaN(num)) return "0.00";
  return num.toFixed(2);
};

// 计算并格式化平均金额：保留两位小数，四舍五入
const formatAveragePoints = () => {
  if (integerOption.value.count === 0) return "0.00";
  const average = integerOption.value.total / integerOption.value.count;
  const num = Number(average);
  if (isNaN(num)) return "0.00";
  return num.toFixed(2);
};

function queryFn() {
  if (debounceTimer.value) clearTimeout(debounceTimer.value);
  debounceTimer.value = setTimeout(() => {
    searchLoading.value = true;
    axios
      .post("/api/web/query/getPointsConsumption", {
        key: key.value,
        startTime: dayjs(time.value[0]).valueOf(),
        finishTime: dayjs(time.value[1]).valueOf(),
      })
      .then(({ data }) => {
        integerOption.value = {
          total: data.total,
          count: data.count,
        };
        show.value = true;
      })
      .catch((e) => {
        MessagePlugin.error(e?.message ?? "搜索失败");
      })
      .finally(() => {
        searchLoading.value = false;
      });
  }, 500);
}

function resetFn() {
  key.value = "";
  show.value = false;
  time.value = [];
}
</script>

<style lang="scss" scoped>
.query {
  width: 100%;
  height: 97%;
  padding: 24px;
  border-radius: 32px;
  margin-top: 1%;
  background-color: #ffffff;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .title {
    width: 100%;
    max-width: 600px;
    margin-top: 40px;
    margin-bottom: 20px;

    .icon {
    }

    .textA {
      font-weight: 500;
      font-size: 28px;
    }

    .textB {
      font-weight: 300;
      font-size: 14px;
      margin-top: 10px;
    }
  }

  .select {
    width: 100%;
    margin-top: 20px;
    position: relative;
    padding-bottom: 60px;

    .input {
      gap: 20px;

      .apiKey,
      .time {
        span {
          font-weight: 500;
          font-size: 16px;
        }

        .selectInput {
          display: flex;
          align-items: center;
          margin-top: 10px;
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

        .timeInput {
          display: flex;
          align-items: center;
          margin-top: 10px;
          gap: 5px;

          .selectTime {
            width: 380px;
            height: 48px;
            border-radius: 24px;
            background-color: #f4f5f8;
            border: none;
            padding-right: 6px;
            padding-left: 21px;
            gap: 10px;

            span {
              color: #b0b0b1;
            }

            .start,
            .finish {
              flex: 1;
              min-width: 0;
              overflow: hidden;
            }

            :deep(.t-date-picker) {
              width: 100%;
            }

            :deep(.t-date-picker .t-input) {
              width: 100%;
              background-color: transparent;
              border: none;
              box-shadow: none;
              padding: 0;
            }

            :deep(.t-date-picker .t-input:hover),
            :deep(.t-date-picker .t-input--focused) {
              border: none;
              box-shadow: none;
            }

            :deep(.t-date-picker .t-input__suffix) {
              display: none;
            }
          }
        }
      }
    }

    .btn {
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      gap: 10px;
      padding-top: 16px;
    }
  }

  .data {
    margin-top: 20px;
    width: 100%;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background-color: #f9fafb;
    padding: 20px;
    overflow-y: auto;
    flex-shrink: 0;

    .item {
      margin-top: 10px;

      .itemA {
        gap: 16px;

        .timeScope,
        .totalConsumption,
        .numberOfRequests {
          flex: 1;
          min-width: 0;
          height: 80px;
          padding: 14px 16px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background-color: #ffffff;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
      }

      .itemB {
        width: 100%;
        height: 80px;
        margin-top: 16px;
        padding: 14px 16px;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
        background-color: #ffffff;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
    }
  }
}
</style>
