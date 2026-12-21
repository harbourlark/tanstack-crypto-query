# tanstack-crypto-query

[![CI](https://github.com/harbourlark/tanstack-crypto-query/actions/workflows/ci.yml/badge.svg)](https://github.com/harbourlark/tanstack-crypto-query/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)

TanStack Query v5 toolkit for crypto market data in strict TypeScript: hierarchical query key factories, framework-agnostic `queryOptions` factories, typed React hooks, lazy per-exchange SDK client caching, and live Hyperliquid WebSocket-to-`QueryClient` cache sync across Hyperliquid perpetuals and 10 major exchanges. No API keys needed for public market data.

Built on the [Siebly](https://siebly.io) exchange SDKs. Full SDK docs live at [docs.siebly.com](https://docs.siebly.com/) and [docs.siebly.com/hyperliquid/](https://docs.siebly.com/hyperliquid/), with ecosystem overview at [siebly.com](https://siebly.com).

## Architecture

```
React / Vue / Solid / Node (@tanstack/query-core)
   |
   +--> cryptoQueryKeys.*              (normalised, deduplicated keys)
   +--> *QueryOptions(...)             (fetchQuery / prefetchQuery / useQuery / useSuspenseQuery)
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
| Binance | [`binance`](https://www.npmjs.com/package/binance) | [tiagosiebler/binance](https://github.com/tiagosiebler/binance) | `BTCUSDT` | [docs.siebly.com/binance/](https://docs.siebly.com/binance/) |
| Bybit | [`bybit-api`](https://www.npmjs.com/package/bybit-api) | [tiagosiebler/bybit-api](https://github.com/tiagosiebler/bybit-api) | `BTCUSDT` | [docs.siebly.com/bybit/](https://docs.siebly.com/bybit/) |
| OKX | [`okx-api`](https://www.npmjs.com/package/okx-api) | [tiagosiebler/okx-api](https://github.com/tiagosiebler/okx-api) | `BTC-USDT` | [docs.siebly.com/okx/](https://docs.siebly.com/okx/) |
| Bitget | [`bitget-api`](https://www.npmjs.com/package/bitget-api) | [tiagosiebler/bitget-api](https://github.com/tiagosiebler/bitget-api) | `BTCUSDT` | [docs.siebly.com/bitget/](https://docs.siebly.com/bitget/) |
| KuCoin | [`kucoin-api`](https://www.npmjs.com/package/kucoin-api) | [tiagosiebler/kucoin-api](https://github.com/tiagosiebler/kucoin-api) | `BTC-USDT` | [docs.siebly.com/kucoin/](https://docs.siebly.com/kucoin/) |
| Gate.io | [`gateio-api`](https://www.npmjs.com/package/gateio-api) | [tiagosiebler/gateio-api](https://github.com/tiagosiebler/gateio-api) | `BTC_USDT` | [docs.siebly.com/gateio/](https://docs.siebly.com/gateio/) |
| Coinbase | [`coinbase-api`](https://www.npmjs.com/package/coinbase-api) | [tiagosiebler/coinbase-api](https://github.com/tiagosiebler/coinbase-api) | `BTC-USD` | [docs.siebly.com/coinbase/](https://docs.siebly.com/coinbase/) |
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
