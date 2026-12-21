import type { CandleInterval } from '@siebly/hyperliquid-api';
import { normalizeBase } from './validation.js';
import type { ExchangeId } from './types.js';

const root = ['crypto'] as const;

/** Hierarchical TanStack Query key factory. Invalidate `cryptoQueryKeys.all` to refetch everything. */
export const cryptoQueryKeys = {
  all: root,
  exchanges: () => [...root, 'exchanges'] as const,
  orderBooks: () => [...root, 'orderBook'] as const,
  orderBook: (exchange: ExchangeId, symbol: string, depth = 10) =>
    [...root, 'orderBook', exchange, normalizeBase(symbol), depth] as const,
  spread: (symbol: string, exchanges: ReadonlyArray<ExchangeId> = []) =>
    [...root, 'spread', normalizeBase(symbol), [...new Set(exchanges)].sort()] as const,
  hyperliquid: () => [...root, 'hyperliquid'] as const,
  hyperliquidPerps: (limit = 20) => [...root, 'hyperliquid', 'perps', limit] as const,
  hyperliquidCandles: (coin: string, interval: CandleInterval = '1h', limit = 24) =>
    [...root, 'hyperliquid', 'candles', normalizeBase(coin), interval, limit] as const,
  hyperliquidAccount: (address: string) =>
    [...root, 'hyperliquid', 'account', address.trim().toLowerCase()] as const,
  hyperliquidMids: () => [...root, 'hyperliquid', 'mids'] as const,
  hyperliquidMid: (coin: string) => [...root, 'hyperliquid', 'mid', normalizeBase(coin)] as const,
  hyperliquidFundingRates: (coins: ReadonlyArray<string> = [], limit?: number, sort: 'funding' | 'coin' = 'funding') =>
    [...root, 'hyperliquid', 'fundingRates', [...new Set(coins.map(normalizeBase))].sort(), limit ?? null, sort] as const,
  exchangePrices: () => [...root, 'price'] as const,
  exchangePrice: (exchange: ExchangeId, symbol: string, depth = 5) =>
    [...root, 'price', exchange, normalizeBase(symbol), depth] as const,
};
