import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/legal-document";
import { PRIVACY_POLICY_URL } from "@/lib/config/legal";

const title = "Политика использования cookie SkazKIDS";

export const metadata: Metadata = { title };

export default function CookiePolicyPage() {
  return (
    <LegalDocument
      title={title}
      intro="На сайте skazkids.ru технические файлы cookie помогают войти в аккаунт и сохранять вход при переходе между страницами."
      sections={[
        {
          title: "Какие данные сохраняет браузер",
          paragraphs: [
            "При входе, регистрации и восстановлении пароля временные cookie помогают пройти этап подтверждения почты. Они действуют до 10 минут.",
            "После входа браузер хранит идентификатор сессии. Он нужен, чтобы открывать личный кабинет и сохранять вход до выхода из аккаунта или окончания сессии.",
            "Кнопка «Понятно» сохраняет в браузере отметку о закрытии уведомления. Отметка хранится в локальном хранилище сайта до его очистки."
          ]
        },
        {
          title: "Как управлять cookie",
          paragraphs: [
            "Вы можете удалить данные сайта или запретить сохранение cookie в настройках браузера. После очистки данных потребуется снова войти в аккаунт. При блокировке технических cookie вход и подтверждение почты могут быть недоступны.",
            <>Об обработке персональных данных и способах связи читайте в <Link href={PRIVACY_POLICY_URL} className="underline">политике конфиденциальности</Link>.</>
          ]
        }
      ]}
    />
  );
}
