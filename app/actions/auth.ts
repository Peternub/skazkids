"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocalAuthEnv, isAuthEmailEnabled, isAuthEnabled } from "@/lib/auth/config";
import {
  accountDetailsSchema,
  passwordResetRequestSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema
} from "@/lib/validators/auth";

type AuthActionState = {
  error?: string;
  success?: string;
};

const AUTH_DISABLED_MESSAGE =
  "Регистрация и вход временно закрыты до подключения защищённого HTTPS-соединения.";
const AUTH_EMAIL_UNAVAILABLE = "Почта временно недоступна. Попробуйте ещё раз позже.";
const AUTH_RATE_LIMITED = "Слишком много попыток. Подождите несколько минут и попробуйте снова.";
const PASSWORD_CODE_EMAIL_COOKIE = "skazkids-code-email";

async function postAuth(
  path: "/sign-up/email" | "/email-otp/request-password-reset" | "/email-otp/reset-password",
  body: Record<string, string>
) {
  const { localAuth } = await import("@/lib/auth/local");
  const origin = new URL(getLocalAuthEnv().BETTER_AUTH_URL).origin;
  const requestHeaders = new Headers({ "content-type": "application/json", origin });
  const clientIp = (await headers()).get("x-real-ip");
  if (clientIp) requestHeaders.set("x-real-ip", clientIp);

  return localAuth.handler(new Request(new URL(`/api/auth${path}`, origin), {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify(body)
  }));
}

async function sendPasswordCode(email: string) {
  const result = await postAuth("/email-otp/request-password-reset", { email });
  if (result.status === 429) return { error: AUTH_RATE_LIMITED };
  if (!result.ok) return { error: AUTH_EMAIL_UNAVAILABLE };

  (await cookies()).set(PASSWORD_CODE_EMAIL_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.BETTER_AUTH_URL?.startsWith("https://"),
    maxAge: 600,
    path: "/auth/update-password"
  });
  redirect("/auth/update-password");
}

export async function getPasswordCodeEmail() {
  return (await cookies()).get(PASSWORD_CODE_EMAIL_COOKIE)?.value ?? "";
}

export async function signIn(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password")
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введённые данные."
    };
  }

  if (!isAuthEnabled()) {
    return { error: AUTH_DISABLED_MESSAGE };
  }

  const { localAuth } = await import("@/lib/auth/local");

  try {
    await localAuth.api.signInEmail({
      body: parsed.data,
      headers: await headers()
    });
  } catch (error) {
    if (error && typeof error === "object" && "body" in error && error.body &&
      typeof error.body === "object" && "code" in error.body && error.body.code === "EMAIL_NOT_VERIFIED"
    ) {
      return { error: "Подтвердите email кодом из письма. Для этого нажмите «Забыли пароль?»." };
    }
    return { error: "Неверный email или пароль." };
  }

  redirect("/dashboard");
}

export async function requestPasswordReset(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = passwordResetRequestSchema.safeParse({
    email: formData.get("email")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте email" };
  }

  if (!isAuthEnabled()) {
    return { error: AUTH_DISABLED_MESSAGE };
  }

  if (!isAuthEmailEnabled()) return { error: AUTH_EMAIL_UNAVAILABLE };

  return sendPasswordCode(parsed.data.email);
}

export async function updatePassword(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = updatePasswordSchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
    password: formData.get("password"),
    passwordConfirm: formData.get("passwordConfirm")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте новый пароль" };
  }

  if (!isAuthEnabled()) return { error: AUTH_DISABLED_MESSAGE };
  if (!isAuthEmailEnabled()) return { error: AUTH_EMAIL_UNAVAILABLE };

  const result = await postAuth("/email-otp/reset-password", {
    email: parsed.data.email,
    otp: parsed.data.code,
    password: parsed.data.password
  });
  if (result.status === 429) return { error: AUTH_RATE_LIMITED };
  if (result.status >= 500) return { error: AUTH_EMAIL_UNAVAILABLE };
  if (!result.ok) return { error: "Код неверен или истёк. Проверьте код или запросите новый." };

  (await cookies()).delete({ name: PASSWORD_CODE_EMAIL_COOKIE, path: "/auth/update-password" });
  redirect("/auth/login?password=confirmed");
}

export async function signUp(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const emailEnabled = isAuthEmailEnabled();
  const input = {
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password")
  };
  const parsed = (emailEnabled ? accountDetailsSchema : signUpSchema).safeParse(input);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введённые данные."
    };
  }

  if (!isAuthEnabled()) {
    return { error: AUTH_DISABLED_MESSAGE };
  }

  const { firstName, lastName, email } = parsed.data;
  if (emailEnabled) {
    // Пароль устанавливается вместе с кодом, который подтверждает владение почтой.
    const result = await postAuth("/sign-up/email", {
      name: `${firstName} ${lastName}`,
      email,
      password: randomUUID()
    });
    if (result.status === 429) return { error: AUTH_RATE_LIMITED };
    if (!result.ok) return { error: "Не удалось начать регистрацию. Попробуйте ещё раз позже." };
    return sendPasswordCode(email);
  }

  if (!("password" in parsed.data) || typeof parsed.data.password !== "string") {
    return { error: "Введите пароль." };
  }
  const { localAuth } = await import("@/lib/auth/local");

  try {
    await localAuth.api.signUpEmail({
      body: {
        name: `${firstName} ${lastName}`,
        email,
        password: parsed.data.password
      },
      headers: await headers()
    });
  } catch {
    return {
      error: "Не удалось зарегистрироваться. Возможно, этот email уже используется."
    };
  }

  redirect("/dashboard");
}

export async function signOut() {
  if (isAuthEnabled()) {
    const { localAuth } = await import("@/lib/auth/local");
    await localAuth.api.signOut({ headers: await headers() });
  }

  redirect("/auth/login");
}
