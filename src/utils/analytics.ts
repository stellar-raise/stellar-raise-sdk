import type { CrowdfundEvent } from "../events";

export interface DailyContributionBucket {
  date: string;
  amount: bigint;
  count: number;
}

export interface CampaignEventAnalytics {
  totalContributed: bigint;
  totalRefunded: bigint;
  totalWithdrawn: bigint;
  totalFeesTransferred: bigint;
  contributionCount: number;
  uniqueBackers: string[];
  dailyContributions: DailyContributionBucket[];
  goalReached: boolean;
  cancelled: boolean;
}

/**
 * Aggregates decoded `CrowdfundEvent` records into summary analytics and
 * daily contribution buckets.
 */
export function aggregateCampaignAnalytics(
  events: CrowdfundEvent[]
): CampaignEventAnalytics {
  let totalContributed = 0n;
  let totalRefunded = 0n;
  let totalWithdrawn = 0n;
  let totalFeesTransferred = 0n;
  let contributionCount = 0;
  let goalReached = false;
  let cancelled = false;

  const backers = new Set<string>();
  const buckets = new Map<string, { amount: bigint; count: number }>();

  for (const ev of events) {
    switch (ev.type) {
      case "contributed": {
        totalContributed += ev.amount;
        contributionCount += 1;
        backers.add(ev.backer);
        const date = ev.ledgerClosedAt
          ? ev.ledgerClosedAt.slice(0, 10)
          : `ledger-${ev.ledger}`;
        const existing = buckets.get(date) ?? { amount: 0n, count: 0 };
        existing.amount += ev.amount;
        existing.count += 1;
        buckets.set(date, existing);
        break;
      }
      case "refunded":
        totalRefunded += ev.amount;
        break;
      case "withdrawn":
        totalWithdrawn += ev.amount;
        break;
      case "fee_transferred":
        totalFeesTransferred += ev.fee;
        break;
      case "goal_reached":
        goalReached = true;
        break;
      case "cancelled":
        cancelled = true;
        break;
      default:
        break;
    }
  }

  const dailyContributions: DailyContributionBucket[] = Array.from(
    buckets.entries()
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      date,
      amount: data.amount,
      count: data.count,
    }));

  return {
    totalContributed,
    totalRefunded,
    totalWithdrawn,
    totalFeesTransferred,
    contributionCount,
    uniqueBackers: Array.from(backers),
    dailyContributions,
    goalReached,
    cancelled,
  };
}
