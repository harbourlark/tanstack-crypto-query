# Contributing

Thank you for your interest in improving `tanstack-crypto-query`.

## Development workflow

```bash
npm ci
npm run typecheck
npm run build
npm test
npm run smoke
```

## Guidelines

- Keep TypeScript strict (`tsc --noEmit` with zero errors) and avoid `any` or unsafe casts.
- Always use the underlying Siebly SDKs for exchange requests; do not hardcode exchange REST or WebSocket URLs or raw `fetch` calls.
- Keep all 10 active exchanges (`hyperliquid`, `binance`, `bybit`, `okx`, `bitget`, `kucoin`, `gateio`, `coinbase`, `kraken`, `htx`) supported consistently.
- Run `npm run smoke` against live mainnet endpoints before opening a pull request.
