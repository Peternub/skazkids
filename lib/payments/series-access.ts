import "server-only";

import { canCreateSeries } from "@/lib/billing/series-access";
import { getEpisodePackBalances, getMonthlyEpisodeAccess } from "@/lib/data/billing";
import { getStarterOfferStatus } from "@/lib/payments/starter-offer";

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
