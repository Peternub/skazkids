export const SERIES_CREATION_NOTICE = "series-subscription-required";
export const SERIES_CREATION_REDIRECT = `/billing?notice=${SERIES_CREATION_NOTICE}`;

export function canCreateEpisode(access: {
  monthly: boolean;
  starter: boolean;
  usesPack: boolean;
  balance: number;
}) {
  return access.monthly || access.starter || (access.usesPack && access.balance > 0);
}

export function canCreateSeries(input: {
  hasActiveSubscription: boolean;
  episodePackBalance?: number;
  starterOfferStatus: "available" | "pending" | "ready" | "used";
}) {
  return input.hasActiveSubscription || input.starterOfferStatus === "ready" || (input.episodePackBalance ?? 0) > 0;
}
