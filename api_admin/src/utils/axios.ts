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
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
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
      // NotifyPlugin.error({
      //   title: "442",
      //   content: JSON.stringify(error.response.data, null, 2),
      // });
    }
    const res = error.response;
    const status = res.status;
    if (status == 401) {
      // 已登录但 token 失效,跳登录页而非 home,避免 /home -> /user 死循环
      const hadToken = !!(localStorage.getItem("token") || sessionStorage.getItem("token"));
      if (hadToken) MessagePlugin.error("登录已过期,请重新登录");
      userData().token = null;
      localStorage.clear();
      sessionStorage.clear();
      // 防止在登录页本身重复触发跳转
      if (router.currentRoute.value.path !== "/login") {
        return router.push("/login");
      }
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
      if (route.path.includes("/captcha/")) return;
      const key = uuidv4();
      sessionStorage.setItem(key, JSON.stringify(error.response.data.data));
      router.push({ path: `/captcha`, query: { key: key, from: route.fullPath } });
    }
    return Promise.reject(error.response.data);
  },
);

export default instance;
