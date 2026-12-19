"use client";

import { INVALID_CODE_MESSAGE } from "@/lib/auth/messages";

export function EmailCodeInput({ className }: { className: string }) {
  return (
    <input
      className={className}
      type="text"
      name="code"
      autoComplete="one-time-code"
      inputMode="numeric"
      pattern="[0-9]{6}"
      maxLength={6}
      required
      onInvalid={({ currentTarget }) => {
        if (currentTarget.validity.patternMismatch) {
          currentTarget.setCustomValidity(INVALID_CODE_MESSAGE);
        }
      }}
      onInput={({ currentTarget }) => currentTarget.setCustomValidity("")}
    />
  );
}
