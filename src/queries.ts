import type { CandleInterval } from '@siebly/hyperliquid-api';
import type { QueryFunction, QueryKey } from '@tanstack/query-core';
import {
  EXCHANGE_INFOS,
  fetchCrossExchangeSpread,
  fetchHyperliquidAccount,
  fetchHyperliquidCandles,
  fetchHyperliquidPerps,
  fetchOrderBook,
  type CrossExchangeSpreadOptions,
} from './exchanges.js';
import { fetchHyperliquidFundingRates, type HyperliquidFundingRatesOptions } from './funding.js';
import { cryptoQueryKeys } from './keys.js';
import {
  ALL_EXCHANGES,
  type Candle,
  type CrossExchangeSpreadSnapshot,
  type ExchangeId,
  type ExchangeInfo,
  type HyperliquidAccount,
  type HyperliquidFundingRate,
  type HyperliquidPerp,
  type NormalizedOrderBook,
} from './types.js';
import { isHyperliquidAddress } from './validation.js';

export { isHyperliquidAddress };

/** Plain options object accepted by queryClient.fetchQuery, useQuery, useSuspenseQuery and friends. */
export interface CryptoQueryOptions<TData, TKey extends QueryKey> {
  queryKey: TKey;
  queryFn: QueryFunction<TData, TKey>;
  staleTime: number;
}

function define<TData, TKey extends QueryKey>(
  options: CryptoQueryOptions<TData, TKey>,
): CryptoQueryOptions<TData, TKey> {
  return options;
}

export function exchangesQueryOptions() {
  return define<ReadonlyArray<ExchangeInfo>, ReturnType<typeof cryptoQueryKeys.exchanges>>({
    queryKey: cryptoQueryKeys.exchanges(),
    queryFn: async () => EXCHANGE_INFOS,
    staleTime: Infinity,
  });
}

export function orderBookQueryOptions(exchange: ExchangeId, symbol: string, depth = 10) {
  return define<NormalizedOrderBook, ReturnType<typeof cryptoQueryKeys.orderBook>>({
    queryKey: cryptoQueryKeys.orderBook(exchange, symbol, depth),
    queryFn: () => fetchOrderBook(exchange, symbol, depth),
    staleTime: 2_000,
  });
}

export function crossExchangeSpreadQueryOptions(
  symbol: string,
  exchangesOrOptions: ReadonlyArray<ExchangeId> | CrossExchangeSpreadOptions = ALL_EXCHANGES,
) {
  const keyExchanges: ReadonlyArray<ExchangeId> = Array.isArray(exchangesOrOptions)
    ? exchangesOrOptions
    : ((exchangesOrOptions as CrossExchangeSpreadOptions).exchanges ?? ALL_EXCHANGES);

  return define<CrossExchangeSpreadSnapshot, ReturnType<typeof cryptoQueryKeys.spread>>({
    queryKey: cryptoQueryKeys.spread(symbol, keyExchanges),
    queryFn: () => fetchCrossExchangeSpread(symbol, exchangesOrOptions),
    staleTime: 5_000,
  });
}

export function hyperliquidPerpsQueryOptions(limit = 20) {
  return define<HyperliquidPerp[], ReturnType<typeof cryptoQueryKeys.hyperliquidPerps>>({
    queryKey: cryptoQueryKeys.hyperliquidPerps(limit),
    queryFn: () => fetchHyperliquidPerps({ limit, sort: 'openInterest' }),
    staleTime: 15_000,
  });
}

export function hyperliquidCandlesQueryOptions(coin: string, interval: CandleInterval = '1h', limit = 24) {
  return define<Candle[], ReturnType<typeof cryptoQueryKeys.hyperliquidCandles>>({
    queryKey: cryptoQueryKeys.hyperliquidCandles(coin, interval, limit),
    queryFn: () => fetchHyperliquidCandles(coin, interval, limit),
    staleTime: 30_000,
  });
}

export function hyperliquidAccountQueryOptions(address: string) {
  return define<HyperliquidAccount, ReturnType<typeof cryptoQueryKeys.hyperliquidAccount>>({
    queryKey: cryptoQueryKeys.hyperliquidAccount(address),
    queryFn: () => fetchHyperliquidAccount(address),
    staleTime: 10_000,
  });
}

/** Hyperliquid L2 depth snapshot. Shares its cache key with `orderBookQueryOptions('hyperliquid', coin, depth)` and the l2Book WebSocket sync. */
export function hyperliquidOrderbookQueryOptions(coin: string, depth = 10) {
  return orderBookQueryOptions('hyperliquid', coin, depth);
}

/** Live Hyperliquid hourly funding plus predicted per-venue funding rates. */
export function hyperliquidFundingRatesQueryOptions(
  optionsOrLimit: HyperliquidFundingRatesOptions | number = {},
) {
  const options: HyperliquidFundingRatesOptions =
    typeof optionsOrLimit === 'number' ? { limit: optionsOrLimit } : optionsOrLimit;
  const coins = options.coins ?? [];
  const sort = options.sort ?? 'funding';
  return define<HyperliquidFundingRate[], ReturnType<typeof cryptoQueryKeys.hyperliquidFundingRates>>({
    queryKey: cryptoQueryKeys.hyperliquidFundingRates(coins, options.limit, sort),
    queryFn: () => fetchHyperliquidFundingRates(options),
    staleTime: 60_000,
  });
}
