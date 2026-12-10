"use server";

import { randomUUID } from "node:crypto";
import { parseSetCookieHeader } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocalAuthEnv, isAuthEmailEnabled, isAuthEnabled } from "@/lib/auth/config";
import {
  accountDetailsSchema,
  emailCodeSchema,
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
const CODE_EMAIL_COOKIE = "skazkids-code-email";
const PASSWORD_CODE_PATH = "/auth/update-password";
const LOGIN_CODE_PATH = "/auth/login/code";
const INVALID_CODE_MESSAGE = "Код неверен или истёк. Проверьте код или запросите новый.";

async function postAuth(
  path:
    | "/sign-up/email"
    | "/email-otp/request-password-reset"
    | "/email-otp/reset-password"
    | "/email-otp/send-verification-otp"
    | "/sign-in/email-otp",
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

  await rememberCodeEmail(email, PASSWORD_CODE_PATH);
  redirect(PASSWORD_CODE_PATH);
}

async function rememberCodeEmail(email: string, path: string) {
  (await cookies()).set(CODE_EMAIL_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.BETTER_AUTH_URL?.startsWith("https://"),
    maxAge: 600,
    path
  });
}

export async function getCodeEmail() {
  return (await cookies()).get(CODE_EMAIL_COOKIE)?.value ?? "";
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

export async function requestSignInCode(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = passwordResetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Введите корректный email." };
  if (!isAuthEnabled()) return { error: AUTH_DISABLED_MESSAGE };
  if (!isAuthEmailEnabled()) return { error: AUTH_EMAIL_UNAVAILABLE };

  const result = await postAuth("/email-otp/send-verification-otp", {
    email: parsed.data.email,
    type: "sign-in"
  });
  if (result.status === 429) return { error: AUTH_RATE_LIMITED };
  if (!result.ok) return { error: AUTH_EMAIL_UNAVAILABLE };

  await rememberCodeEmail(parsed.data.email, LOGIN_CODE_PATH);
  redirect(`${LOGIN_CODE_PATH}?sent=1`);
}

export async function signInWithCode(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = emailCodeSchema.safeParse({ email: formData.get("email"), code: formData.get("code") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? INVALID_CODE_MESSAGE };
  if (!isAuthEnabled()) return { error: AUTH_DISABLED_MESSAGE };
  if (!isAuthEmailEnabled()) return { error: AUTH_EMAIL_UNAVAILABLE };

  const result = await postAuth("/sign-in/email-otp", {
    email: parsed.data.email,
    otp: parsed.data.code
  });
  if (result.status === 429) return { error: AUTH_RATE_LIMITED };
  if (result.status >= 500) return { error: AUTH_EMAIL_UNAVAILABLE };
  if (!result.ok) return { error: INVALID_CODE_MESSAGE };

  const sessionHeaders = result.headers.get("set-cookie");
  if (!sessionHeaders) return { error: "Не удалось открыть кабинет. Запросите новый код." };
  const browserCookies = await cookies();
  for (const [name, cookie] of parseSetCookieHeader(sessionHeaders)) {
    browserCookies.set(name, cookie.value, {
      maxAge: cookie["max-age"],
      expires: cookie.expires,
      domain: cookie.domain,
      path: cookie.path,
      secure: cookie.secure,
      httpOnly: cookie.httponly,
      sameSite: cookie.samesite
    });
  }
  browserCookies.delete({ name: CODE_EMAIL_COOKIE, path: LOGIN_CODE_PATH });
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
  if (!result.ok) return { error: INVALID_CODE_MESSAGE };

  (await cookies()).delete({ name: CODE_EMAIL_COOKIE, path: PASSWORD_CODE_PATH });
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
