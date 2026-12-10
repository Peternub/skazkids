import Link from "next/link";
import { redirect } from "next/navigation";
import { getCodeEmail, requestSignInCode, signInWithCode } from "@/app/actions/auth";
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { isAuthEmailEnabled, isAuthEnabled } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export default async function CodeLoginPage({ searchParams }: {
  searchParams: Promise<{ sent?: string }>;
}) {
  if (!isAuthEnabled() || !isAuthEmailEnabled()) redirect("/auth/login");
  const { sent } = await searchParams;
  const email = await getCodeEmail();
  const codeRequested = sent === "1" && Boolean(email);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <section className="w-full max-w-xl rounded-lg border border-[var(--border-soft)] bg-[var(--surface-primary)] p-5 sm:p-8">
        <h1 className="text-3xl font-semibold text-[var(--text-main)]">Вход по коду</h1>
        <p className="mt-3 leading-7 text-[var(--text-soft)]">
          {codeRequested
            ? "Если почта подтверждена, на неё придёт шестизначный код. Он действует 10 минут."
            : "Укажите подтверждённый email аккаунта. Мы пришлём код для входа."}
        </p>
        <EmailCodeForm
          action={codeRequested ? signInWithCode : requestSignInCode}
          mode={codeRequested ? "login" : "request"}
          email={email}
        />
        <div className="mt-6 flex flex-wrap gap-4 text-sm font-medium text-[var(--logo-text)]">
          <Link href="/auth/login">Войти с паролем</Link>
          {codeRequested ? <Link href="/auth/login/code">Запросить код ещё раз</Link> : null}
        </div>
      </section>
    </main>
  );
}
