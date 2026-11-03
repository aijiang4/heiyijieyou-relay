import { defineStore } from "pinia";
import { darkTheme } from "naive-ui";

interface UserInfo {
  info: any;
}
interface auth {
  tag: string;
  type: string;
  createTime: number;
  expireTime: number;
  index: number;
  data: number;
}
export default defineStore(
  "user",
  () => {
    const theme = ref<typeof darkTheme | null>(null);
    const token = ref(localStorage.getItem("token") ?? sessionStorage.getItem("token"));
    const userInfo = ref<UserInfo>({
      info: {},
    });
    const authList = ref<auth[]>([]);
    // 价格映射
    const priceMap = ref({
      recharge: "1:1000",
      i2i: 2,
      t2i: 1,
      i2v: 1,
      tro: 0.03,
      fission1: 0.03,
      fission2: 0.03,
      doubaoI2i: 0.3,
      doubaoT2i: 0.4,
      cloneLow1: 0.1,
      cloneLow2: 0.15,
      cloneLow3: 0.15,
      cloneMed1: 0.3,
      cloneMed2: 0.4,
      cloneMed3: 0.4,
      cloneHigh1: 0.8,
      cloneHigh2: 1,
      cloneHigh3: 1,
      clone1: 0.1,
      clone2: 0.2,
      clone3: 0.2,
      superResolution: 1,
      mattingImage: 1,
      lariatImage: 1,
      image2text: 1,
      image2textHigh: 1,
      scene: 0.05,
    });
    const qrData = ref({
      rightFilePath: "",
      leftFilePath: "",
      rightTitle: "",
      leftTitle: "",
      unit: "",
      logo: "",
      name: "",
      color: "",
      icon: [] as any[],
    });
    const pcTitle = ref("");
    const ipInfo = ref({
      mode: 1,
      ip: "",
      operator: "",
      country: "",
      isFase: false,
    });
    return { theme, token, userInfo, priceMap, authList, qrData, pcTitle, ipInfo };
  },
  {
    persist: [
      {
        key: "userStore",
        storage: localStorage,
        pick: ["theme", "token", "userInfo", "priceMap", "authList", "qrData", "pcTitle"],
      },
      {
        key: "userStoreIpInfo",
        storage: sessionStorage,
        pick: ["ipInfo"],
      },
    ],
  },
);
