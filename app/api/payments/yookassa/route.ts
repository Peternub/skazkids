import { z } from "zod";
import { acceptPaymentNotification } from "@/lib/payments/checkout";
import { getYooKassaConfig, yooKassaPaymentId } from "@/lib/payments/yookassa";

const notification = z.object({
  type: z.literal("notification"),
  event: z.enum(["payment.succeeded", "payment.canceled"]),
  object: z.object({ id: yooKassaPaymentId, metadata: z.object({ checkout_id: z.string().uuid().optional() }).optional() })
});

export async function POST(request: Request) {
  const config = getYooKassaConfig();
  if (!config) return new Response(null, { status: 503 });
  const input = notification.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });

  try {
    await acceptPaymentNotification(config, input.data.object.id, input.data.object.metadata?.checkout_id);
    return new Response(null, { status: 200 });
  } catch {
    console.error("Не удалось обработать уведомление ЮKassa");
    return new Response(null, { status: 503 });
  }
}
