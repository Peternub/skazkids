import { signIn } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { isAuthEmailEnabled } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    reason?: string;
    password?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, reason, password } = await searchParams;
  const initialError =
    error === "callback"
      ? `Не удалось подтвердить ссылку${reason ? `: ${reason}` : "."}`
      : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <AuthForm
        action={signIn}
        title="Вход в кабинет"
        description="Войдите, чтобы создавать персональные сериалы и хранить серии."
        submitLabel="Войти"
        alternateHref="/auth/sign-up"
        alternateLabel="Создать аккаунт"
        alternateText="Еще нет аккаунта?"
        initialError={initialError}
        initialSuccess={password === "confirmed" ? "Email подтверждён. Войдите с новым паролем." : undefined}
        recoveryHref="/auth/forgot-password"
        codeSignInHref={isAuthEmailEnabled() ? "/auth/login/code" : undefined}
      />
    </main>
  );
}
