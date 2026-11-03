<template>
  <t-loading :loading="loading" size="medium" text="数据加载中..." style="height: 100%">
    <div class="modelList">
      <div class="headerTitle">
        <div class="textA">模型大全</div>
        <div class="textB">价格示例中的金额区间范围是以充值套餐优惠进行计算</div>
      </div>
      <div class="model">
        <div class="selection f">
          <div v-for="(item, index) in selectionList" :key="index" class="selectionItem" @click="selectFn(item.value)">
            <t-button
              :theme="selectedValue === item.value ? 'default' : 'default'"
              shape="round"
              :variant="selectedValue === item.value ? 'base' : 'outline'"
              :class="{ 'btn-active': selectedValue === item.value }">
              {{ item.name }}
            </t-button>
          </div>
        </div>
        <div class="modelData">
          <template v-if="modelList && Array.isArray(modelList) && modelList.length">
            <div v-for="(item, index) in modelList" :key="index" class="modelItem fc" :class="{ modelItemDisabled: item.state !== 1 }">
              <div class="modelInfo">
                <div class="info f ac">
                  <div class="image" v-if="getModelLogo(item.codeName)">
                    <t-image :src="getModelLogo(item.codeName)" fit="cover" :style="{ width: '100%', height: '100%', borderRadius: '50%' }" />
                  </div>
                  <div class="firstChar" v-else>
                    <span>{{ item.codeName.charAt(0) }}</span>
                  </div>
                  <span class="name">
                    <t-popup
                      :visible="copyPopupVisible[index]"
                      :content="copyPopupCopied[index] ? '已复制' : '点击复制'"
                      placement="top"
                      @mouseenter.native="showCopyPopup(index)"
                      @mouseleave.native="hideCopyPopup(index)">
                      <span
                        class="nameText"
                        @mouseenter="showCopyPopup(index)"
                        @mouseleave="hideCopyPopup(index)"
                        @click="copyModelName(item.codeName, index)">
                        {{ item.codeName }}
                      </span>
                    </t-popup>
                  </span>
                  <div class="stateBadge" v-if="item.state !== 1">
                    <span>{{ item.state == 0 ? "已下架" : "维护中" }}</span>
                  </div>
                </div>
                <div class="ability">
                  <t-tag v-for="value in item.ability" size="small" variant="light" theme="primary">{{ value }}</t-tag>
                  <t-tag v-for="value in item.quality" size="small" variant="light">{{ value }}</t-tag>
                </div>
              </div>

              <t-divider style="margin: 12px 0" />
              <div style="flex: 1">
                <div class="consume" v-if="item.state == 1">
                  <template v-if="item.billingType == 0">
                    <div class="billingTypeLabel">按量计费</div>
                    <div class="billingRow">
                      <span class="billingKey">输入价格</span>
                      <span class="billingVal">
                        <span v-if="item.incrRate != 0">
                          <del>{{ (item.incrRate * parseBilling(item.billingData).inputPrice).toFixed(2) }}</del>
                        </span>
                        {{ parseBilling(item.billingData).inputPrice }}
                        <em>￥/1M</em>
                      </span>
                    </div>
                    <div class="billingRow">
                      <span class="billingKey">输出价格</span>
                      <span class="billingVal">
                        <span v-if="item.incrRate != 0">
                          <del>{{ (item.incrRate * parseBilling(item.billingData).outputPrice).toFixed(2) }}</del>
                        </span>
                        {{ parseBilling(item.billingData).outputPrice }}
                        <em>￥/1M</em>
                      </span>
                    </div>
                  </template>
                  <template v-else-if="item.billingType === 1 || item.billingType === 2">
                    <div class="billingTypeLabel">{{ item.billingType === 2 ? "按秒计费" : "按次计费" }}</div>
                    <div class="billingRow">
                      <span class="billingKey">固定价格</span>
                      <span class="billingVal">
                        <span v-if="item.incrRate != 0">
                          <del>{{ (item.incrRate * parseBilling(item.billingData).fixedPrice).toFixed(2) }}</del>
                        </span>
                        {{ parseBilling(item.billingData).fixedPrice }}
                        <em>￥/{{ item.billingType === 2 ? "秒" : "次" }}</em>
                      </span>
                    </div>
                  </template>
                  <template v-else-if="item.billingType == 3">
                    <div class="billingTypeLabel">阶梯计费</div>
                    <div class="billingStepHeader">
                      <span>输入Token</span>
                      <span>输出Token</span>
                      <span>输入价格￥/1M</span>
                      <span>输出价格￥/1M</span>
                    </div>
                    <div class="billingStepRow" v-for="(step, si) in parseBilling(item.billingData).steps" :key="si">
                      <span>{{ step.inputMinTokens }}~{{ step.inputMaxTokens == -1 ? "∞" : Math.floor(step.inputMaxTokens / 1000) }}K</span>
                      <span>{{ step.outputMinTokens }}~{{ step.outputMaxTokens == -1 ? "∞" : Math.floor(step.outputMaxTokens / 1000) }}K</span>
                      <span>
                        <span v-if="item.incrRate != 0">
                          <del>{{ (item.incrRate * step.inputPrice).toFixed(2) }}</del>
                        </span>
                        {{ step.inputPrice }}
                      </span>
                      <span>
                        <span v-if="item.incrRate != 0">
                          <del>{{ (item.incrRate * step.outputPrice).toFixed(2) }}</del>
                        </span>
                        {{ step.outputPrice }}
                      </span>
                    </div>
                  </template>
                  <template v-else-if="item.billingType == 4">
                    <div class="billingTypeLabel">规则计费</div>
                    <div class="ruleBilling">
                      <div class="ruleDesc" v-if="parseRuleBilling(item.billingData).description">
                        <div v-html="parseRuleBilling(item.billingData).description"></div>
                      </div>
                    </div>
                  </template>
                  <template v-else>
                    <div class="billingRow"><span class="billingKey">暂无价格信息</span></div>
                  </template>
                </div>
                <div class="unavailableNote" v-else>
                  <t-tag theme="danger" variant="light" size="small">
                    <i-close theme="outline" />
                    {{ item.state == 0 ? "因限制，该模型准备下架" : "该模型正在维护中" }}
                  </t-tag>
                </div>
              </div>

              <div class="other ac">
                <div class="priceDescription">
                  <t-popup :content="`${item.illustrate}`" destroyOnClose trigger="click">
                    <span>📄 价格说明</span>
                  </t-popup>
                </div>
              </div>
              <div class="modelItemMask" v-if="item.state !== 1"></div>
            </div>
          </template>
          <template v-else>
            <div class="ac jc" style="width: 100%">
              <t-empty size="large"></t-empty>
            </div>
          </template>
        </div>
      </div>
    </div>
  </t-loading>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import axios from "@/utils/axios";
