<template>
  <div class="home">
    <header role="banner">
      <nav class="tabber f ac jb" aria-label="主导航">
        <div class="logoBox" aria-label="何以解忧API logo"><img :src="logo" alt="何以解忧API" /></div>
        <div class="modelTab ac jb" role="menubar">
          <span v-for="(item, index) in spanList" :key="index" role="menuitem">{{ item.name }}</span>
        </div>
        <div class="btnBox ac">
          <t-button theme="default" variant="outline" shape="round" @click="gotoLogin" aria-label="登录账号">登录</t-button>
          <t-button theme="primary" shape="round" aria-label="免费试用">试用</t-button>
        </div>
      </nav>
    </header>
    <main class="main pagePadding">
      <section class="introDuction" aria-label="产品介绍">
        <span class="head">全部官方渠道 · 稳定可信赖</span>
        <h1>企业级AI API中转</h1>
        <p>直连主流大模型官方 API</p>
        <p>质量优先、稳定优先，让你的业务零风险接入 AI 能力，享受官方批量折扣价格</p>
        <div class="btnBox ac jc">
          <t-button theme="primary" shape="round" size="large" class="btn" aria-label="免费试用何以解忧API">免费试用</t-button>
          <t-button theme="default" variant="outline" shape="round" size="large" class="btn" aria-label="查看接入文档">查看文档</t-button>
        </div>
      </section>
      <section class="dataBox" aria-label="平台数据">
        <div class="head ac jb" role="list" aria-label="核心指标">
          <div class="item fc" v-for="(i, index) in dataItem" :key="index" role="listitem">
            <span class="title">{{ i.title }}</span>
            <strong class="number">{{ i.number }}</strong>
          </div>
        </div>
        <div class="cardInfo" role="list" aria-label="产品特性">
          <article class="itemCard fc jb" v-for="(item, index) in cardItems" :key="index" role="listitem">
            <div class="headIcon">
              <img :src="item.icon" :alt="item.title + ' 图标'" width="40" height="40" />
            </div>
            <div class="itemContent">
              <h3 class="title">{{ item.title }}</h3>
              <p class="content">{{ item.content }}</p>
            </div>
            <div class="fotterData">{{ item.fotterData }}</div>
          </article>
        </div>
      </section>
    </main>

    <div class="backWhite">
      <section class="modelList pagePadding" aria-label="支持的模型列表">
        <h2 class="modelHeadTitle">覆盖主流模型 持续更新</h2>
        <p class="modelContent">实时同步官方最新版本，模型上线即同步，无需等待</p>
        <div class="tabList ac jc" role="tablist" aria-label="模型分类">
          <span
            class="itemTab"
            :class="{ active: activeTag == item.value }"
            v-for="item in modelTabList"
            :key="item.value"
            role="tab"
            :aria-selected="activeTag == item.value"
            @click="activeTag = item.value">
            {{ item.label }}
          </span>
        </div>
        <div class="allModels" role="tabpanel">
          <article class="itemModel fc" v-for="(item, index) in modelList" :key="index" :aria-label="item.name">
            <div class="fc headBottom">
              <div class="ac modelTitle">
                <span class="icon" aria-hidden="true"></span>
                <h3 class="title">{{ item.name }}</h3>
              </div>
              <div class="itemTag ac">
                <t-tag v-for="tag in item.tags" :key="tag" color="white">{{ tag }}</t-tag>
              </div>
            </div>
            <div class="fc priceBox">
              <del class="originalPrice" aria-label="官方原价">¥1.00</del>
              <span class="discountPrice" aria-label="中转折扣价">¥0.80</span>
            </div>
            <t-button theme="success" variant="outline" :aria-label="'立即使用 ' + item.name">立即节省</t-button>
          </article>
        </div>
      </section>
      <section class="dataInfo pagePadding" aria-label="平台真实数据">
        <h2 class="headTitle">数据说话</h2>
        <p class="headDesc">我们只统计真实运行数据，从不虚标</p>
        <div class="infoGrid" role="list">
          <div class="fc infoList" v-for="(item, index) in dataInfoList" :key="index" style="gap: 8px" role="listitem">
            <strong class="info">{{ item.info }}</strong>
            <span class="title">{{ item.title }}</span>
            <p class="content">{{ item.content }}</p>
          </div>
        </div>
      </section>
    </div>
    <section class="accessBox pagePadding" aria-label="快速接入指南">
      <h2 class="headTitle">5分钟完成接入 兼容 OpenAI SDK</h2>
      <p class="headDesc">不需要学习新的 SDK，不需要修改业务逻辑，只需两行改动</p>
      <div class="accessSteps ac jb" role="list" aria-label="接入步骤">
        <div class="step" role="listitem">
          <div class="stepTitle">Step 1</div>
          <h3 class="stepDesc">注册并获取 API Key</h3>
          <p class="stepInfo">注册账号，获得控制台权限后即可生成专属 API Key</p>
        </div>
        <div class="stepArrow" aria-hidden="true"><img :src="chevronRight" alt="" /></div>
        <div class="step" role="listitem">
          <div class="stepTitle">Step 2</div>
          <h3 class="stepDesc">替换 base_url</h3>
          <p class="stepInfo">将你的代码中的 base_url 替换为平台地址，其他参数不变</p>
        </div>
        <div class="stepArrow" aria-hidden="true">
          <img :src="chevronRight" alt="" />
        </div>
        <div class="step" role="listitem">
          <div class="stepTitle">Step 3</div>
          <h3 class="stepDesc">开始调用</h3>
          <p class="stepInfo">用 OpenAI SDK 或兼容工具直接调用，无需额外开发</p>
        </div>
      </div>
      <div class="code-demo" aria-label="代码示例">
        <pre aria-label="Python OpenAI SDK 接入示例">
