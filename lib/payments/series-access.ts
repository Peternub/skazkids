import "server-only";

import { canCreateSeries } from "@/lib/billing/series-access";
import { getEpisodePackBalance, hasActiveSubscription } from "@/lib/data/billing";
import { getStarterOfferStatus } from "@/lib/payments/starter-offer";

export async function getSeriesCreationAccess(userId: string) {
  const [activeSubscription, starterOfferStatus, episodePackBalance] = await Promise.all([
    hasActiveSubscription(userId),
    getStarterOfferStatus(userId),
    getEpisodePackBalance(userId)
  ]);

  return {
    allowed: canCreateSeries({
      hasActiveSubscription: activeSubscription,
      starterOfferStatus,
      episodePackBalance
    }),
    starterOfferStatus,
    episodePackBalance,
    activeSubscription
  };
}
