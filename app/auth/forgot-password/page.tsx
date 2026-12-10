import Link from "next/link";
import { requestPasswordReset } from "@/app/actions/auth";
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { getCurrentUser } from "@/lib/auth/server";

export default async function ForgotPasswordPage({ searchParams }: {
  searchParams: Promise<{ change?: string }>;
}) {
  const { change } = await searchParams;
  const user = change === "1" ? await getCurrentUser() : null;
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <section className="w-full max-w-xl rounded-lg border border-[var(--border-soft)] bg-[var(--surface-primary)] p-5 sm:p-8">
        <h1 className="text-3xl font-semibold text-[var(--text-main)]">{user ? "Смена пароля" : "Восстановление пароля"}</h1>
        <p className="mt-3 leading-7 text-[var(--text-soft)]">Укажите email аккаунта. Если он зарегистрирован, мы пришлём код из шести цифр.</p>
        <EmailCodeForm action={requestPasswordReset} mode="request" email={user?.email ?? undefined} />
        <Link href={user ? "/dashboard" : "/auth/login"} className="mt-6 inline-flex text-sm font-medium text-[var(--logo-text)]">
          {user ? "Вернуться в кабинет" : "Вернуться ко входу"}
        </Link>
      </section>
    </main>
  );
}
