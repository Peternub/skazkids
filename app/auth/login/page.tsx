import { hasPendingAuthCode, signIn } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { getAuthReturnPath } from "@/lib/auth/return-path";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    reason?: string;
    password?: string;
    next?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, reason, password, next } = await searchParams;
  const returnPath = getAuthReturnPath(next);
  const initialError =
    error === "callback"
      ? `Не удалось подтвердить ссылку${reason ? `: ${reason}` : "."}`
      : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <AuthForm
        action={signIn.bind(null, returnPath)}
        title="Вход в кабинет"
        description="Войдите, чтобы создавать персональные сериалы и хранить серии."
        submitLabel="Войти"
        alternateHref={returnPath ? `/auth/sign-up?next=${encodeURIComponent(returnPath)}` : "/auth/sign-up"}
        alternateLabel="Создать аккаунт"
        alternateText="Еще нет аккаунта?"
        initialError={initialError}
        initialSuccess={password === "confirmed" ? "Email подтверждён. Войдите с новым паролем." : undefined}
        recoveryHref="/auth/forgot-password"
        initialCodeRequired={await hasPendingAuthCode("login")}
      />
    </main>
  );
}
