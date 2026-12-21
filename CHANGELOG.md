# Changelog

## 0.1.1 - 2026-12-21

- Added lazy per-exchange public Siebly SDK REST client cache (`src/clients.ts`: `getPublicClient`, `getHyperliquidClient`, `publicClientCacheSize`, `clearClientCache`) reused across all 10 exchanges.
- Added `ValidationError` and strict input validators plus order-preserving exchange/coin deduplication (`src/validation.ts`).
- Added `CrossExchangeSpreadOptions` with optional per-venue `timeoutMs` isolation on `fetchCrossExchangeSpread`, `crossExchangeSpreadQueryOptions`, and `useCrossExchangeSpread` (preserving backwards compatibility with exchange array arguments).
- Normalised and deduplicated `cryptoQueryKeys.spread()` keys so duplicate or reordered exchange arrays hit the same TanStack Query cache entry.
- Updated `package.json` metadata, exports (`./package.json`), `prepublishOnly`, clean `files` list excluding `dist/smoke.*`, and expanded documentation (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`).

## 0.1.0 - 2026-12-20

- Initial release with TanStack Query v5 key factories, `queryOptions` factories, React hooks, and live Hyperliquid WebSocket-to-`QueryClient` cache sync across all 10 active Siebly SDKs.
