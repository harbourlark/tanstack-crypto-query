import type { CandleInterval } from '@siebly/hyperliquid-api';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { CrossExchangeSpreadOptions } from './exchanges.js';
import { cryptoQueryKeys } from './keys.js';
import {
  crossExchangeSpreadQueryOptions,
  exchangesQueryOptions,
  hyperliquidAccountQueryOptions,
  hyperliquidCandlesQueryOptions,
  hyperliquidPerpsQueryOptions,
  isHyperliquidAddress,
  orderBookQueryOptions,
} from './queries.js';
import {
  subscribeHyperliquidL2BookToCache,
  subscribeHyperliquidMidsToCache,
  type HyperliquidMidsSnapshot,
} from './sync.js';
import { ALL_EXCHANGES, type ExchangeId } from './types.js';

export function useCryptoExchanges() {
  return useQuery(exchangesQueryOptions());
}

export function useOrderBook(
  exchange: ExchangeId,
  symbol: string,
  depth = 10,
  refetchInterval: number | false = 5_000,
) {
  return useQuery({ ...orderBookQueryOptions(exchange, symbol, depth), refetchInterval });
}

export function useCrossExchangeSpread(
  symbol: string,
  exchangesOrOptions: ReadonlyArray<ExchangeId> | CrossExchangeSpreadOptions = ALL_EXCHANGES,
  refetchInterval: number | false = 10_000,
) {
  return useQuery({ ...crossExchangeSpreadQueryOptions(symbol, exchangesOrOptions), refetchInterval });
}

export function useHyperliquidPerps(limit = 20) {
  return useQuery(hyperliquidPerpsQueryOptions(limit));
}

export function useHyperliquidCandles(coin: string, interval: CandleInterval = '1h', limit = 24) {
  return useQuery(hyperliquidCandlesQueryOptions(coin, interval, limit));
}

export function useHyperliquidAccount(address: string | undefined) {
  const valid = address !== undefined && isHyperliquidAddress(address);
  return useQuery({ ...hyperliquidAccountQueryOptions(address ?? ''), enabled: valid });
}

/** Live mids pushed into the cache by a WebSocket while the component is mounted. */
export function useHyperliquidMidsStream(coins: ReadonlyArray<string> = []) {
  const queryClient = useQueryClient();
  const coinsKey = coins.join(',');
  useEffect(() => {
    const handle = subscribeHyperliquidMidsToCache(queryClient, {
      coins: coinsKey ? coinsKey.split(',') : [],
    });
    return () => handle.close();
  }, [queryClient, coinsKey]);
  return useQuery<HyperliquidMidsSnapshot>({
    queryKey: cryptoQueryKeys.hyperliquidMids(),
    queryFn: skipToken,
    staleTime: Infinity,
  });
}

/** Live Hyperliquid order book seeded by REST and kept fresh by the l2Book WebSocket. */
export function useHyperliquidL2BookStream(coin: string, depth = 10) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const handle = subscribeHyperliquidL2BookToCache(queryClient, coin, { depth });
    return () => handle.close();
  }, [queryClient, coin, depth]);
  return useQuery({ ...orderBookQueryOptions('hyperliquid', coin, depth), staleTime: Infinity });
}
