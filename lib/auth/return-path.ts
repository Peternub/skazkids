import { getMagicPlan } from "@/lib/config/pricing";

export function getAuthReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (value === "/series/new") return value;

  const checkout = /^\/billing\/checkout\/([a-z0-9-]+)$/.exec(value);
  if (checkout && getMagicPlan(checkout[1])) return value;
  if (/^\/billing\/return\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) return value;
  return undefined;
}
