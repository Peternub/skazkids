import "server-only";

import { canCreateEpisode, canCreateSeries } from "@/lib/billing/series-access";
import { queryDatabase } from "@/lib/db/client";
import { getEpisodePackBalances, getMonthlyEpisodeAccess } from "@/lib/data/billing";
import { getStarterOfferStatus } from "@/lib/payments/starter-offer";

export async function hasEpisodeAccess(userId: string, seriesId: string) {
  const { rows } = await queryDatabase<Parameters<typeof canCreateEpisode>[0]>(
    `select public.has_monthly_episode_access(s.user_id, s.pack_premium) as monthly,
            s.uses_episode_pack as "usesPack",
            case when s.pack_premium then p.premium_episode_pack_balance
                 else p.episode_pack_balance end as balance,
            exists (
              select 1 from public.starter_offer_orders o
              where o.user_id = s.user_id and o.series_id = s.id
                and o.status = 'used' and o.paid_at is not null and s.planned_episodes = 3
                and o.completed_episodes < s.planned_episodes
            ) as starter
     from public.story_series s join public.profiles p on p.id = s.user_id
     where s.user_id = $1 and s.id = $2`,
    [userId, seriesId]
  );
  return rows[0] ? canCreateEpisode(rows[0]) : false;
}

export async function getSeriesCreationAccess(userId: string) {
  const [monthlyAccess, starterOfferStatus, balances] = await Promise.all([
    getMonthlyEpisodeAccess(userId),
    getStarterOfferStatus(userId),
    getEpisodePackBalances(userId)
  ]);

  return {
    allowed: canCreateSeries({
      hasActiveSubscription: monthlyAccess.standard,
      starterOfferStatus,
      episodePackBalance: balances.standard + balances.premium
    }),
    starterOfferStatus,
    balances,
    allowsStandard: monthlyAccess.standard || balances.standard > 0,
    allowsPremium: monthlyAccess.premium || balances.premium > 0
  };
}
