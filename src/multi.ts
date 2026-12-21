import type { QueryFunction } from '@tanstack/query-core';
import { fetchOrderBook, round } from './exchanges.js';
import { cryptoQueryKeys } from './keys.js';
import type { CryptoQueryOptions } from './queries.js';
import { ALL_EXCHANGES, type ExchangeId, type ExchangePriceQuote } from './types.js';
import { dedupeExchanges, validateDepth, validateSymbol } from './validation.js';

export interface MultiExchangePriceQueriesOptions {
  /** Exchanges to query (deduplicated, caller order preserved). Defaults to all 10 active Siebly SDK exchanges. */
  exchanges?: ReadonlyArray<ExchangeId>;
  /** Order book depth used to derive best bid and ask (1 to 50). Defaults to 5. */
  depth?: number;
  /** staleTime applied to every generated query. Defaults to 5 seconds. */
  staleTime?: number;
}

export type ExchangePriceQueryKey = ReturnType<typeof cryptoQueryKeys.exchangePrice>;

export interface ExchangePriceQueryOptions extends CryptoQueryOptions<ExchangePriceQuote, ExchangePriceQueryKey> {
  readonly exchange: ExchangeId;
}

/** Fetches one exchange's top of book and normalises it into a comparable price quote. */
export async function fetchExchangePrice(
  exchange: ExchangeId,
  symbol: string,
  depth = 5,
): Promise<ExchangePriceQuote> {
  const book = await fetchOrderBook(exchange, symbol, depth);
  const bestBid = book.bids[0]?.price;
  const bestAsk = book.asks[0]?.price;
  if (bestBid === undefined || bestAsk === undefined || bestBid <= 0 || bestAsk <= 0) {
    throw new Error(`Empty top-of-book levels for ${book.symbol} on ${exchange}`);
  }
  const midPrice = round((bestBid + bestAsk) / 2, 4);
  return {
    exchange,
    market: book.market,
    symbol: book.symbol,
    bestBid,
    bestAsk,
    midPrice,
    spreadBps: round(((bestAsk - bestBid) / midPrice) * 10_000, 3),
    latencyMs: book.latencyMs,
    timestampMs: book.timestampMs,
  };
}

/**
 * Builds one TanStack Query options object per exchange so each venue loads,
 * refetches, and fails independently. Pass the result straight into
 * `useQueries({ queries })`, `queryClient.prefetchQuery`, or `Promise.all`.
 */
export function createMultiExchangePriceQueries(
  symbol: string,
  options: MultiExchangePriceQueriesOptions = {},
): ExchangePriceQueryOptions[] {
  const base = validateSymbol(symbol);
  const exchanges = dedupeExchanges(options.exchanges ?? ALL_EXCHANGES);
  const depth = validateDepth(options.depth ?? 5);
  const staleTime = options.staleTime ?? 5_000;

  return exchanges.map((exchange) => {
    const queryKey = cryptoQueryKeys.exchangePrice(exchange, base, depth);
    const queryFn: QueryFunction<ExchangePriceQuote, typeof queryKey> = () =>
      fetchExchangePrice(exchange, base, depth);
    return { exchange, queryKey, queryFn, staleTime };
  });
}

/** Alias for {@link createMultiExchangePriceQueries}. */
export const buildExchangeComparisonQueries = createMultiExchangePriceQueries;

export interface ExchangePriceComparison {
  readonly symbol: string;
  readonly quotes: ReadonlyArray<ExchangePriceQuote>;
  readonly lowestMid: ExchangePriceQuote | null;
  readonly highestMid: ExchangePriceQuote | null;
  readonly midRangeBps: number | null;
  readonly averageMid: number | null;
}

/**
 * Pure reducer for `useQueries` results: pass `results.map((r) => r.data)`
 * to compare mids across the exchanges that have loaded so far.
 */
export function compareExchangePrices(
  symbol: string,
  quotes: ReadonlyArray<ExchangePriceQuote | undefined>,
): ExchangePriceComparison {
  const base = validateSymbol(symbol);
  const loaded = quotes.filter((q): q is ExchangePriceQuote => q !== undefined && q.midPrice > 0);
  const sorted = [...loaded].sort((a, b) => a.midPrice - b.midPrice);
  const lowestMid = sorted[0] ?? null;
  const highestMid = sorted[sorted.length - 1] ?? null;
  const midRangeBps =
    lowestMid && highestMid && lowestMid.midPrice > 0
      ? round(((highestMid.midPrice - lowestMid.midPrice) / lowestMid.midPrice) * 10_000, 3)
      : null;
  const averageMid =
    loaded.length > 0 ? round(loaded.reduce((sum, q) => sum + q.midPrice, 0) / loaded.length, 4) : null;
  return { symbol: base, quotes: sorted, lowestMid, highestMid, midRangeBps, averageMid };
}