<span style="color:#999">// Python · OpenAI SDK</span>
from openai import OpenAI
client = OpenAI(api_key="sk-你的-original-key", base_url="https://api.fcgjsm.com/v1/")
response = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "Hello!"}]
)
print(response.choices[0].message.content)
    </pre>
      </div>
    </section>
    <section class="priceTrend pagePadding" aria-label="价格对比表">
      <div class="head fc jc ac">
        <h2 class="headTitle">透明定价 官方折扣直达</h2>
        <p class="headDesc">按量付费，无月租，无最低消费，余额永久有效</p>
      </div>
      <div class="priceBody">
        <t-table row-key="index" :data="tableData" :columns="columns" bordered lazy-load>
          <template #lessRatio="{ row }">
            <t-tag theme="success" variant="light">节省{{ row.lessRatio }}%</t-tag>
          </template>
          <template #officialInputPrice="{ row }">
            <del class="delCls">￥{{ row.officialInputPrice }}/M</del>
          </template>
          <template #inputPrice="{ row }">
            <span class="realCls">￥{{ row.inputPrice }}/M</span>
          </template>
          <template #officialOutPrice="{ row }">
            <del class="delCls">￥{{ row.officialOutPrice }}/M</del>
          </template>
          <template #outPrice="{ row }">
            <span class="realCls">￥{{ row.outPrice }}/M</span>
          </template>
        </t-table>
      </div>
      <div style="text-align: center">
        价格实时与官方同步 · 汇率按当日结算 · 
        <span class="hrefClick" @click="">查看完整价格表 →</span>
      </div>
    </section>
    <div class="whoUseBox pagePadding">
      <div class="headTitle">谁在用这个平台</div>
      <div class="headDesc">从个人开发者到大型企业，都在用何以解忧API 降低成本、提升稳定性</div>
      <div class="useBody">
        <div class="itemUse fc jb" v-for="(item, index) in itemUseList" :key="index">
          <div class="icon">{{ item.icon }}</div>
          <div>
            <div class="title">{{ item.title }}</div>
            <div class="desc">{{ item.desc }}</div>
          </div>

          <div class="tag">{{ item.tag }}</div>
        </div>
      </div>
    </div>
    <section class="faqBox pagePadding" aria-label="常见问题" itemscope itemtype="https://schema.org/FAQPage">
      <h2 class="faqTit">有疑问？这里有答案</h2>
      <div class="faqGrid">
        <article
          class="faqItem fc"
          v-for="(item, index) in quesList"
          :key="index"
          itemscope
          itemprop="mainEntity"
          itemtype="https://schema.org/Question">
          <h3 class="ques" itemprop="name">{{ item.ques }}</h3>
          <div itemprop="acceptedAnswer" itemscope itemtype="https://schema.org/Answer">
            <p class="answer" itemprop="text">{{ item.answer }}</p>
          </div>
        </article>
      </div>
    </section>
    <footer class="blackBox" role="contentinfo">
      <div class="footerInfo">
        <h2 class="headTitle">注册开始免费使用</h2>
        <p class="headDesc">注册即送试用额度，无需绑卡，5分钟内完成接入，体验官方渠道的稳定与实惠</p>
        <div class="btnBox">
          <t-button theme="default" variant="outline" shape="round" size="large" class="btn" aria-label="免费注册何以解忧API 账号">免费注册</t-button>
          <t-button theme="primary" shape="round" size="large" class="btn" aria-label="查看 API 接入文档">接入文档</t-button>
        </div>
      </div>
      <div class="footerLogo ac jb">
        <div class="logoInfo fc">
          <div class="ac">
            <div class="footLogoImage"></div>
            <span class="logoText">何以解忧API</span>
          </div>
          <div class="desc">
            Experience a new level of productivity and artistic expression with the IQUNIX SUPER series, a finely crafted keyboard designed to elevate
            your creativity.
          </div>
        </div>
        <div class="ulInfo ac">
          <div class="fc infoText" v-for="(item, index) in footerInfoList" :key="index">
            <div class="title">{{ item.title }}</div>
            <div class="fc desc" v-for="sub in item.list" :key="sub">
              <span>{{ sub }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="footerMain ac jc">
        <a href="" rel="noopener" aria-label="ICP备案号">备案号</a>
        <span>© {{ new Date().getFullYear() }} api.fcgjsm.com</span>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import circuitBoard from "@/assets/home/circuitBoard.svg";
import fileCheck from "@/assets/home/fileCheck.svg";
import network from "@/assets/home/network.svg";
import routeSvg from "@/assets/home/route.svg";
import shieldAlert from "@/assets/home/shieldAlert.svg";
import ticket from "@/assets/home/ticket.svg";
import chevronRight from "@/assets/home/chevronRight.svg";
import logo from "@/assets/logo.svg";
import type { EnhancedTableProps, ButtonProps, AllTableInstanceFunctions } from "tdesign-vue-next";

const router = useRouter();

const columns: EnhancedTableProps["columns"] = [
  {
    colKey: "model",
    width: "auto",
    title: "模型",
  },
  {
    colKey: "officialInputPrice",
    title: "官方输入价",
    width: "auto",
  },
  {
    colKey: "inputPrice",
    title: "中转输入价",
    width: "auto",
  },
  {
    colKey: "officialOutPrice",
    title: "官方输出价",
    width: "auto",
  },
  {
    colKey: "outPrice",
    title: "中转输出价",
    width: "auto",
  },
  {
    colKey: "lessRatio",
    title: "节省",
  },
];
const tableData = ref([
  {
    model: "GPT-4O",
    officialInputPrice: "0.018",
    inputPrice: "0.011",
    officialOutPrice: "0.018",
    outPrice: "0.033",
    lessRatio: "39",
  },
  {
    model: "GPT-4O",
    officialInputPrice: "0.018",
    inputPrice: "0.011",
    officialOutPrice: "0.018",
    outPrice: "0.033",
    lessRatio: "39",
  },
  {
    model: "GPT-4O",
    officialInputPrice: "0.018",
    inputPrice: "0.011",
    officialOutPrice: "0.018",
    outPrice: "0.033",
    lessRatio: "39",
  },
  {
    model: "GPT-4O",
    officialInputPrice: "0.018",
    inputPrice: "0.011",
    officialOutPrice: "0.018",
    outPrice: "0.033",
    lessRatio: "39",
  },
]);
const activeTag = ref("all");
const spanList = [
  {
    name: "模型列表",
    path: "",
  },
  {
    name: "价格",
    path: "",
  },
  {
    name: "接入文档",
    path: "",
  },
  {
    name: "常见问题",
    path: "",
  },
];
const dataItem = ref([
  {
    title: "今日 API 调用量",
    number: "1,234,567",
    key: "apiNum",
  },
  {
    title: "在线模型数量",
    number: "8",
    key: "modelNum",
  },
  {
    title: "30可调用率",
    number: "99.97%",
    key: "callRate",
  },
  {
    title: "平均响应延迟",
    number: "<180ms",
    key: "satisfaction",
  },
]);
const cardItems = [
  {
    icon: fileCheck,
    title: "官方授权 合规无忧",
    content: "所有模型均通过官方 API 合规接入，不做任何逆向工程和非授权破解，企业客户采购合规，不存在任何法律风险。",
    fotterData: "已获官方授权",
  },
  {
    icon: network,
    title: "企业级稳定性",
    content: "多节点负载均衡 + 自动故障转移，99.97% SLA 保障。官方接口稳定性远超逆向方案，不会因为官方反制而突然失效。 ",
    fotterData: "SLA 99.97%",
  },
  {
    icon: ticket,
    title: "官方折扣 直接让利 ",
    content: "通过官方批量采购获取折扣，折扣直接让利给用户，不赚价差套利，价格透明可查，可与官方定价直接对比。 ",
    fotterData: "最高节省 40%",
  },
  {
    icon: routeSvg,
    title: "零改造成本接入4",
    content: "完全兼容 OpenAI SDK 接口规范，只需替换 base_url 和 API Key，现有代码无需任何改动，接入时间不超过5分钟。",
    fotterData: "兼容 OpenAI SDK",
  },
  {
    icon: shieldAlert,
    title: "数据安全 请求不留存",
    content: "所有 API 请求仅做转发，不存储任何用户请求内容和响应数据，保障企业数据安全与隐私合规要求。",
    fotterData: "数据不落地",
  },
  {
    icon: circuitBoard,
    title: "完善的用量管理",
    content: "实时用量统计、费用明细、子账号管理、用量限额，企业团队可精细化管控每个项目、每个成员的 API 消耗。",
    fotterData: "企业多账号",
  },
];
const modelTabList = ref([
  {
    label: "全部",
    value: "all",
  },
  {
    label: "OpenAi",
    value: "openai",
  },
  {
    label: "Anthropic",
    value: "Anthropic",
  },
  {
    label: "Google",
    value: "google",
  },
  {
    label: "国内模型",
    value: "china",
  },
]);
const modelList = ref([
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
  {
    name: "GPT-4o mini",
    tags: ["2M超长上下文"],
    originalPrice: "0.028",
    discountPrice: "0.01",
  },
]);
const dataInfoList = [
  {
    info: "99.7%",
    title: "30日可用率",
    content: "官方接口稳定性保证",
  },
  {
    info: "<180ms",
    title: "平均响应延迟",
    content: "国内多节点智能路由",
  },
  {
    info: "180天+",
    title: "连续稳定运行",
    content: "零计划外中断",
  },
  {
    info: "5000+",
    title: "企业与开发者用户",
    content: "覆盖 AI 应用、科研、MCN",
  },
];
const itemUseList = [
  {
    icon: "A",
    title: "AI应用开发者",
    desc: "专注产品功能开发，API 稳定性和合规性交给我们。官方渠道不会因为反制措施突然失效，让你的产品持续稳定运行",
    tag: "稳定可靠 · 合规接入 · 多模型切换",
  },
  {
    icon: "B",
    title: "企业内部系统",
    desc: "满足企业合规采购要求，统一管控各业务线 API 用量，子账号权限隔离，费用明细清晰，轻松应对财务审计",
    tag: "合规采购 · 子账号管理 · 用量限额",
  },
  {
    icon: "C",
    title: "AI 内容创作平台",
    desc: "何以解忧API 生态用户首选，AI 短剧生产工作流无缝接入，批量调用高并发无压力，配合内容生产线大幅降低制作成本",
    tag: "高并发 · 批量调用 · 成本可控",
  },
  {
    icon: "C",
    title: "科研与实验室",
    desc: "按需取用，无最低消费门槛，支持多种模型灵活切换对比。研究人员可以专注实验设计，不被 API 管理问题分心",
    tag: "按量付费 · 灵活切换 · 无门槛",
  },
];
const quesList = ref([
  {
    ques: "和直接购买官方 API 有什么区别？",
    answer:
      "我们通过官方批量采购获取折扣，折扣直接让利给用户，价格低于官方零售价 30-40%。同时我们提供国内优化的访问节点、统一的账号管理和用量监控，省去你直接对接多家官方的麻烦。",
  },
  {
    ques: "会有封号风险吗？",
    answer:
      "不会。我们只做官方渠道转发，不使用任何逆向工程、账号共享或非授权接口。官方没有任何理由封禁合规的批量采购用户，这也是我们与市面上大多数中转服务最核心的区别。",
  },
  {
    ques: "我的请求内容会被存储吗？",
    answer: "不会。所有 API 请求仅做转发，不记录、不存储任何请求内容和响应数据。我们只记录调用次数、Token 用量等计费相关的统计信息，不涉及具体内容。",
  },
  {
    ques: "支持哪些充值方式？余额会过期吗？",
    answer: "支持微信支付、支付宝、银行卡转账。余额永久有效，不设有效期，不强制最低充值额度，按实际用量扣费，用多少充多少。",
  },
  {
    ques: "如果官方 API 出现故障怎么办？",
    answer:
      "我们会实时监控各模型服务状态，官方出现故障时第一时间在状态页更新，并通过邮件/微信通知已订阅的用户。对于支持多区域的模型，会自动切换到可用区域，尽量降低故障影响。",
  },
  {
    ques: "出了问题怎么联系你们？",
    answer: "提供微信技术支持群（工作日实时响应）、邮件支持（24小时内回复）。企业客户可申请专属客户经理，提供优先响应通道。",
  },
]);
const footerInfoList = [
  {
    title: "OFFICIAL SITE",
    list: ["IQUNIX.store", "IQUNIX.com"],
  },
  {
    title: "INFO",
    list: ["User Guide & Software", "IQUNIX Dealers", "Join Discord", "About Us", "Contact", "FAQs"],
  },
  {
    title: "POLICY",
    list: ["Warranty Policy", "Refund Policy", "Shipping Policy", "Privacy Policy", "Terms of Service"],
  },
];

function gotoLogin() {
  router.push("/login");
}
</script>

<style lang="scss" scoped>
.home {
  overflow: hidden;
  background-color: #e6f1ff;
  width: 100%;
  height: 100%;
  .pagePadding {
    padding: 0 15vw;
  }
  .tabber {
    height: 60px;
    padding: 0 10px;
    .logoBox {
      display: flex;
      align-items: center;
      img {
        display: block;
        height: 28px;
      }
    }
    .modelTab {
      width: 25%;
    }
    .btnBox {
      gap: 10px;
    }
  }
  .main {
    .introDuction {
      text-align: center;
      margin: 10rem;
      p {
        font-size: 1.5rem;
        font-weight: 200;
      }
      h2 {
        font-size: 2.5rem;
      }
      .head {
        background-color: rgba($color: #000000, $alpha: 0.05);
        padding: 10px 24px;
        border-radius: 92px;
        font-size: 1.25rem;
        font-weight: 300;
      }
      .btnBox {
        gap: 10px;
      }
    }
    .dataBox {
      .head {
        background-color: #fff;
        padding: 2.5rem 5rem;
        border-radius: 1.5rem;
        .item {
          .title {
            font-size: 0.875rem;
            color: #414a53;
          }
          .number {
            font-size: 2rem;
            font-weight: 700;
          }
        }
      }
      .cardInfo {
        margin-top: 10px;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
        box-sizing: border-box;
        .headIcon {
        }
        .itemCard {
          background-color: #fff;
          border-radius: 1.5rem;
          padding: 24px;
          .itemContent {
            margin: 30px 0;
            .title {
              font-size: 1.25rem;
              font-weight: 400;
              color: #000;
              margin-bottom: 10px;
            }
            .content {
              font-weight: 300;
              font-size: 0.875rem;
              color: rgba(65, 74, 83, 1);
            }
          }
          .fotterData {
            color: rgba(60, 184, 78, 1);
            font-size: 0.875rem;
            font-weight: 400;
          }
        }
      }
    }
  }

  .backWhite {
    background-color: #fff;
    padding-top: 5rem;
    margin-top: 5rem;
    .modelList {
      background-color: #fff;
      text-align: center;
      .modelHeadTitle {
        font-weight: 400;
        font-size: 2.5rem;
      }
      .modelContent {
        font-weight: 300;
        font-size: 0.875rem;
        margin: 1rem 0;
      }
      .tabList {
        gap: 10px;
        .itemTab {
          font-size: 0.875rem;
          color: rgba(17, 17, 17, 1);
          background-color: rgba(245, 246, 249, 1);
          border-radius: 40px;
          padding: 8px 16px;
          transition: all 0.3s;
        }
        .active {
          background-color: #000 !important;
          color: #fff !important;
        }
      }
      .allModels {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        margin-top: 1rem;
        .itemModel {
          background-color: rgba(245, 246, 249, 1);
          border-radius: 24px;
          padding: 20px;
          gap: 20px;
          .headBottom {
            gap: 10px;
            border-bottom: 1px solid rgba(0, 0, 0, 0.08);
            padding-bottom: 20px;
            .modelTitle {
              gap: 8px;
              .icon {
                border-radius: 100%;
                background-color: #fff;
                width: 40px;
                height: 40px;
              }
              .title {
                font-weight: 400;
                font-size: 1.125rem;
              }
            }
            .itemTag {
            }
          }
          .priceBox {
            text-align: left;
            .originalPrice {
              text-decoration: line-through;
              color: #999;
              font-weight: 300;
              font-size: 0.875rem;
            }
            .discountPrice {
              font-weight: bold;
              font-size: 1.25rem;
            }
          }
        }
      }
    }
    .dataInfo {
      text-align: center;
      margin: 10rem 0;
      padding-bottom: 8rem;
      .infoGrid {
        margin-top: 5rem;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        .infoList {
          position: relative;
          &::after {
            height: 5rem;
            background-color: rgba(0, 0, 0, 0.08);
            content: "";
            width: 1px;
            position: absolute;
            right: 0;
            top: 50%;
            transform: translateY(-50%);
          }
          &:last-child::after {
            display: none;
          }
          .info {
            font-size: 3rem;
            font-weight: 700;
          }
          .title {
            font-size: 1.125rem;
            font-weight: 400;
          }
          .content {
            color: rgba(65, 74, 83, 1);
            font-size: 0.875rem;
            font-weight: 300;
          }
        }
      }
    }
  }
  .accessBox {
    margin-top: 10rem;
    .accessSteps {
      margin-top: 3rem;
      gap: 40px;
      .step {
        .stepTitle {
          font-size: 1.25rem;
          font-weight: 700;
          margin-bottom: 1rem;
          color: #adaeb2;
        }
        .stepDesc {
          font-size: 1.5 rem;
          font-weight: 400;
          color: #000;
        }
        .stepInfo {
          margin-top: 0.5rem;
          font-weight: 300;
          font-size: 0.875rem;
          color: #414a53;
        }
      }
      .stepArrow {
        font-size: 2rem;
        color: rgba(0, 0, 0, 0.08);
      }
    }
    .code-demo {
      margin-top: 5rem;
      background-color: rgba(245, 246, 249, 1);
      border-radius: 1.5rem;
      padding: 20px;
      pre {
        font-family: "Source Code Pro", monospace;
        color: #333;
        line-height: 1.5;
      }
    }
  }
  .priceTrend {
    margin: 10rem 0;
    .hrefClick {
      color: #3cb84e;
      cursor: pointer;
      text-decoration: underline;
      &:hover {
        color: #44cf59;
      }
    }
    .head {
    }
    .priceBody {
      margin: 3rem 0;
    }
  }
  .whoUseBox {
    margin: 10rem 0;
    .useBody {
      margin-top: 3rem;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 20px;
      .itemUse {
        background-color: #fff;
        border-radius: 1.5rem;
        border: 1px solid #fff;
        padding: 2rem;
        gap: 20px;
        .title {
          color: #090b08;
          font-size: 1.5rem;
          font-weight: bold;
        }
        .desc {
          font-size: 0.875rem;
          color: #414a53;
          margin-top: 0.5rem;
        }
        .icon {
        }
        .tag {
          color: #3cb84e;
          font-size: 0.875rem;
        }
      }
    }
  }
  .faqBox {
    background-color: #fff;
    padding-top: 8rem;
    padding-bottom: 8rem;
    .faqTit {
      font-weight: 400;
      font-size: 2.5rem;
      position: relative;
      &::before {
        content: "FAQ";
        display: block;
        font-weight: 300;
        font-size: 0.875rem;
        position: absolute;
        bottom: 0;
        left: 0;
        transform: translateY(100%);
      }
    }
    .faqGrid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 3rem;
      margin-top: 2rem;
      .faqItem {
        .ques {
          font-family: PingFang SC;
          font-weight: 400;
          font-style: Bold;
          font-size: 1.125rem;
          line-height: 100%;
        }
        .answer {
          margin-top: 1rem;
          font-family: Alibaba PuHuiTi;
          font-weight: 400;
          font-style: Light;
          font-size: 0.875rem;
          line-height: 22px;
          color: #1f1f33;
        }
      }
    }
  }
  .blackBox {
    background-color: #000;
    padding: 0 3rem;

    .footerInfo {
      color: #fff !important;
      border-bottom: 1px solid #ffffff1a;
      padding: 8rem 0;
      .headTitle,
      .headDesc {
        color: #fff !important;
      }
      .btnBox {
        text-align: center;
        display: flex;
        justify-content: center;
        gap: 5px;
        margin-top: 2rem;
      }
    }
    .footerLogo {
      color: #fff;
      border-bottom: 1px solid #ffffff1a;
      padding: 3rem 0;
      .logoInfo {
        align-self: flex-start;
        gap: 10px;
        .footLogoImage {
          width: 2rem;
          height: 2rem;
          background-color: #ffffff;
          mask: url("@/assets/logo.svg") no-repeat center;
          mask-size: contain;
          -webkit-mask: url("@/assets/logo.svg") no-repeat center;
          -webkit-mask-size: contain;
          filter: drop-shadow(0 0 10px rgba(124, 58, 237, 0.8));
        }
        span {
          margin-left: 12px;
          color: #fff;
        }
        .desc {
          font-family: Plus Jakarta Sans;
          font-weight: 400;
          font-style: Regular;
          font-size: 11px;
          leading-trim: NONE;
          line-height: 160%;
          letter-spacing: -1.5%;
          color: #ffffff80;
          text-wrap: wrap;
          width: 300px;
        }
      }
      .ulInfo {
        gap: 8rem;
        .infoText {
          gap: 10px;
          align-self: start;
          .title {
            font-family: Plus Jakarta Sans;
            font-weight: 500;
            font-style: Medium;
            font-size: 1rem;
            line-height: 120%;
          }
          .desc {
            font-family: Plus Jakarta Sans;
            font-weight: 400;
            font-style: Regular;
            font-size: 0.75rem;
            leading-trim: NONE;
            line-height: 160%;
            letter-spacing: -1.5%;
            color: #ffffff80;
          }
        }
      }
    }
    .footerMain {
      position: relative;
      height: 60px;
      overflow: visible;
      clip-path: inset(-200px 0 0 0);
      &::before {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 900px;
        height: 200px;
        background: radial-gradient(ellipse at center, rgba(0, 13, 255, 0.75) 0%, rgba(0, 13, 255, 0.3) 40%, rgba(0, 13, 255, 0) 75%);
        pointer-events: none;
        border-radius: 50%;
        filter: blur(60px);
      }
      span {
        font-family: Plus Jakarta Sans;
        font-weight: 400;
        font-style: Regular;
        font-size: 11px;
        leading-trim: NONE;
        line-height: 160%;
        letter-spacing: -1.5%;
        color: #ffffff80;
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
      }
      a {
        color: #ffffff80;
        z-index: 99999;
        font-family: Plus Jakarta Sans;
        font-weight: 400;
        font-style: Regular;
        font-size: 11px;
        leading-trim: NONE;
        line-height: 160%;
        letter-spacing: -1.5%;
        cursor: pointer;
        &:hover {
          color: #fff !important;
        }
      }
    }
  }
  .headTitle {
    font-weight: 400;
    font-size: 2.5rem;
    color: #000;
    text-align: center;
  }
  .headDesc {
    margin-top: 5px;
    text-align: center;
    font-weight: 300;
    font-size: 0.875rem;
    color: #000;
  }
}

.btn {
  width: 10rem !important;
  height: 3.25rem !important;
  border-radius: 2rem !important;
}
</style>
