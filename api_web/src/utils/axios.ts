import axios from "axios";
import { MessagePlugin, NotifyPlugin } from "tdesign-vue-next";
import router from "@/router/index.js";
import userData from "@/stores/user";
import { v4 as uuidv4 } from "uuid";

const baseURL = import.meta.env.VITE_BASE_URL;

const instance = axios.create({
  baseURL: baseURL,
  timeout: 6000 * 10,
});

//请求拦截器
instance.interceptors.request.use(function (config) {
  const token = "Bearer " + userData().token || "";
  if (token) {
    config.headers.Authorization = token;
  }
  return config;
});

// 添加响应拦截器
instance.interceptors.response.use(
  function (response) {
    return response.data;
  },
  function (error) {
    if (import.meta.env.MODE === "dev") {
      NotifyPlugin.error({
        title: "442",
        content: JSON.stringify(error.response.data, null, 2),
      });
    }
    const res = error.response;
    const status = res.status;
    if (status == 401) {
      MessagePlugin.error("验证信息错误，请重新登陆");
      userData().token = null;
      localStorage.clear();
      sessionStorage.clear();
      router.push("/login");
      // 必须显式 reject，否则 then 链会拿到 undefined，后续 .data.total/.data.length 会抛 TypeError
      return Promise.reject(error.response.data);
    }
    if (status == 409) {
      MessagePlugin.error("账号在其他地方登录");
      userData().token = null;
      localStorage.clear();
      sessionStorage.clear();
      router.push("/login");
    }
    //账号被封禁
    if (status == 444) {
      MessagePlugin.error(error.response.data.msg);
      userData().token = null;
      localStorage.clear();
      sessionStorage.clear();
      router.push("/login");
    }
    //账号被顶号
    if (status == 445) {
      MessagePlugin.error(error.response.data.msg);
      userData().token = null;
      localStorage.clear();
      sessionStorage.clear();
      router.push("/login");
    }
    //频繁请求
    if (status == 429) {
      const route = router.currentRoute.value;
      MessagePlugin.error("请求过于频繁，请稍后再试");
      if (route.path.includes("/")) return;
      const key = uuidv4();
      sessionStorage.setItem(key, JSON.stringify(error.response.data.data));
      router.push({ path: `/login`, query: { key: key, from: route.fullPath } });
    }
    return Promise.reject(error.response.data);
  },
);

export default instance;
