import Link from "next/link";
import { PRIVACY_POLICY_URL } from "@/lib/config/legal";

export function PrivacyPolicyLink() {
  return (
    <p className="text-sm text-[var(--text-soft)]">
      <Link href={PRIVACY_POLICY_URL} target="_blank" rel="noopener" className="underline underline-offset-2">
        Политика обработки персональных данных
      </Link>
    </p>
  );
}
