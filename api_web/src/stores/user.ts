import { defineStore } from "pinia";
import { ref } from "vue";

interface UserInfo {
  info: any;
}

interface NoticeSkipToday {
  date: string;
  signature: string;
}

export default defineStore(
  "user",
  () => {
    const token = ref(localStorage.getItem("token") ?? sessionStorage.getItem("token"));
    const userInfo = ref<UserInfo>({
      info: {},
    });
    const noticeCompareSignature = ref("");
    const noticeDismissedInSession = ref(false);
    const noticeSkipToday = ref<NoticeSkipToday>({
      date: "",
      signature: "",
    });

    return { token, userInfo, noticeCompareSignature, noticeDismissedInSession, noticeSkipToday };
  },
  {
    persist: [
      {
        key: "userStore",
        storage: localStorage,
        pick: ["token", "userInfo", "noticeSkipToday", "noticeCompareSignature"],
      },
      {
        key: "userStoreSession",
        storage: sessionStorage,
        pick: ["noticeDismissedInSession"],
      },
    ],
  },
);
