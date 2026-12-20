# tanstack-crypto-query

TanStack Query v5 toolkit for crypto market data in TypeScript: query key factories, `queryOptions`-style factories, typed React hooks, and live Hyperliquid WebSocket to `QueryClient` cache sync. Covers Hyperliquid perpetuals and 10 exchanges with no API keys needed for public data.

Built on the [Siebly](https://siebly.io) exchange SDKs. Docs: https://docs.siebly.com/ and https://docs.siebly.com/hyperliquid/ (more at [siebly.com](https://siebly.com)).

## Exchanges

| Venue | SDK |
| --- | --- |
| Hyperliquid | [@siebly/hyperliquid-api](https://github.com/sieblyio/hyperliquid-api) |
| Binance | [binance](https://github.com/sieblyio/binance) |
| Bybit | [bybit-api](https://github.com/sieblyio/bybit-api) |
| OKX | [okx-api](https://github.com/sieblyio/okx-api) |
| Bitget | [bitget-api](https://github.com/sieblyio/bitget-api) |
| KuCoin | [kucoin-api](https://github.com/sieblyio/kucoin-api) |
| Gate.io | [gateio-api](https://github.com/sieblyio/gateio-api) |
| Coinbase | [coinbase-api](https://github.com/sieblyio/coinbase-api) |
| Kraken | [@siebly/kraken-api](https://github.com/sieblyio/kraken-api) |
| HTX | [@siebly/htx-api](https://github.com/sieblyio/htx-api) |

The SDKs handle base URLs, signing and transport, so this package contains no hardcoded endpoints.

## Install

```bash
git clone https://github.com/harbourlark/tanstack-crypto-query.git
cd tanstack-crypto-query
npm ci
npm run smoke   # live mainnet checks, no keys
```

## Framework-agnostic usage (@tanstack/query-core)

```ts
import { QueryClient } from '@tanstack/query-core';
import {
  crossExchangeSpreadQueryOptions,
  cryptoQueryKeys,
  subscribeHyperliquidMidsToCache,
} from 'tanstack-crypto-query';

const queryClient = new QueryClient();
const spread = await queryClient.fetchQuery(crossExchangeSpreadQueryOptions('BTC'));
console.log(spread.crossExchangeSpreadBps, spread.errors);

// Push live allMids into the cache
const handle = subscribeHyperliquidMidsToCache(queryClient, { coins: ['BTC', 'ETH'] });
queryClient.getQueryData(cryptoQueryKeys.hyperliquidMids());
handle.close();

// Refetch everything under the crypto root
await queryClient.invalidateQueries({ queryKey: cryptoQueryKeys.all });
```

Factories: `exchangesQueryOptions`, `orderBookQueryOptions(exchange, symbol, depth)`, `crossExchangeSpreadQueryOptions(symbol, exchanges?)`, `hyperliquidPerpsQueryOptions(limit)`, `hyperliquidCandlesQueryOptions(coin, interval, limit)`, `hyperliquidAccountQueryOptions(address)`. Each returns a plain object that works with `fetchQuery`, `prefetchQuery`, `useQuery` and `useSuspenseQuery`.

Cache sync: `subscribeHyperliquidMidsToCache(queryClient, options?)` and `subscribeHyperliquidL2BookToCache(queryClient, coin, options?)` write into the same keys the REST factories use, so observers update without polling. Both return a handle whose `close()` tears down the WebSocket.

## React hooks

```tsx
import { useCrossExchangeSpread, useHyperliquidL2BookStream } from 'tanstack-crypto-query/react';

function BtcPanel() {
  const spread = useCrossExchangeSpread('BTC');
  const book = useHyperliquidL2BookStream('BTC', 10);
  if (!spread.data || !book.data) return <p>Loading</p>;
  return (
    <p>
      Spread {spread.data.crossExchangeSpreadBps} bps, HL bid {book.data.bids[0]?.price}
    </p>
  );
}
```

Hooks: `useCryptoExchanges`, `useOrderBook`, `useCrossExchangeSpread`, `useHyperliquidPerps`, `useHyperliquidCandles`, `useHyperliquidAccount`, `useHyperliquidMidsStream`, `useHyperliquidL2BookStream`. The stream hooks open a WebSocket in `useEffect` and close it on unmount.

`react` and `@tanstack/react-query` are optional peer dependencies, only needed for the `/react` entry point.

## API key security

Everything here uses public endpoints. If you extend it with private endpoints:

- Keep exchange API keys strictly server-side, behind an API route or BFF. Never ship them in a browser bundle; your React hooks should call your own backend.
- Enforce strict IP whitelists on every key.
- Grant only the minimum permissions needed (read-only where possible, never withdrawals unless essential).
- On Hyperliquid, use dedicated API/agent wallets rather than your main wallet key.

## Scripts

- `npm run typecheck`: strict TypeScript with `noUncheckedIndexedAccess`
- `npm run build`: compile to `dist/`
- `npm run smoke`: 8 live mainnet checks covering every factory plus both WebSocket cache syncs

## Licence

MIT
