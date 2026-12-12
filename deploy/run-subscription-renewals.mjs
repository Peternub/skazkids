const secret = process.env.BILLING_RENEWAL_JOB_KEY;
if (!secret || secret.length < 32) throw new Error("Укажите ключ задачи автопродления");
const response = await fetch("http://127.0.0.1:3000/api/jobs/subscription-renewals", {
  method: "POST",
  headers: { Authorization: `Bearer ${secret}` },
  signal: AbortSignal.timeout(105_000)
});
if (!response.ok) throw new Error(`Задача автопродления завершилась с HTTP ${response.status}`);
