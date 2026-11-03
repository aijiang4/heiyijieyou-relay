import nodemailer from "nodemailer";

// 创建 SMTP 连接池
const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST as string,
  port: Number(process.env.SMTP_PORT) || 465,
  secure: (process.env.SMTP_SECURE ?? "true") === "true",
  auth: {
    user: process.env.SMTP_USER as string,
    pass: process.env.SMTP_PASS as string,
  },
});

/**
 * 发送验证码邮件
 * @param to 收件人邮箱
 * @param code 验证码
 */
async function sendVerifyEmail(to: string, code: string): Promise<void> {
  const mailOption = {
    from: `"系统通知" <${process.env.SMTP_USER}>`,
    to,
    subject: "邮箱验证码",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="color: #1f2937; margin-bottom: 16px;">邮箱验证码</h2>
        <p style="color: #4b5563; margin-bottom: 8px;">您正在进行邮箱验证，验证码为：</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb; padding: 16px 0;">${code}</div>
        <p style="color: #6b7280; font-size: 13px; margin-top: 16px;">验证码 5 分钟内有效，请勿泄露给他人。</p>
      </div>
    `,
  };

  await transport.sendMail(mailOption);
}

export { sendVerifyEmail };