import { providersLogo, modelProviderRules } from "@/utils/providersLogo";
import { MessagePlugin } from "tdesign-vue-next";
//模型列表
interface ModelList {
  id: number;
  type: string;
  name: string; //模型显示名称
  codeName: string; //代号
  modelName: string; //模型
  icon: string; //模型图标
  ability: string; //类型["文生图"，"图生图"]
  quality: string; //质量["1K","2k","4K"]
  integralConsume: number; //积分消耗/次
  token: number; //最大token
  incrRate: number; //显示的加价倍率
  returnOfViolations: boolean; //是否返违规返还
  returnOnFailure: boolean; //是否返失败返还
  billingType: number; //计费类型
  state: number; //状态（0：已下架，1：上架，2：维护中）
  illustrate: string; //模型说明
  billingData: string; //价格说明
}
//当前选中的筛选项
const selectedValue = ref("all");
//筛选选项
const selectionList = ref([
  {
    name: "全部",
    value: "all",
  },
  {
    name: "语言模型",
    value: "text",
  },
  {
    name: "图片模型",
    value: "image",
  },
  {
    name: "视频模型",
    value: "video",
  },
  {
    name: "音频模型",
    value: "audio",
  },
]);
function getModelLogo(modelName: string): string | undefined {
  if (!modelName) return undefined;
  const rule = modelProviderRules.find((r) => r.pattern.test(modelName));
  return rule ? providersLogo[rule.provider] : undefined;
}
//全部模型数据（数据源）
const modelList = ref<ModelList[]>([]);

