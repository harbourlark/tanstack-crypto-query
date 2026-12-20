import type { CandleInterval } from '@siebly/hyperliquid-api';
import type { QueryFunction, QueryKey } from '@tanstack/query-core';
import {
  EXCHANGE_INFOS,
  fetchCrossExchangeSpread,
  fetchHyperliquidAccount,
  fetchHyperliquidCandles,
  fetchHyperliquidPerps,
  fetchOrderBook,
} from './exchanges.js';
import { cryptoQueryKeys } from './keys.js';
import {
  ALL_EXCHANGES,
  type Candle,
  type CrossExchangeSpreadSnapshot,
  type ExchangeId,
  type ExchangeInfo,
  type HyperliquidAccount,
  type HyperliquidPerp,
  type NormalizedOrderBook,
} from './types.js';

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

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

export function isHyperliquidAddress(value: string): boolean {
  return ADDRESS_PATTERN.test(value);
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
  exchanges: ReadonlyArray<ExchangeId> = ALL_EXCHANGES,
) {
  return define<CrossExchangeSpreadSnapshot, ReturnType<typeof cryptoQueryKeys.spread>>({
    queryKey: cryptoQueryKeys.spread(symbol, exchanges),
    queryFn: () => fetchCrossExchangeSpread(symbol, exchanges),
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
    queryFn: async () => {
      if (!isHyperliquidAddress(address)) {
        throw new Error(`Invalid Hyperliquid address: ${address}`);
      }
      return fetchHyperliquidAccount(address);
    },
    staleTime: 10_000,
  });
}
