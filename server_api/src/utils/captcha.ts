import tencentcloud from "tencentcloud-sdk-nodejs";

const CaptchaClient = tencentcloud.captcha.v20190722.Client;

const client = new CaptchaClient({
  credential: {
    secretId: process.env.TENCENT_SECRET_ID as string,
    secretKey: process.env.TENCENT_SECRET_KEY as string,
  },
  region: "ap-nanjing",
  profile: {
    httpProfile: {
      endpoint: "captcha.tencentcloudapi.com",
    },
  },
});

/**
 * 腾讯滑块验证码校验
 * @param ticket 验证码票据
 * @param randstr 随机字符串
 * @param userIp 用户 IP
 */
export async function verifyTrust(ticket: string, randstr: string, userIp: string): Promise<{ state: boolean; msg: string }> {
  try {
    const data = await client.DescribeCaptchaResult({
      CaptchaType: 9,
      Ticket: ticket,
      UserIp: userIp,
      Randstr: randstr,
      AppSecretKey: process.env.TENCENT_APP_SECRETKEY,
      CaptchaAppId: process.env.TENCENT_CAPTCHA_APPID,
    });

    if (data.CaptchaCode === 1) {
      return { state: true, msg: "" };
    } else if (data.CaptchaCode === 8) {
      return { state: false, msg: "人机验证已过期" };
    } else {
      return { state: false, msg: "人机验证失败" };
    }
  } catch {
    return { state: false, msg: "人机验证请求异常" };
  }
}
