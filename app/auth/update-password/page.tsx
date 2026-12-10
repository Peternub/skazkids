import Link from "next/link";
import { getPasswordCodeEmail, updatePassword } from "@/app/actions/auth";
import { PasswordResetForm } from "@/components/auth/password-reset-form";

export default async function UpdatePasswordPage() {
  const email = await getPasswordCodeEmail();
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <section className="w-full max-w-xl rounded-lg border border-[var(--border-soft)] bg-[var(--surface-primary)] p-5 sm:p-8">
        <h1 className="text-3xl font-semibold text-[var(--text-main)]">Подтверждение email</h1>
        <p className="mt-3 leading-7 text-[var(--text-soft)]">
          Введите код из письма SkazKIDS и задайте пароль длиной не менее восьми символов.
        </p>
        <PasswordResetForm action={updatePassword} mode="update" email={email} />
        <Link href="/auth/forgot-password" className="mt-6 inline-flex text-sm font-medium text-[var(--logo-text)]">Запросить код ещё раз</Link>
      </section>
    </main>
  );
}
