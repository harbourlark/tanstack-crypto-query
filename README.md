# tanstack-crypto-query

[![CI](https://github.com/harbourlark/tanstack-crypto-query/actions/workflows/ci.yml/badge.svg)](https://github.com/harbourlark/tanstack-crypto-query/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/tanstack-crypto-query.svg)](https://www.npmjs.com/package/tanstack-crypto-query)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)

TanStack Query v5 toolkit for crypto market data in strict TypeScript: hierarchical query key factories, framework-agnostic `queryOptions` factories, typed React hooks, lazy per-exchange SDK client caching, and live Hyperliquid WebSocket-to-`QueryClient` cache sync across Hyperliquid perpetuals and 10 major exchanges. No API keys needed for public market data.

v0.2.0 adds Hyperliquid funding rate queries (live hourly funding plus predicted per-venue rates), a Hyperliquid order book `queryOptions` alias, a single-coin Hyperliquid mid-price WebSocket sync, and `createMultiExchangePriceQueries` for running one independent price query per exchange with `useQueries`. All v0.1.x exports and cache keys are unchanged.

Built on the [Siebly](https://siebly.io) exchange SDKs, including the Hyperliquid TypeScript SDK [`@siebly/hyperliquid-api`](https://www.npmjs.com/package/@siebly/hyperliquid-api). If you are comparing crypto exchange API libraries for JavaScript or TypeScript, the table below links every supported Siebly SDK. Full SDK docs live at [docs.siebly.com](https://docs.siebly.com/) and [docs.siebly.com/hyperliquid/](https://docs.siebly.com/hyperliquid/), with ecosystem overview at [siebly.com](https://siebly.com).

## Architecture

```
React / Vue / Solid / Node (@tanstack/query-core)
   |
   +--> cryptoQueryKeys.*              (normalised, deduplicated keys)
   +--> *QueryOptions(...)             (fetchQuery / prefetchQuery / useQuery / useSuspenseQuery)
   +--> createMultiExchangePriceQueries() (one query per exchange for useQueries)
   +--> subscribeHyperliquid*ToCache() (Hyperliquid WS -> queryClient.setQueryData)
   |
   v
Lazy Siebly SDK Client Cache (src/clients.ts) + ValidationError (src/validation.ts)
   |
   +--> Hyperliquid (@siebly/hyperliquid-api)   +--> Binance (binance)
   +--> Bybit (bybit-api)                       +--> OKX (okx-api)
   +--> Bitget (bitget-api)                     +--> KuCoin (kucoin-api)
   +--> Gate.io (gateio-api)                    +--> Coinbase (coinbase-api)
   +--> Kraken (@siebly/kraken-api)             +--> HTX (@siebly/htx-api)
```

The Siebly SDKs handle all base URLs, request signing, WebSocket heartbeats, and transport, so this package contains zero hardcoded exchange endpoints.

## Supported exchanges (all 10 active Siebly SDKs)

| Venue | npm package | GitHub repository | Example market | Docs |
| --- | --- | --- | --- | --- |
| Hyperliquid | [`@siebly/hyperliquid-api`](https://www.npmjs.com/package/@siebly/hyperliquid-api) | [sieblyio/hyperliquid-api](https://github.com/sieblyio/hyperliquid-api) | `BTC-PERP` | [docs.siebly.com/hyperliquid/](https://docs.siebly.com/hyperliquid/) |
| Binance | [`binance`](https://www.npmjs.com/package/binance) | [sieblyio/binance](https://github.com/sieblyio/binance) | `BTCUSDT` | [docs.siebly.com/binance/](https://docs.siebly.com/binance/) |
| Bybit | [`bybit-api`](https://www.npmjs.com/package/bybit-api) | [sieblyio/bybit-api](https://github.com/sieblyio/bybit-api) | `BTCUSDT` | [docs.siebly.com/bybit/](https://docs.siebly.com/bybit/) |
| OKX | [`okx-api`](https://www.npmjs.com/package/okx-api) | [sieblyio/okx-api](https://github.com/sieblyio/okx-api) | `BTC-USDT` | [docs.siebly.com/okx/](https://docs.siebly.com/okx/) |
| Bitget | [`bitget-api`](https://www.npmjs.com/package/bitget-api) | [sieblyio/bitget-api](https://github.com/sieblyio/bitget-api) | `BTCUSDT` | [docs.siebly.com/bitget/](https://docs.siebly.com/bitget/) |
| KuCoin | [`kucoin-api`](https://www.npmjs.com/package/kucoin-api) | [sieblyio/kucoin-api](https://github.com/sieblyio/kucoin-api) | `BTC-USDT` | [docs.siebly.com/kucoin/](https://docs.siebly.com/kucoin/) |
| Gate.io | [`gateio-api`](https://www.npmjs.com/package/gateio-api) | [sieblyio/gateio-api](https://github.com/sieblyio/gateio-api) | `BTC_USDT` | [docs.siebly.com/gateio/](https://docs.siebly.com/gateio/) |
| Coinbase | [`coinbase-api`](https://www.npmjs.com/package/coinbase-api) | [sieblyio/coinbase-api](https://github.com/sieblyio/coinbase-api) | `BTC-USD` | [docs.siebly.com/coinbase/](https://docs.siebly.com/coinbase/) |
| Kraken | [`@siebly/kraken-api`](https://www.npmjs.com/package/@siebly/kraken-api) | [sieblyio/kraken-api](https://github.com/sieblyio/kraken-api) | `XBTUSD` | [docs.siebly.com/kraken/](https://docs.siebly.com/kraken/) |
| HTX | [`@siebly/htx-api`](https://www.npmjs.com/package/@siebly/htx-api) | [sieblyio/htx-api](https://github.com/sieblyio/htx-api) | `btcusdt` | [docs.siebly.com/htx/](https://docs.siebly.com/htx/) |

## Quick start

```bash
git clone https://github.com/harbourlark/tanstack-crypto-query.git
cd tanstack-crypto-query
npm ci
npm run smoke   # runs live mainnet checks across all 10 exchanges, no API keys needed
```

## Framework-agnostic usage (`@tanstack/query-core`)

```ts
import { QueryClient } from '@tanstack/query-core';
import {
  crossExchangeSpreadQueryOptions,
  cryptoQueryKeys,
  subscribeHyperliquidMidsToCache,
} from 'tanstack-crypto-query';

const queryClient = new QueryClient();

// Fetch a 10-exchange BTC spread with optional per-venue timeout isolation
const spread = await queryClient.fetchQuery(
  crossExchangeSpreadQueryOptions('BTC', { timeoutMs: 8_000 }),
);
console.log(spread.crossExchangeSpreadBps, spread.errors);

// Stream live Hyperliquid allMids directly into the TanStack Query cache
const handle = subscribeHyperliquidMidsToCache(queryClient, {
  coins: ['BTC', 'ETH', 'SOL', 'HYPE'],
});
const cached = queryClient.getQueryData(cryptoQueryKeys.hyperliquidMids());
console.log(cached);
handle.close();

// Invalidate all crypto queries in one call
await queryClient.invalidateQueries({ queryKey: cryptoQueryKeys.all });
```

## React hooks (`tanstack-crypto-query/react`)

```tsx
import {
  useCrossExchangeSpread,
  useHyperliquidL2BookStream,
  useHyperliquidMidsStream,
} from 'tanstack-crypto-query/react';

export function MarketPanel() {
  const spread = useCrossExchangeSpread('BTC', { timeoutMs: 8_000 });
  const book = useHyperliquidL2BookStream('BTC', 10);
  const mids = useHyperliquidMidsStream(['BTC', 'ETH', 'HYPE']);

  return (
    <pre>
      {JSON.stringify(
        {
          spreadBps: spread.data?.crossExchangeSpreadBps,
          hlBestBid: book.data?.bids[0]?.price,
          hlMids: mids.data?.mids,
        },
        null,
        2,
      )}
    </pre>
  );
}
```

## Hyperliquid funding rates (v0.2.0)

`hyperliquidFundingRatesQueryOptions` combines the live Hyperliquid hourly funding rate from `metaAndAssetCtxs` with predicted funding rates per venue from `predictedFundings`, both fetched through the Hyperliquid API via `@siebly/hyperliquid-api`.

```ts
import { QueryClient } from '@tanstack/query-core';
import { hyperliquidFundingRatesQueryOptions } from 'tanstack-crypto-query';

const queryClient = new QueryClient();

// Top 10 perpetuals by absolute annualised Hyperliquid funding
const rates = await queryClient.fetchQuery(hyperliquidFundingRatesQueryOptions(10));
for (const row of rates) {
  console.log(row.coin, row.hyperliquidFundingHourly, row.hyperliquidFundingAprPercent, row.predicted);
}

// Or filter and sort explicitly
const majors = await queryClient.fetchQuery(
  hyperliquidFundingRatesQueryOptions({ coins: ['BTC', 'ETH', 'SOL', 'HYPE'], sort: 'coin' }),
);
```

Each row contains `coin`, `markPrice`, `oraclePrice`, `premiumBps`, `hyperliquidFundingHourly`, `hyperliquidFundingAprPercent`, and `predicted[]` entries with `venue`, `fundingRate`, `fundingIntervalHours`, `nextFundingTime`, and a normalised `fundingAprPercent`.

## Single-coin Hyperliquid mid-price sync (v0.2.0)

```ts
import { QueryClient } from '@tanstack/query-core';
import {
  cryptoQueryKeys,
  hyperliquidOrderbookQueryOptions,
  subscribeHyperliquidMidToQueryCache,
  type HyperliquidMidSnapshot,
} from 'tanstack-crypto-query';

const queryClient = new QueryClient();

// Seed the L2 book over REST (same cache key as orderBookQueryOptions('hyperliquid', 'BTC', 10))
const book = await queryClient.fetchQuery(hyperliquidOrderbookQueryOptions('BTC', 10));

// Push live BTC mid updates from the Hyperliquid allMids WebSocket into the cache
const midSync = subscribeHyperliquidMidToQueryCache(queryClient, 'BTC', {
  onUpdate: () => {
    const snap = queryClient.getQueryData<HyperliquidMidSnapshot>(cryptoQueryKeys.hyperliquidMid('BTC'));
    console.log(snap?.mid, book.spreadBps);
  },
});

// Later, for example in a React effect cleanup
midSync.close();
```

The helper writes `cryptoQueryKeys.hyperliquidMid(coin)` and merges the coin into the shared `cryptoQueryKeys.hyperliquidMids()` snapshot used by `subscribeHyperliquidMidsToCache` and `useHyperliquidMidsStream`. The WebSocket connection is managed by the Siebly Hyperliquid SDK.

## Multi-exchange price queries with `useQueries` (v0.2.0)

```tsx
import { useQueries } from '@tanstack/react-query';
import { compareExchangePrices, createMultiExchangePriceQueries } from 'tanstack-crypto-query';

export function PriceComparison({ symbol }: { symbol: string }) {
  // One query per exchange across all 10 active Siebly SDKs, each loading and failing independently
  const results = useQueries({
    queries: createMultiExchangePriceQueries(symbol, {
      exchanges: ['hyperliquid', 'binance', 'bybit', 'okx', 'bitget', 'kucoin', 'gateio', 'coinbase', 'kraken', 'htx'],
    }),
  });

  const comparison = compareExchangePrices(symbol, results.map((r) => r.data));

  return (
    <ul>
      {comparison.quotes.map((q) => (
        <li key={q.exchange}>
          {q.exchange}: {q.midPrice} ({q.spreadBps} bps)
        </li>
      ))}
      <li>Range: {comparison.midRangeBps ?? 'n/a'} bps</li>
    </ul>
  );
}
```

`buildExchangeComparisonQueries` is an alias of `createMultiExchangePriceQueries`. Each generated query uses the key `cryptoQueryKeys.exchangePrice(exchange, symbol, depth)`.

## Testing

```bash
npm test   # builds, then runs the node:test unit suite (no network)
```

## API overview

| Export | Entrypoint | Purpose |
| --- | --- | --- |
| `cryptoQueryKeys` | `.` | Hierarchical key factory (`all`, `exchanges`, `orderBook`, `spread`, `hyperliquid*`) with normalised symbols and deduplicated exchange lists |
| `exchangesQueryOptions()` | `.` | Metadata for all 10 active exchanges and their Siebly SDKs |
| `orderBookQueryOptions(exchange, symbol, depth?)` | `.` | Normalised L2 order book for any supported exchange |
| `crossExchangeSpreadQueryOptions(symbol, exchangesOrOptions?)` | `.` | Parallel spread snapshot across selected or all 10 exchanges, with optional `timeoutMs` per-venue isolation |
| `hyperliquidPerpsQueryOptions(limit?)` | `.` | Hyperliquid perpetuals sorted by open interest with mark/oracle price and funding APR |
| `hyperliquidCandlesQueryOptions(coin, interval?, limit?)` | `.` | Hyperliquid OHLCV candles |
| `hyperliquidAccountQueryOptions(address)` | `.` | Read-only Hyperliquid clearinghouse summary for a `0x` address |
| `hyperliquidOrderbookQueryOptions(coin, depth?)` | `.` | Hyperliquid L2 depth snapshot, sharing the cache key of `orderBookQueryOptions('hyperliquid', coin, depth)` |
| `hyperliquidFundingRatesQueryOptions(limitOrOptions?)` | `.` | Live Hyperliquid hourly funding plus predicted per-venue funding rates |
| `subscribeHyperliquidMidToQueryCache(queryClient, coin, options?)` | `.` | Pushes one coin's live Hyperliquid mid into `cryptoQueryKeys.hyperliquidMid(coin)` and the shared mids snapshot |
| `applyHyperliquidMidToCache(queryClient, coin, mids, now?)` | `.` | Pure cache-write helper behind the single-coin mid sync, handy for tests with a mock `QueryClient` |
| `createMultiExchangePriceQueries(symbol, options?)` / `buildExchangeComparisonQueries` | `.` | One price query per exchange (all 10 by default) for `useQueries` |
| `compareExchangePrices(symbol, quotes)` | `.` | Pure reducer that sorts loaded exchange quotes and computes the mid range in bps |
| `subscribeHyperliquidMidsToCache(queryClient, options?)` | `.` | Pushes live Hyperliquid `allMids` ticks into `cryptoQueryKeys.hyperliquidMids()` |
| `subscribeHyperliquidL2BookToCache(queryClient, coin, options?)` | `.` | Pushes live Hyperliquid `l2Book` updates into `cryptoQueryKeys.orderBook('hyperliquid', coin, depth)` |
| `getPublicClient`, `getHyperliquidClient`, `publicClientCacheSize`, `clearClientCache` | `.` | Lazy per-exchange public REST client cache |
| `ValidationError` + validators | `.` | Typed input validation for symbols, exchanges, depths, candle intervals, EVM addresses, and timeouts |
| `useCryptoExchanges`, `useOrderBook`, `useCrossExchangeSpread`, `useHyperliquidPerps`, `useHyperliquidCandles`, `useHyperliquidAccount`, `useHyperliquidMidsStream`, `useHyperliquidL2BookStream` | `./react` | Typed React hooks backed by the same factories and cache keys |

## Validation and client caching

- **Lazy client caching**: `getPublicClient(exchange)` creates at most one public Siebly REST client per exchange and reuses it across TanStack Query refetches. Call `clearClientCache()` during test teardown if needed.
- **Strict input validation**: invalid symbols, unknown exchange IDs, out-of-range depths/limits, unsupported candle intervals, malformed `0x` addresses, and out-of-range `timeoutMs` values throw `ValidationError` before hitting any exchange API.
- **Per-venue timeout isolation**: passing `{ timeoutMs: 8_000 }` to `fetchCrossExchangeSpread` or `crossExchangeSpreadQueryOptions` ensures one slow exchange lands in `snapshot.errors` instead of delaying the entire cross-exchange snapshot.

## Security and API key hygiene

This package only calls public, unauthenticated market-data and read-only Hyperliquid endpoints, so it does not require any API keys or private keys.

If you extend this project with authenticated endpoints using the underlying [Siebly SDKs](https://docs.siebly.com/):
- Keep signing and secret credentials strictly on the server (never embed exchange API secrets or private keys in browser bundles).
- Enable strict IP whitelists on every exchange API key.
- Grant only the minimum permissions required for the capabilities your app actually uses (for example, read-only keys for portfolio views, and dedicated scoped API wallets on Hyperliquid rather than your main wallet key).

See [SECURITY.md](SECURITY.md) for reporting details.

## Licence

MIT