onMounted(() => {
  queryModelList();
});
const loading = ref(true);
//查询模型数据
function queryModelList() {
  loading.value = true;
  axios
    .get("/api/web/model/getModelData", {
      params: {
        type: selectedValue.value,
      },
    })
    .then((res) => {
      modelList.value = res.data.map((item: ModelList) => {
        return {
          ...item,
          ability: JSON.parse(item.ability),
          quality: JSON.parse(item.quality),
        };
      });
    })
    .finally(() => {
      loading.value = false;
    });
}

//筛选选项点击
function selectFn(value: string) {
  selectedValue.value = value;
  queryModelList();
}

// 复制弹出层控制
const copyPopupVisible = ref<Record<number, boolean>>({});
const copyPopupCopied = ref<Record<number, boolean>>({});
let hideCopyTimer: Record<number, ReturnType<typeof setTimeout>> = {};

function showCopyPopup(index: number) {
  if (hideCopyTimer[index]) {
    clearTimeout(hideCopyTimer[index]);
  }
  copyPopupVisible.value[index] = true;
}

function hideCopyPopup(index: number) {
  hideCopyTimer[index] = setTimeout(() => {
    copyPopupVisible.value[index] = false;
    copyPopupCopied.value[index] = false;
  }, 200);
}

function copyModelName(name: string, index: number) {
  navigator.clipboard.writeText(name).then(() => {
    copyPopupCopied.value[index] = true;
    setTimeout(() => {
      copyPopupCopied.value[index] = false;
      copyPopupVisible.value[index] = false;
    }, 1200);
  });
}

//解析 billingData JSON
function parseBilling(billingData: string): any {
  try {
    return JSON.parse(billingData);
  } catch {
    return {};
  }
}

// 解析规则计费数据
function parseRuleBilling(billingData: string): any {
  try {
    const parseData = JSON.parse(billingData);
    return parseData?.ruleText ?? parseData;
  } catch {
    return { plans: [] };
  }
}

// 操作符中文标签映射
const opLabelMap: Record<string, string> = {
  eq: "=",
  neq: "≠",
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
  in: "属于",
  not_in: "不属于",
  exists: "存在",
  contains: "包含",
  not_contains: "不包含",
};

function opLabel(op: string): string {
  return opLabelMap[op] || op;
}

function formatCondValue(value: any): string {
  if (Array.isArray(value)) {
    return `[${value.join(", ")}]`;
  }
  if (typeof value === "boolean") {
    return value ? "是" : "否";
  }
  return String(value);
}
</script>

