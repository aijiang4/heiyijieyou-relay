<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="preview">
      <div class="integral">
        <div class="previewHead jb ac">
          <div class="previewTitle">
            <div class="textA">余额概览</div>
            <div class="textB">欢迎使用何以解忧API中转平台</div>
          </div>
          <!-- <div class="alertSettings">
            <t-button shape="round" @click="handleWariningSetting">
              <template #icon>
                <i-caution theme="outline" />
              </template>
<span style="margin-left: 5px">积分预警设置</span>
</t-button>
</div> -->
        </div>
        <div class="previewData f">
          <div class="myPoints" v-for="(item, index) in integral" :key="index">
            <div class="myPointsBox ac jb">
              <div class="data">
                <div class="title">{{ item.name }}</div>
                <div class="number">{{ item.value }}</div>
              </div>
              <div class="icon ac c">
                <img :src="item.icon" alt="" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="integralConsume">
        <div class="trendChart">
          <div class="chartTitle">余额消耗趋势（最近14天）</div>
          <div ref="chartDom" style="width: 100%; flex: 1; min-height: 0"></div>
        </div>
      </div>
      <!-- <div class="connect ac">
        <t-image-viewer :images="[qrcodeImage]" :z-index="10000">
          <template #trigger="{ open }">
            <div class="qrcode-wrapper" @click="open">
              <img :src="qrcodeImage" alt="联系站主二维码" class="qrcodeImage" />
              <div class="qrcode-tip">扫码联系站主</div>
            </div>
          </template>
        </t-image-viewer>
      </div> -->
      <pointsWarning v-model="visible" :currentPoints="integral[0].value" />
    </div>
  </t-loading>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import myPoints from "@/assets/integral/database.svg";
import totalConsumption from "@/assets/integral/database-backup.svg";
// import consumptionToday from "@/assets/integral/database-zap.svg";
import pointsWarning from "./components/pointsWarning.vue";
import * as echarts from "echarts";
import axios from "@/utils/axios";
import dayjs from "dayjs";
import qrcodeImage from "@/assets/qrcode.png";
const integralOption = ref({
  totalPoints: 0,
  totalConsumption: 0,
});
function handleWariningSetting() {
  visible.value = true;
}
const integral = computed<{ name: string; value: number; icon: string }[]>(() => [
  {
    name: "我的余额",
    value: Number((Number(integralOption.value.totalPoints ?? 0)).toFixed(2)),
    icon: myPoints,
  },
  {
    name: "总消费金额",
    value: Number(Number(integralOption.value.totalConsumption).toFixed(2)),
    icon: totalConsumption,
  },
]);

const chartDom = ref(null);
let myChart: echarts.ECharts | null = null;

const buildOption = (apiData: { dates: string[]; series: { name: string; data: number[] }[] }) => {
  return {
    grid: {
      left: 40,
      right: 40,
      top: 40,
      bottom: 30,
      containLabel: true,
    },
    tooltip: {
      trigger: "axis",
      axisPointer: {
        type: "cross",
        label: { backgroundColor: "#6a7985" },
      },
    },
    toolbox: {
      feature: { saveAsImage: { show: false } },
    },
    xAxis: [
      {
        type: "category",
        boundaryGap: false,
        data: apiData.dates,
      },
    ],
    yAxis: [{ type: "value" }],
    series: apiData.series.map((s) => ({
      name: s.name,
      type: "line",
      itemStyle: { color: "#2C6FFF" },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(44,111,255,0.5)" },
          { offset: 1, color: "rgba(44,111,255,0)" },
        ]),
      },
      showSymbol: false,
      emphasis: { focus: "series" },
      smooth: true,
      data: s.data,
    })),
  };
};

function handleResize() {
  myChart?.resize();
}

// 生命周期钩子
onMounted(() => {
  getData();
  window.addEventListener("resize", handleResize);
});
//获取数据
function getData() {
  loading.value = true;
  axios
    .get("/api/web/pointsPreview/getPreviewData")
    .then(({ data }) => {
      integralOption.value = {
        totalPoints: data.totalPoints ?? 0,
        totalConsumption: data.totalConsumption ?? 0,
      };
      const rawDaily = data.daily as { date: string; total: string }[];
      const daily = rawDaily.length > 0 ? rawDaily : [{ date: dayjs().format("YYYY-MM-DD"), total: "0" }];
      const dates = daily.map((i) => i.date);
      const seriesData = daily.map((i) => Number(i.total ?? "0"));
      const options = {
        dates: dates,
        series: [{ name: "余额消耗", data: seriesData }],
      };
      myChart = echarts.init(chartDom.value);
      myChart.setOption(buildOption(options));
    })
    .finally(() => {
      loading.value = false;
    });
}

onUnmounted(() => {
  window.removeEventListener("resize", handleResize);
  if (myChart) {
    myChart.dispose();
  }
});
const visible = ref(false);
const loading = ref(true);
</script>

<style lang="scss" scoped>
.preview {
  width: 100%;
  height: 99%;
  margin-top: 1%;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .integral {
    width: 100%;
    background-color: #ffffff;
    border-radius: 32px;
    padding: 24px;

    .previewHead {
      .previewTitle {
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

      .alertSettings {}
    }

    .previewData {
      width: 100%;

      .myPoints {
        flex: 1;
        min-width: 0;
        height: 100%;
        padding: 20px;
        position: relative;

        &:not(:last-child)::after {
          content: "";
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 1px;
          height: 80%;
          background-color: #e5e6eb;
        }

        .myPointsBox {
          .data {
            width: 80%;
            min-width: 0;

            .title {
              font-weight: 300;
              font-size: 14px;
              color: #414a53;
              white-space: nowrap;
            }

            .number {
              font-weight: 700;
              font-size: 46px;
              line-height: 1.2;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
          }

          .icon {
            width: 88px;
            height: 88px;
            flex-shrink: 0;
            border-radius: 50%;
            background-color: #f5f6f9;
          }
        }
      }
    }
  }

  .integralConsume {
    width: 100%;
    flex: 1 1 0;
    min-height: 0;
    background-color: #ffffff;
    border-radius: 32px;
    margin-top: 10px;
    padding: 20px;
    overflow: hidden;

    .trendChart {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;

      .chartTitle {
        font-size: 18px;
        font-weight: 400;
        padding-bottom: 10px;
        border-bottom: 1px solid rgba($color: #000000, $alpha: 0.08);
      }
    }
  }

  .connect {
    width: 100%;
    flex: 0 0 auto;
    background-color: #ffffff;
    border-radius: 32px;
    margin-top: 10px;
    margin-bottom: 20px;
    padding: 20px;
    display: flex;
    justify-content: center;

    .qrcode-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      cursor: pointer;

      .qrcodeImage {
        width: 120px;
        height: 120px;
        object-fit: contain;
      }

      .qrcode-tip {
        font-size: 14px;
        color: #666;
        font-weight: 300;
      }
    }
  }
}
</style>
