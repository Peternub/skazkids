import { z } from "zod";
import { INVALID_CODE_MESSAGE } from "@/lib/auth/messages";

const emailSchema = z.string().trim().toLowerCase().email("Введите корректный email");
const passwordSchema = z
  .string()
  .min(8, "Пароль должен содержать минимум 8 символов")
  .max(128, "Пароль не должен быть длиннее 128 символов");
const nameSchema = z
  .string()
  .trim()
  .min(2, "Введите минимум 2 символа")
  .max(40, "Слишком длинное значение");

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordSchema
});

export const passwordResetRequestSchema = z.object({ email: emailSchema });

export const accountDetailsSchema = passwordResetRequestSchema.extend({
  firstName: nameSchema,
  lastName: nameSchema
});

export const signUpSchema = accountDetailsSchema.extend({ password: passwordSchema });

export const verificationCodeSchema = z.string().trim().regex(/^\d{6}$/u, INVALID_CODE_MESSAGE);

export const emailCodeSchema = passwordResetRequestSchema.extend({ code: verificationCodeSchema });

export const updatePasswordSchema = emailCodeSchema
  .extend({
    password: passwordSchema,
    passwordConfirm: passwordSchema
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    message: "Пароли не совпадают"
  });