<style lang="scss" scoped>
.modelList {
  width: 100%;
  height: 99%;
  padding: 24px;
  border-radius: 32px 32px 0 0;
  margin-top: 1%;
  background-color: #ffffff;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .headerTitle {
    margin-bottom: 4px;

    .textA {
      font-size: 26px;
      font-weight: 700;
      line-height: 1.3;
      color: #111;
      letter-spacing: -0.3px;
    }

    .textB {
      font-size: 13px;
      font-weight: 400;
      line-height: 1.8;
      margin-bottom: 12px;
      color: #999;
    }
  }

  .model {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;

    .selection {
      gap: 8px;
      flex-wrap: wrap;
      padding: 4px 0 12px;

      .selectionItem {
        .btn-active {
          background-color: #111 !important;
          color: #fff !important;
          border-color: #111 !important;
        }
      }
    }

    .modelData {
      width: 100%;
      display: flex;
      flex-wrap: wrap;
      align-content: flex-start;
      gap: 5px;
      margin-top: 12px;
      padding-top: 4px;
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;

      .modelItem {
        padding: 18px 20px;
        width: calc((100% - 64px) / 5);
        min-width: 220px;
        background-color: #f8f9fc;
        border: 1px solid #ebebeb;
        margin-top: 0;
        border-radius: 20px;
        transition: all 0.25s ease;
        cursor: pointer;
        overflow: hidden;
        position: relative;
        box-sizing: border-box;

        &:hover {
          background-color: #ffffff;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
          border-color: #d8d8d8;
          transform: translateY(-2px);
        }

        &.modelItemDisabled {
          color: #a0a0a3;
          background-color: #f5f5f7;
        }

        .modelItemMask {
          position: absolute;
          inset: 0;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.45);
          pointer-events: none;
        }

        .modelInfo {
          .info {
            .image {
              width: 38px;
              height: 38px;
              border-radius: 50%;
              background-color: #ffffff;
              box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
              flex-shrink: 0;
            }
            .firstChar {
              font-size: 30px;
              border-radius: 50%;
              flex-shrink: 0;
              height: 2.375rem;
              line-height: 2.375rem;
            }
            .name {
              margin-left: 10px;
              font-weight: 600;
              font-size: 15px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
              flex: 1;
              min-width: 0;
              color: #111;

              .nameText {
                cursor: pointer;
                display: inline-block;
                max-width: 100%;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                border-bottom: 1.5px dashed transparent;
                transition: border-color 0.2s;

                &:hover {
                  border-bottom-color: #555;
                }
              }
            }

            .stateBadge {
              flex-shrink: 0;

              span {
                font-size: 10px;
                font-weight: 500;
                color: #fff;
                background: linear-gradient(135deg, #ff7875, #ff4d4f);
                border-radius: 20px;
                padding: 1px 7px;
                white-space: nowrap;
              }
            }
          }

          .ability {
            margin-top: 8px;
            display: flex;
            gap: 5px;
            flex-wrap: wrap;
            overflow: hidden;
          }
        }

        .consume {
          margin-top: 4px;

          .billingTypeLabel {
            display: inline-flex;
            align-items: center;
            font-size: 11px;
            font-weight: 600;
            color: #fff;
            background: linear-gradient(135deg, #19be6b, #00a870);
            border-radius: 20px;
            padding: 2px 10px;
            margin-bottom: 10px;
            letter-spacing: 0.3px;
          }

          .billingRow {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 5px 0;
            border-bottom: 1px solid #f2f2f2;

            &:last-child {
              border-bottom: none;
            }

            .billingKey {
              color: #888;
              font-size: 12px;
            }

            .billingVal {
              font-weight: 700;
              color: #111;
              font-size: 13px;

              em {
                font-style: normal;
                font-weight: 400;
                font-size: 10px;
                color: #bbb;
                margin-left: 2px;
              }
            }
          }

          .billingStepHeader {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr 1fr;
            gap: 4px;
            font-size: 10px;
            color: #aaa;
            padding: 4px 0;
            border-bottom: 1px solid #eee;
            margin-bottom: 4px;
            text-align: center;
            font-weight: 500;
          }

          .billingStepRow {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr 1fr;
            gap: 4px;
            padding: 5px 0;
            border-bottom: 1px solid #f5f5f5;
            text-align: center;
            font-size: 11px;
            font-weight: 600;
            color: #333;

            &:last-child {
              border-bottom: none;
            }

            em {
              display: block;
              font-style: normal;
              font-size: 9px;
              color: #ccc;
              font-weight: 400;
            }
          }

          /* ---- 规则计费 ---- */
          .ruleBilling {
            .ruleDesc {
              margin-bottom: 8px;
            }

            .ruleMultiply {
              display: flex;
              align-items: center;
              gap: 6px;
              margin-bottom: 10px;
              flex-wrap: wrap;

              .ruleMultiplyTag {
                font-size: 10px;
                font-weight: 600;
                color: #667eea;
                background: rgba(102, 126, 234, 0.08);
                border-radius: 4px;
                padding: 1px 6px;
              }

              .ruleMultiplyVal {
                font-size: 12px;
                font-weight: 600;
                color: #333;
                font-family: "SF Mono", "Menlo", monospace;
              }

              .ruleMultiplyDivisor {
                font-size: 11px;
                color: #999;
                font-family: "SF Mono", "Menlo", monospace;
              }
            }

            .rulePlans {
              display: flex;
              flex-direction: column;
              gap: 8px;

              .rulePlanItem {
                background: #fff;
                border: 1px solid #eeeeee;
                border-radius: 10px;
                padding: 10px 12px;
                transition: border-color 0.2s;

                &:hover {
                  border-color: #d0d0d0;
                }

                .rulePlanHeader {
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  margin-bottom: 4px;

                  .rulePlanIndex {
                    font-size: 11px;
                    font-weight: 600;
                    color: #555;
                  }

                  .rulePlanPrice {
                    font-size: 14px;
                    font-weight: 700;
                    color: #111;

                    em {
                      font-style: normal;
                      font-weight: 400;
                      font-size: 10px;
                      color: #bbb;
                      margin-left: 1px;
                    }
                  }
                }

                .rulePlanDesc {
                  font-size: 11px;
                  color: #999;
                  margin-bottom: 6px;
                  line-height: 1.4;
                }

                .ruleConditions {
                  display: flex;
                  flex-direction: column;
                  gap: 4px;

                  .ruleConditionItem {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    flex-wrap: wrap;
                    font-size: 11px;
                    line-height: 1.6;

                    .condField {
                      font-weight: 600;
                      color: #5b8def;
                      background: rgba(91, 141, 239, 0.07);
                      border-radius: 3px;
                      padding: 0 4px;
                      font-family: "SF Mono", "Menlo", monospace;
                      font-size: 10px;
                    }

                    .condOp {
                      color: #e08d34;
                      font-weight: 600;
                      font-size: 11px;
                    }

                    .condValue {
                      color: #333;
                      font-weight: 500;
                      font-family: "SF Mono", "Menlo", monospace;
                      font-size: 10px;
                      background: #f5f5f5;
                      border-radius: 3px;
                      padding: 0 4px;
                      max-width: 120px;
                      overflow: hidden;
                      text-overflow: ellipsis;
                      white-space: nowrap;
                    }

                    .condSource {
                      font-size: 9px;
                      color: #fff;
                      background: #b0b0b0;
                      border-radius: 3px;
                      padding: 0 4px;
                      font-weight: 500;
                    }
                  }
                }
              }
            }
          }
        }

        .unavailableNote {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 8px 10px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 500;
          margin-top: 4px;
        }

        .support {
          margin-top: 10px;
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
          overflow: hidden;
        }

        .other {
          margin-top: 10px;
          justify-content: flex-end;

          .priceDescription {
            span {
              font-size: 12px;
              font-weight: 500;
              color: #888;
              cursor: pointer;
              padding: 3px 8px;
              border-radius: 6px;
              background: #f5f5f7;
              transition: all 0.2s;

              &:hover {
                background: #ebebeb;
                color: #333;
              }
            }
          }
        }
      }
    }
  }
}

