import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { getLocalAuthEnv, isAuthEmailEnabled } from "@/lib/auth/config";
import { sendAuthCode } from "@/lib/auth/email";
import {
  hashLocalPassword,
  verifyLocalPassword
} from "@/lib/auth/password";

const authEnv = getLocalAuthEnv();
const emailEnabled = isAuthEmailEnabled();
const authDatabase = new Pool({
  connectionString: authEnv.DATABASE_URL,
  max: Math.min(authEnv.DATABASE_POOL_MAX, 4),
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000
});

export const auth = betterAuth({
  appName: "SkazKIDS",
  basePath: "/api/auth",
  baseURL: authEnv.BETTER_AUTH_URL,
  database: authDatabase,
  secret: authEnv.BETTER_AUTH_SECRET,
  advanced: {
    cookiePrefix: "skazkids",
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    database: {
      generateId: "uuid"
    }
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: emailEnabled,
    revokeSessionsOnPasswordReset: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    password: {
      hash: hashLocalPassword,
      verify: verifyLocalPassword
    }
  },
  emailVerification: { sendOnSignUp: false },
  disabledPaths: emailEnabled ? [
    "/send-verification-email",
    "/verify-email",
    "/sign-in/email-otp",
    "/email-otp/send-verification-otp",
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/forget-password/email-otp"
  ] : [],
  rateLimit: {
    enabled: true,
    customRules: {
      "/sign-up/email": { window: 300, max: 8 },
      "/email-otp/request-password-reset": { window: 300, max: 5 }
    }
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await authDatabase.query(
            `
              insert into public.profiles (id, email)
              values ($1, $2)
              on conflict (id) do update
              set email = excluded.email
            `,
            [user.id, user.email]
          );
        }
      },
      delete: {
        after: async (user) => {
          await authDatabase.query(
            "delete from public.profiles where id = $1",
            [user.id]
          );
        }
      }
    }
  },
  plugins: [
    ...(emailEnabled ? [emailOTP({
      expiresIn: 600,
      allowedAttempts: 3,
      storeOTP: "encrypted",
      resendStrategy: "reuse",
      async sendVerificationOTP({ email, otp }) {
        await sendAuthCode(email, otp);
      }
    })] : []),
    nextCookies()
  ]
});

export const localAuth = auth;
