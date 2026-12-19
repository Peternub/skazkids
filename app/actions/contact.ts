"use server";

import { headers } from "next/headers";
import { sendContactMessageToTelegram } from "@/lib/telegram/contact";
import { allowContactRequest } from "@/lib/validators/contact-limit";
import { contactSchema } from "@/lib/validators/contact";

type ContactActionState = {
  error?: string;
  success?: string;
};

export async function sendContactRequest(
  _prevState: ContactActionState,
  formData: FormData
): Promise<ContactActionState> {
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    contact: formData.get("contact"),
    message: formData.get("message"),
    website: formData.get("website")
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введенные данные"
    };
  }

  const ip = (await headers()).get("x-real-ip") ?? "local";
  if (!allowContactRequest(ip)) {
    return { error: "Слишком много обращений. Повторите отправку через 10 минут." };
  }

  try {
    await sendContactMessageToTelegram(parsed.data);
  } catch (error) {
    console.error("Не удалось отправить обращение в Telegram", error);

    return {
      error: "Не удалось отправить сообщение. Попробуйте еще раз немного позже."
    };
  }

  return {
    success: "Сообщение отправлено. Мы свяжемся с вами по указанному контакту."
  };
}
