import "server-only";
import { APIError } from "better-auth/api";
import { sendSiteEmail } from "@/lib/email/send";

export async function sendAuthCode(recipient: string, code: string, purpose: "login" | "registration" | "password") {
  const templates = {
    login: { subject: "Код для входа в SkazKIDS", action: "входа в аккаунт" },
    registration: { subject: "Подтвердите регистрацию в SkazKIDS", action: "подтверждения регистрации" },
    password: { subject: "Код для смены пароля SkazKIDS", action: "смены пароля" }
  };
  const { subject, action } = templates[purpose];
  try {
    await sendSiteEmail(recipient, subject,
      `Ваш код для ${action}: ${code}. Он действует 10 минут. Если вы не запрашивали код, просто пропустите это письмо.`);
  } catch {
    console.error("SMTP не принял письмо SkazKIDS");
    throw new APIError("SERVICE_UNAVAILABLE", { message: "AUTH_EMAIL_UNAVAILABLE" });
  }
}
