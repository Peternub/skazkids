import { signUp } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { isAuthEmailEnabled } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  const emailEnabled = isAuthEmailEnabled();
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <AuthForm
        action={signUp}
        title="Регистрация"
        description={emailEnabled ? "Укажите email. Мы пришлём код, чтобы подтвердить адрес и установить пароль." : "Создайте аккаунт, чтобы получить доступ к персональным сериалам."}
        submitLabel={emailEnabled ? "Получить код" : "Зарегистрироваться"}
        alternateHref="/auth/login"
        alternateLabel="Войти"
        alternateText="Уже есть аккаунт?"
        showNameFields
        showPassword={!emailEnabled}
      />
    </main>
  );
}
