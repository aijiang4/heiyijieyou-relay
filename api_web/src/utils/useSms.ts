import { useLocalStorage, useIntervalFn } from "@vueuse/core";
import type { Ref } from "vue";
import axios from "@/utils/axios";

// TencentCaptcha 验证回调参数
interface TencentVerifyResult {
  ret: number;
  ticket: string;
  randstr: string;
  [key: string]: unknown;
}

// TencentCaptcha 构造选项
interface TencentCaptchaOptions {
  needFeedBack?: boolean;
  type?: string;
  sdkOpts?: { width?: number; height?: number };
}

// TencentCaptcha 实例
interface TencentCaptchaInstance {
  show(): void;
  destroy(): void;
}

// TencentCaptcha 构造函数（旧版 embed 模式，挂载在 window 上）
declare const TencentCaptcha: new (
  element: HTMLElement | null,
  appId: string,
  callback: (verify: TencentVerifyResult) => void,
  options?: TencentCaptchaOptions,
) => TencentCaptchaInstance;

// getSms 接口响应数据
interface SmsResponseData {
  resGetTime: number;
}

// useSms 返回类型
interface UseSmsReturn {
  getSmsFn: (phone: string) => void;
  countdown: Ref<number>;
}

// 传入验证码滑动框的 DOM ref
export function useSms(
  codeBoxMainRef: Ref<HTMLElement | null>,
  storageKey: string = "SmsTimeOut",
  extraParams: Record<string, unknown> = {},
): UseSmsReturn {
  // 存储目标时间戳
  const storedTargetTimestamp = useLocalStorage(storageKey, 0);
  const countdown = ref<number>(0);

  // 使用 VueUse 的 useIntervalFn 简化倒计时逻辑
  const { pause, resume } = useIntervalFn(
    () => {
      updateCountdown();
    },
    1000,
    { immediate: false },
  );

  // 更新验证码倒计时
  const updateCountdown = (): void => {
    const now = Date.now();
    const difference = storedTargetTimestamp.value - now;

    countdown.value = Math.max(Math.floor(difference / 1000), 0);

    if (countdown.value <= 0) {
      pause();
    } else {
      // 如果倒计时还没结束，确保定时器正在运行
      resume();
    }
  };

  // 页面加载时恢复倒计时
  onMounted(() => {
    if (storedTargetTimestamp.value > Date.now()) {
      // 如果存储的目标时间戳大于当前时间，说明倒计时未结束
      updateCountdown();
    }
  });
  const tencentAppId = import.meta.env.TENCENT_CAPTCHA_APPID;

  // 启动验证码流程
  const getSmsFn = (phone: string): void => {
    if (!phone) return void window.$message.error("请输入手机号");
    try {
      const captcha = new TencentCaptcha(
        codeBoxMainRef.value,
        tencentAppId,
        (verify: TencentVerifyResult) => {
          axios
            .post("/user/sendSmsCode", {
              phone,
              verify: {
                ticket: verify.ticket,
                randstr: verify.randstr,
              },
              ...extraParams,
            })
            .then((res) => {
              storedTargetTimestamp.value = res.data;
              window.$message.success((res as any)?.message ?? "短信验证码发送成功");
              updateCountdown();
            })
            .catch((err) => {
              window.$message.error(err?.message ?? "发送短信验证码失败");
              storedTargetTimestamp.value = 60;
              updateCountdown();
            });
        },
        {
          needFeedBack: false,
          type: "embed",
          sdkOpts: { width: 100, height: 100 },
        },
      );
      captcha.show();
    } catch (error) {
      window.$message.error("验证码加载失败");
    }
  };

  return { getSmsFn, countdown };
}
