import "server-only";
import { APIError } from "better-auth/api";
import nodemailer from "nodemailer";
import { z } from "zod";

const emailConfig = z.object({
  smtpUrl: z.string().url().refine((value) => /^smtps?:\/\//u.test(value)),
  sender: z.string().email()
});

export async function sendAuthCode(recipient: string, code: string, purpose: "login" | "registration" | "password") {
  const config = emailConfig.safeParse({
    smtpUrl: process.env.AUTH_SMTP_URL,
    sender: process.env.AUTH_EMAIL_FROM
  });
  if (!config.success) throw new Error("AUTH_SMTP_NOT_CONFIGURED");

  const url = new URL(config.data.smtpUrl);
  const secure = url.protocol === "smtps:";
  const localPostfix = !secure && url.hostname === "127.0.0.1" && !url.username && !url.password;
  const transporter = nodemailer.createTransport({
    host: url.hostname,
    port: url.port ? Number(url.port) : secure ? 465 : 587,
    secure,
    requireTLS: !secure && !localPostfix,
    auth: url.username ? {
      user: decodeURIComponent(url.username),
      pass: decodeURIComponent(url.password)
    } : undefined,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000
  });

  const templates = {
    login: { subject: "Код для входа в SkazKIDS", action: "входа в аккаунт" },
    registration: { subject: "Подтвердите регистрацию в SkazKIDS", action: "подтверждения регистрации" },
    password: { subject: "Код для смены пароля SkazKIDS", action: "смены пароля" }
  };
  const { subject, action } = templates[purpose];
  try {
    await transporter.sendMail({
      from: { name: "SkazKIDS", address: config.data.sender },
      to: recipient,
      subject,
      text: `Ваш код для ${action}: ${code}. Он действует 10 минут. Если вы не запрашивали код, просто пропустите это письмо.`
    });
  } catch {
    console.error("SMTP не принял письмо SkazKIDS");
    throw new APIError("SERVICE_UNAVAILABLE", { message: "AUTH_EMAIL_UNAVAILABLE" });
  }
}
