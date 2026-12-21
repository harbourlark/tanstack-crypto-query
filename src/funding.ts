import type { PredictedFunding } from '@siebly/hyperliquid-api';
import { getHyperliquidClient } from './clients.js';
import { round } from './exchanges.js';
import type { HyperliquidFundingRate, HyperliquidFundingVenue } from './types.js';
import { validateCoins, validateLimit } from './validation.js';

export interface HyperliquidFundingRatesOptions {
  /** Only include these coins (deduplicated, order preserved). */
  coins?: ReadonlyArray<string>;
  /** Maximum number of rows after sorting. Omit to return every listed perpetual. */
  limit?: number;
  /** Sort by absolute annualised Hyperliquid funding (default) or alphabetically by coin. */
  sort?: 'funding' | 'coin';
}

function toFiniteNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapVenues(venues: PredictedFunding[1]): HyperliquidFundingVenue[] {
  return venues.map(([venue, quote]) => {
    const fundingRate = quote ? toFiniteNumber(quote.fundingRate) : null;
    const intervalHours = quote?.fundingIntervalHours ?? (quote ? 8 : null);
    const fundingAprPercent =
      fundingRate !== null && intervalHours !== null && intervalHours > 0
        ? round(fundingRate * (24 / intervalHours) * 365 * 100, 4)
        : null;
    return {
      venue,
      fundingRate,
      fundingIntervalHours: intervalHours,
      nextFundingTime: quote?.nextFundingTime ?? null,
      fundingAprPercent,
    };
  });
}

/**
 * Combines Hyperliquid live hourly funding (metaAndAssetCtxs) with predicted
 * per-venue funding rates (predictedFundings) for each listed perpetual.
 */
export async function fetchHyperliquidFundingRates(
  options: HyperliquidFundingRatesOptions = {},
): Promise<HyperliquidFundingRate[]> {
  const coins = options.coins && options.coins.length > 0 ? validateCoins(options.coins, 'coins') : [];
  const limit = options.limit !== undefined ? validateLimit(options.limit) : undefined;
  const hlClient = getHyperliquidClient();
  const [[meta, contexts], predicted] = await Promise.all([
    hlClient.getPerpAssetContexts(),
    hlClient.getPredictedFundingRates(),
  ]);

  const predictedByCoin = new Map<string, PredictedFunding[1]>();
  for (const [coin, venues] of predicted) {
    predictedByCoin.set(coin, venues);
  }

  const wanted = new Set(coins);
  const rows: HyperliquidFundingRate[] = [];
  meta.universe.forEach((asset, index) => {
    const ctx = contexts[index];
    if (!ctx || asset.isDelisted || (wanted.size > 0 && !wanted.has(asset.name))) return;
    const hourly = toFiniteNumber(ctx.funding);
    const premium = toFiniteNumber(ctx.premium);
    rows.push({
      coin: asset.name,
      markPrice: toFiniteNumber(ctx.markPx),
      oraclePrice: toFiniteNumber(ctx.oraclePx),
      premiumBps: premium !== null ? round(premium * 10_000, 3) : null,
      hyperliquidFundingHourly: hourly,
      hyperliquidFundingAprPercent: hourly !== null ? round(hourly * 24 * 365 * 100, 4) : null,
      predicted: mapVenues(predictedByCoin.get(asset.name) ?? []),
    });
  });

  if ((options.sort ?? 'funding') === 'coin') {
    rows.sort((a, b) => a.coin.localeCompare(b.coin));
  } else {
    rows.sort(
      (a, b) => Math.abs(b.hyperliquidFundingAprPercent ?? 0) - Math.abs(a.hyperliquidFundingAprPercent ?? 0),
    );
  }

  if (coins.length > 0 && (options.sort ?? 'funding') !== 'funding') {
    const order = new Map(coins.map((coin, index) => [coin, index]));
    rows.sort((a, b) => (order.get(a.coin) ?? coins.length) - (order.get(b.coin) ?? coins.length));
  }

  return limit !== undefined ? rows.slice(0, limit) : rows;
}
