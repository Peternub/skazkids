import "server-only";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import { sendAuthCode } from "@/lib/auth/email";
import { getDatabasePool, queryDatabase } from "@/lib/db/client";
import { signInSchema, signUpSchema } from "@/lib/validators/auth";

const lifetimeSeconds = 600;
const challengeKind = z.enum(["login", "registration"]);
const challengeInput = z.discriminatedUnion("kind", [
  signInSchema.extend({ kind: z.literal("login") }),
  signUpSchema.extend({ kind: z.literal("registration") })
]);
const storedChallenge = z.object({
  email: z.string(),
  passwordHash: z.string(),
  name: z.string().optional(),
  userId: z.string().optional(),
  digest: z.string(),
  attempts: z.number().int()
});

function challengeDigest(secret: string, id: string, code: string) {
  return createHmac("sha256", secret).update(`skazkids:email:${id}:${code}`).digest();
}

async function consumeChallenge(id: string, kind: z.infer<typeof challengeKind>, digest: Buffer) {
  const db = await getDatabasePool().connect();
  try {
    await db.query("begin");
    const { rows } = await db.query<{ value: string }>(
      `select value from "verification"
       where id = $1 and identifier = $2 and "expiresAt" > now()
       for update`,
      [id, `skazkids:auth:${kind}`]
    );
    if (!rows[0]) {
      await db.query("commit");
      return null;
    }
    const challenge = storedChallenge.parse(JSON.parse(rows[0].value));
    const matches = timingSafeEqual(Buffer.from(challenge.digest, "hex"), digest);
    if (matches || challenge.attempts === 2) {
      await db.query('delete from "verification" where id = $1', [id]);
    } else {
      challenge.attempts += 1;
      await db.query('update "verification" set value = $2 where id = $1', [id, JSON.stringify(challenge)]);
    }
    await db.query("commit");
    return matches ? challenge : null;
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
  }
}

export const emailChallenge = {
  id: "skazkids-email-challenge",
  endpoints: {
    beginEmailChallenge: createAuthEndpoint(
      "/email-challenge/begin",
      { method: "POST", body: challengeInput },
      async (ctx) => {
        const { kind, email, password } = ctx.body;
        const adapter = ctx.context.internalAdapter;
        const existing = await adapter.findUserByEmail(email, { includeAccounts: true });
        let passwordHash: string;

        if (kind === "login") {
          const hash = existing?.accounts.find((account) => account.providerId === "credential")?.password;
          if (!hash) await ctx.context.password.hash(password);
          if (!hash || !(await ctx.context.password.verify({ hash, password }))) {
            throw new APIError("UNAUTHORIZED");
          }
          passwordHash = hash;
        } else {
          if (existing) throw new APIError("CONFLICT");
          passwordHash = await ctx.context.password.hash(password);
        }

        const id = randomUUID();
        const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
        const challenge: z.infer<typeof storedChallenge> = {
          email,
          passwordHash,
          userId: existing?.user.id,
          name: kind === "registration" ? `${ctx.body.firstName} ${ctx.body.lastName}` : undefined,
          digest: challengeDigest(ctx.context.secret, id, code).toString("hex"),
          attempts: 0
        };

        await queryDatabase(
          `delete from "verification" where identifier in ('skazkids:auth:login', 'skazkids:auth:registration')
           and "expiresAt" <= now()`
        );
        await queryDatabase(
          `insert into "verification" (id, identifier, value, "expiresAt")
           values ($1, $2, $3, now() + ($4 * interval '1 second'))`,
          [id, `skazkids:auth:${kind}`, JSON.stringify(challenge), lifetimeSeconds]
        );
        try {
          await sendAuthCode(email, code, kind);
        } catch (error) {
          await queryDatabase('delete from "verification" where id = $1', [id]);
          throw error;
        }
        return ctx.json({ id });
      }
    ),
    completeEmailChallenge: createAuthEndpoint(
      "/email-challenge/complete",
      {
        method: "POST",
        body: z.object({ id: z.string().uuid(), kind: challengeKind, code: z.string().regex(/^\d{6}$/u) })
      },
      async (ctx) => {
        const { id, kind, code } = ctx.body;
        const challenge = await consumeChallenge(id, kind, challengeDigest(ctx.context.secret, id, code));
        if (!challenge) throw new APIError("BAD_REQUEST");

        const adapter = ctx.context.internalAdapter;
        let user;
        if (kind === "login") {
          const existing = await adapter.findUserByEmail(challenge.email, { includeAccounts: true });
          const hash = existing?.accounts.find((account) => account.providerId === "credential")?.password;
          if (!existing || existing.user.id !== challenge.userId || hash !== challenge.passwordHash) {
            throw new APIError("UNAUTHORIZED");
          }
          user = existing.user.emailVerified
            ? existing.user
            : await adapter.updateUser(existing.user.id, { emailVerified: true });
        } else {
          const { rows } = await queryDatabase<{ id: string }>(
            `with registered as (
               insert into "user" (name, email, "emailVerified") values ($1, $2, true)
               on conflict (email) do nothing returning id
             ), credential as (
               insert into "account" ("accountId", "providerId", "userId", password, "updatedAt")
               select id::text, 'credential', id, $3, now() from registered returning "userId"
             )
             insert into public.profiles (id, email)
             select "userId", $2 from credential returning id`,
            [challenge.name, challenge.email, challenge.passwordHash]
          );
          if (!rows[0]) throw new APIError("CONFLICT");
          user = await adapter.findUserById(rows[0].id);
        }
        if (!user) throw new APIError("UNAUTHORIZED");
        const session = await adapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ success: true });
      }
    )
  }
};
