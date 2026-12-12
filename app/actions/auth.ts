"use server";

import { parseSetCookieHeader } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocalAuthEnv, isAuthEmailEnabled, isAuthEnabled } from "@/lib/auth/config";
import { getAuthReturnPath } from "@/lib/auth/return-path";
import {
  passwordResetRequestSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
  verificationCodeSchema
} from "@/lib/validators/auth";

export type AuthActionState = {
  error?: string;
  success?: string;
  codeRequired?: boolean;
};

type AuthFlow = "login" | "registration";

const AUTH_DISABLED_MESSAGE =
  "Регистрация и вход временно закрыты до подключения защищённого HTTPS-соединения.";
const AUTH_EMAIL_UNAVAILABLE = "Почта временно недоступна. Попробуйте ещё раз позже.";
const AUTH_RATE_LIMITED = "Слишком много попыток. Подождите несколько минут и попробуйте снова.";
const CODE_EMAIL_COOKIE = "skazkids-code-email";
const PASSWORD_CODE_PATH = "/auth/update-password";
const INVALID_CODE_MESSAGE = "Код неверен или истёк. Проверьте код или запросите новый.";

const authSteps = {
  login: { cookie: "skazkids-login-challenge", path: "/auth/login" },
  registration: { cookie: "skazkids-registration-challenge", path: "/auth/sign-up" }
} as const;

async function postAuth(
  path:
    | "/email-otp/request-password-reset"
    | "/email-otp/reset-password"
    | "/email-challenge/begin"
    | "/email-challenge/complete",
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

export async function hasPendingAuthCode(kind: AuthFlow) {
  return isAuthEmailEnabled() && (await cookies()).has(authSteps[kind].cookie);
}

export async function getCodeEmail() {
  return (await cookies()).get(CODE_EMAIL_COOKIE)?.value ?? "";
}

async function beginEmailChallenge(kind: AuthFlow, details: Record<string, string>): Promise<AuthActionState> {
  const result = await postAuth("/email-challenge/begin", { ...details, kind });
  if (result.status === 429) return { error: AUTH_RATE_LIMITED };
  if (result.status === 401) return { error: "Неверный email или пароль." };
  if (result.status === 409) return { error: "Для этого email уже есть аккаунт. Войдите или восстановите пароль." };
  if (!result.ok) return { error: AUTH_EMAIL_UNAVAILABLE };

  const { id } = await result.json() as { id: string };
  const { cookie, path } = authSteps[kind];
  (await cookies()).set(cookie, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.BETTER_AUTH_URL?.startsWith("https://"),
    maxAge: 600,
    path
  });
  return { codeRequired: true };
}

async function handleEmailChallengeStep(kind: AuthFlow, formData: FormData, returnPath: string) {
  const step = formData.get("restart") === "1" ? "restart" : formData.get("step");
  if (step !== "restart" && step !== "verify") return null;

  const { cookie, path } = authSteps[kind];
  const browserCookies = await cookies();
  if (step === "restart") {
    browserCookies.delete({ name: cookie, path });
    return { codeRequired: false };
  }
  const id = browserCookies.get(cookie)?.value;
  if (!id) return { codeRequired: false, error: "Срок действия кода истёк. Запросите новый код." };
  const code = verificationCodeSchema.safeParse(formData.get("code"));
  if (!code.success) return { codeRequired: true, error: code.error.issues[0]?.message ?? INVALID_CODE_MESSAGE };

  const result = await postAuth("/email-challenge/complete", { id, kind, code: code.data });
  if (result.status === 429) return { codeRequired: true, error: AUTH_RATE_LIMITED };
  if (result.status === 409) {
    browserCookies.delete({ name: cookie, path });
    return { codeRequired: false, error: "Для этого email уже есть аккаунт. Войдите или восстановите пароль." };
  }
  if (result.status >= 500) return { codeRequired: true, error: "Не удалось подтвердить код. Попробуйте ещё раз." };
  if (!result.ok) return { codeRequired: true, error: INVALID_CODE_MESSAGE };

  const sessionHeaders = result.headers.get("set-cookie");
  if (!sessionHeaders) return { codeRequired: false, error: "Не удалось открыть кабинет. Запросите новый код." };
  for (const [name, sessionCookie] of parseSetCookieHeader(sessionHeaders)) {
    browserCookies.set(name, sessionCookie.value, {
      maxAge: sessionCookie["max-age"],
      expires: sessionCookie.expires,
      domain: sessionCookie.domain,
      path: sessionCookie.path,
      secure: sessionCookie.secure,
      httpOnly: sessionCookie.httponly,
      sameSite: sessionCookie.samesite
    });
  }
  browserCookies.delete({ name: cookie, path });
  redirect(returnPath);
}

export async function signIn(
  nextPath: string | undefined,
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isAuthEnabled()) return { error: AUTH_DISABLED_MESSAGE };
  const returnPath = getAuthReturnPath(nextPath) ?? "/dashboard";
  const emailEnabled = isAuthEmailEnabled();
  if (emailEnabled) {
    const step = await handleEmailChallengeStep("login", formData, returnPath);
    if (step) return step;
  }

  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password")
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введённые данные."
    };
  }

  if (emailEnabled) return beginEmailChallenge("login", parsed.data);

  const { localAuth } = await import("@/lib/auth/local");

  try {
    await localAuth.api.signInEmail({
      body: parsed.data,
      headers: await headers()
    });
  } catch {
    return { error: "Неверный email или пароль." };
  }

  redirect(returnPath);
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
  nextPath: string | undefined,
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isAuthEnabled()) return { error: AUTH_DISABLED_MESSAGE };
  const returnPath = getAuthReturnPath(nextPath) ?? "/dashboard";
  const emailEnabled = isAuthEmailEnabled();
  if (emailEnabled) {
    const step = await handleEmailChallengeStep("registration", formData, returnPath);
    if (step) return step;
  }

  const input = {
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password")
  };
  const parsed = signUpSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введённые данные."
    };
  }

  if (emailEnabled) return beginEmailChallenge("registration", parsed.data);

  const { firstName, lastName, email, password } = parsed.data;
  const { localAuth } = await import("@/lib/auth/local");

  try {
    await localAuth.api.signUpEmail({
      body: {
        name: `${firstName} ${lastName}`,
        email,
        password
      },
      headers: await headers()
    });
  } catch {
    return {
      error: "Не удалось зарегистрироваться. Возможно, этот email уже используется."
    };
  }

  redirect(returnPath);
}

export async function signOut() {
  if (isAuthEnabled()) {
    const { localAuth } = await import("@/lib/auth/local");
    await localAuth.api.signOut({ headers: await headers() });
  }

  redirect("/auth/login");
}
