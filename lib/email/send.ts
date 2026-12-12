import "server-only";
import nodemailer from "nodemailer";
import { z } from "zod";

const emailConfig = z.object({
  smtpUrl: z.string().url().refine((value) => /^smtps?:\/\//u.test(value)),
  sender: z.string().email()
});

export async function sendSiteEmail(to: string, subject: string, text: string) {
  const config = emailConfig.parse({ smtpUrl: process.env.AUTH_SMTP_URL, sender: process.env.AUTH_EMAIL_FROM });
  const url = new URL(config.smtpUrl);
  const secure = url.protocol === "smtps:";
  const localPostfix = !secure && url.hostname === "127.0.0.1" && !url.username && !url.password;
  const transporter = nodemailer.createTransport({
    host: url.hostname,
    port: url.port ? Number(url.port) : secure ? 465 : 587,
    secure,
    requireTLS: !secure && !localPostfix,
    auth: url.username ? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) } : undefined,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000
  });
  await transporter.sendMail({ from: { name: "SkazKIDS", address: config.sender }, to, subject, text });
}
