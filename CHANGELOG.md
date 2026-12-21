# Changelog

## 0.2.0 - 2026-12-21

- Added `hyperliquidFundingRatesQueryOptions(limitOrOptions?)` and `fetchHyperliquidFundingRates`, combining live Hyperliquid hourly funding (`metaAndAssetCtxs`) with predicted per-venue funding rates (`predictedFundings`) through `@siebly/hyperliquid-api`.
- Added `hyperliquidOrderbookQueryOptions(coin, depth?)`, a Hyperliquid-first alias that shares its cache key with `orderBookQueryOptions('hyperliquid', coin, depth)` and the l2Book WebSocket sync.
- Added `subscribeHyperliquidMidToQueryCache(queryClient, coin, options?)` for single-coin live Hyperliquid mid prices, plus the testable `applyHyperliquidMidToCache` writer. Updates land under `cryptoQueryKeys.hyperliquidMid(coin)` and merge into the shared `cryptoQueryKeys.hyperliquidMids()` snapshot.
- Added `createMultiExchangePriceQueries(symbol, options?)` (alias `buildExchangeComparisonQueries`) returning one independent price query per exchange across all 10 active Siebly SDKs for `useQueries`, with `fetchExchangePrice` and the `compareExchangePrices` reducer.
- Added query keys `cryptoQueryKeys.hyperliquidMid`, `cryptoQueryKeys.hyperliquidFundingRates`, `cryptoQueryKeys.exchangePrices`, and `cryptoQueryKeys.exchangePrice`.
- Added a `node:test` unit suite (`npm test`) covering key factories, `queryOptions` shapes, validation, cache-sync writes with a mock `QueryClient`, and multi-exchange builders. `npm test` now runs in `prepublishOnly` and CI.
- Extended the live mainnet smoke checks for the new funding, order book, multi-exchange, and mid sync features.
- All v0.1.x exports and cache keys remain unchanged.

## 0.1.1 - 2026-12-21

- Added lazy per-exchange public Siebly SDK REST client cache (`src/clients.ts`: `getPublicClient`, `getHyperliquidClient`, `publicClientCacheSize`, `clearClientCache`) reused across all 10 exchanges.
- Added `ValidationError` and strict input validators plus order-preserving exchange/coin deduplication (`src/validation.ts`).
- Added `CrossExchangeSpreadOptions` with optional per-venue `timeoutMs` isolation on `fetchCrossExchangeSpread`, `crossExchangeSpreadQueryOptions`, and `useCrossExchangeSpread` (preserving backwards compatibility with exchange array arguments).
- Normalised and deduplicated `cryptoQueryKeys.spread()` keys so duplicate or reordered exchange arrays hit the same TanStack Query cache entry.
- Updated `package.json` metadata, exports (`./package.json`), `prepublishOnly`, clean `files` list excluding `dist/smoke.*`, and expanded documentation (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`).

## 0.1.0 - 2026-12-20

- Initial release with TanStack Query v5 key factories, `queryOptions` factories, React hooks, and live Hyperliquid WebSocket-to-`QueryClient` cache sync across all 10 active Siebly SDKs.