.billingPopup {
  padding: 14px 16px 10px;
  min-width: 220px;
  font-size: 13px;
  color: #333;

  .billingTypeLabel {
    display: inline-block;
    font-size: 11px;
    font-weight: 500;
    color: #fff;
    background: linear-gradient(135deg, #19be6b, #00a870);
    border-radius: 4px;
    padding: 2px 8px;
    margin-bottom: 8px;
  }

  .billingRow {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 5px 0;
    border-bottom: 1px solid #f0f0f0;

    &:last-child {
      border-bottom: none;
    }

    .billingKey {
      color: #666;
    }

    .billingVal {
      font-weight: 600;
      color: #111;

      em {
        font-style: normal;
        font-weight: 400;
        font-size: 11px;
        color: #999;
        margin-left: 2px;
      }
    }
  }

  .billingStepHeader {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr 1fr;
    gap: 4px;
    font-size: 11px;
    color: #999;
    padding: 4px 0;
    border-bottom: 1px solid #eee;
    margin-bottom: 4px;
    text-align: center;
  }

  .billingStepRow {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr 1fr;
    gap: 4px;
    padding: 5px 0;
    border-bottom: 1px solid #f5f5f5;
    text-align: center;
    font-weight: 500;

    &:last-child {
      border-bottom: none;
    }

    em {
      font-style: normal;
      font-size: 10px;
      color: #bbb;
    }
  }
}
</style>
