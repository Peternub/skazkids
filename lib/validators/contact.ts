import { z } from "zod";

const contactHint = "Укажите электронную почту, телефон или Telegram в формате @username";
const email = z.string().email();

function isContact(value: string) {
  if (email.safeParse(value).success) return true;
  if (/^(?:@|(?:https?:\/\/)?t\.me\/)[a-z][a-z0-9_]{4,31}$/i.test(value)) return true;
  return /^\+?[0-9 ()-]+$/.test(value) && /^\d{10,15}$/.test(value.replace(/\D/g, ""));
}

export const contactSchema = z.object({
  name: z.string().trim().max(80, "Сократите имя до 80 символов").nullish().transform(value => value ?? ""),
  contact: z.string({ invalid_type_error: contactHint }).trim()
    .max(254, contactHint).refine(isContact, contactHint),
  message: z.string({ invalid_type_error: "Введите сообщение" }).trim()
    .min(1, "Введите сообщение").max(3000, "Сократите сообщение до 3000 символов"),
  website: z.literal("", { errorMap: () => ({ message: "Обновите страницу и повторите отправку" }) })
});
