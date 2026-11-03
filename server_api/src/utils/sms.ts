import tencentcloud from "tencentcloud-sdk-nodejs";
import knex from "@/utils/knex";
import redis from "@/utils/redis";

const WARNING_ENABLED_KEY = (userId: number) => `toonflowApi:shortMessage:integral:enabled:${userId}`;
const SMS_SENT_KEY = (userId: number) => `toonflowApi:shortMessage:integral:smsSent:${userId}`;

const smsClient = tencentcloud.sms.v20210111.Client;

const client = new smsClient({
  credential: {
    secretId: process.env.TENCENT_SECRET_ID as string,
    secretKey: process.env.TENCENT_SECRET_KEY as string,
  },
  region: process.env.TENCENT_SMS_REGION || "ap-guangzhou",
  profile: {
    httpProfile: {
      reqMethod: "POST",
      reqTimeout: 30,
      endpoint: "sms.tencentcloudapi.com",
    },
  },
});

/**
 * 发送短信
 * @param phone 手机号（不带 +86）
 * @param templateId 模板 ID
 * @param params 模板参数列表
 */
export async function sendSms(phone: string, templateId: string, params: string[]): Promise<void> {
  const res = await client.SendSms({
    SmsSdkAppId: process.env.TENCENT_SMS_APP_ID as string,
    SignName: process.env.TENCENT_SMS_SIGN_NAME as string,
    TemplateId: templateId,
    TemplateParamSet: params,
    PhoneNumberSet: [`+86${phone}`],
    SessionContext: "",
    ExtendCode: "",
    SenderId: "",
  });

  const sendStatus = res.SendStatusSet?.[0];
  if (!sendStatus || sendStatus.Code !== "Ok") {
    throw new Error(`短信发送失败: ${sendStatus?.Message ?? "未知错误"}`);
  }
}0

export async function trySendWarningSms(userId: number): Promise<{ state: boolean; message: string }> {
  try {
    const warningValue = await redis.get<string>(WARNING_ENABLED_KEY(userId));
    if (warningValue === null) {
      return { state: false, message: "未开启预警" };
    }

    const smsSent = await redis.get(SMS_SENT_KEY(userId));
    if (smsSent !== null) {
      return { state: false, message: "短信已发送，请勿重复触发" };
    }

    const userData = await knex("t_user").where({ id: userId }).select("phone", "totalPoints").first<{ phone?: string; totalPoints?: number }>();
    if (!userData?.phone) {
      return { state: false, message: "用户未绑定手机号，无法发送短信" };
    }

    const earlyWarningValue = Number(warningValue);
    const totalPoints = Number(userData.totalPoints ?? 0);
    if (totalPoints >= earlyWarningValue) {
      return { state: false, message: "当前积分未低于预警值" };
    }

    // TODO: 在这里补充实际发短信逻辑
    await sendSms(userData.phone, process.env.TENCENT_SMS_WARNING_TEMPLATE_ID as string, [String(totalPoints), String(earlyWarningValue)]);
    await redis.set(SMS_SENT_KEY(userId), "1", "24h");
    return { state: true, message: "短信发送成功" };
  } catch (e) {
    return { state: false, message: "短信发送失败" };
  }
}
