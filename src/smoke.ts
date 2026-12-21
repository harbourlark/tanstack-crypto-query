import { QueryClient, QueryObserver } from '@tanstack/query-core';
import {
  ALL_EXCHANGES,
  clearClientCache,
  crossExchangeSpreadQueryOptions,
  cryptoQueryKeys,
  exchangesQueryOptions,
  fetchCrossExchangeSpread,
  fetchOrderBook,
  getPublicClient,
  hyperliquidAccountQueryOptions,
  hyperliquidCandlesQueryOptions,
  hyperliquidPerpsQueryOptions,
  orderBookQueryOptions,
  publicClientCacheSize,
  compareExchangePrices,
  createMultiExchangePriceQueries,
  hyperliquidFundingRatesQueryOptions,
  hyperliquidOrderbookQueryOptions,
  subscribeHyperliquidL2BookToCache,
  subscribeHyperliquidMidToQueryCache,
  subscribeHyperliquidMidsToCache,
  ValidationError,
  type HyperliquidMidsSnapshot,
  type NormalizedOrderBook,
} from './index.js';

const HLP_VAULT_ADDRESS = '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303';

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function assertRejectsValidation(fn: () => Promise<unknown>, label: string): Promise<void> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof ValidationError) return;
    throw new Error(`${label}: expected ValidationError, got ${err instanceof Error ? err.name : String(err)}`);
  }
  throw new Error(`${label}: expected ValidationError but resolved`);
}

function waitFor(timeoutMs: number, setup: (done: () => void) => () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let cleanup: () => void = () => {};
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      if (err) reject(err);
      else resolve();
    };
    const timer = setTimeout(() => finish(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
    cleanup = setup(() => finish());
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

let passed = 0;
let failures = 0;

async function check(name: string, fn: () => Promise<string>): Promise<void> {
  const started = performance.now();
  try {
    const detail = await fn();
    passed += 1;
    console.log(`[PASS] ${name} (${Math.round(performance.now() - started)}ms) - ${detail}`);
  } catch (err) {
    failures += 1;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[FAIL] ${name} (${Math.round(performance.now() - started)}ms) - ${message}`);
  }
}

await check('exchangesQueryOptions (all 10 active Siebly SDKs)', async () => {
  const list = await queryClient.fetchQuery(exchangesQueryOptions());
  assert(list.length === 10, `expected 10 exchanges, got ${list.length}`);
  return `${list.map((e) => e.id).join(', ')}`;
});

await check('public client cache cold/warm reuse', async () => {
  clearClientCache();
  assert(publicClientCacheSize() === 0, 'expected empty cache after clear');
  const first = getPublicClient('hyperliquid');
  const second = getPublicClient('hyperliquid');
  assert(first === second, 'expected identical cached Hyperliquid client instance');
  for (const id of ALL_EXCHANGES) {
    const a = getPublicClient(id);
    const b = getPublicClient(id);
    assert(a === b, `expected cached client reuse for ${id}`);
  }
  assert(publicClientCacheSize() === 10, `expected 10 cached clients, got ${publicClientCacheSize()}`);
  return '10/10 cold->warm identical instances';
});

await check('crossExchangeSpreadQueryOptions(BTC) across all 10 exchanges', async () => {
  const snap = await queryClient.fetchQuery(crossExchangeSpreadQueryOptions('BTC'));
  assert(snap.tickers.length === 10, `expected 10/10 live tickers, got ${snap.tickers.length} (errors: ${JSON.stringify(snap.errors)})`);
  assert(snap.crossExchangeSpreadBps !== null, 'expected non-null crossExchangeSpreadBps');
  return `${snap.tickers.length}/10 live, bestBid ${snap.bestBidExchange}@${snap.bestBidPrice}, bestAsk ${snap.bestAskExchange}@${snap.bestAskPrice}, spread ${snap.crossExchangeSpreadBps} bps`;
});

await check('crossExchangeSpreadQueryOptions dedupe + timeoutMs + queryKey normalization', async () => {
  const k1 = cryptoQueryKeys.spread('btc-usdt', ['binance', 'hyperliquid', 'binance']);
  const k2 = cryptoQueryKeys.spread('BTC', ['hyperliquid', 'binance']);
  assert(JSON.stringify(k1) === JSON.stringify(k2), 'expected normalized deduplicated spread query keys to match');

  const snap = await queryClient.fetchQuery(
    crossExchangeSpreadQueryOptions('ETH', {
      exchanges: ['hyperliquid', 'binance', 'hyperliquid'],
      timeoutMs: 10_000,
    }),
  );
  assert(snap.tickers.length === 2, `expected 2 deduplicated venues, got ${snap.tickers.length}`);
  return `deduped 3->2 venues (${snap.tickers.map((t) => t.exchange).join(', ')}), key normalized`;
});

await check('orderBookQueryOptions(hyperliquid, ETH, 10)', async () => {
  const book = await queryClient.fetchQuery(orderBookQueryOptions('hyperliquid', 'ETH', 10));
  assert(book.bids.length > 0 && book.asks.length > 0, 'expected non-empty Hyperliquid ETH book');
  return `bid ${book.bids[0]?.price} / ask ${book.asks[0]?.price}, spread ${book.spreadBps} bps`;
});

await check('hyperliquidPerpsQueryOptions(5)', async () => {
  const perps = await queryClient.fetchQuery(hyperliquidPerpsQueryOptions(5));
  assert(perps.length === 5, `expected 5 perps, got ${perps.length}`);
  return perps.map((p) => `${p.coin} $${p.markPrice}`).join(', ');
});

await check('hyperliquidCandlesQueryOptions(BTC, 1h, 12)', async () => {
  const candles = await queryClient.fetchQuery(hyperliquidCandlesQueryOptions('BTC', '1h', 12));
  assert(candles.length === 12, `expected 12 candles, got ${candles.length}`);
  const last = candles[candles.length - 1];
  return `12 bars, latest close $${last?.close}`;
});

await check('hyperliquidAccountQueryOptions (read-only HLP vault)', async () => {
  const account = await queryClient.fetchQuery(hyperliquidAccountQueryOptions(HLP_VAULT_ADDRESS));
  assert(account.address === HLP_VAULT_ADDRESS, 'expected lowercased address');
  assert(Number.isFinite(account.accountValue), 'expected numeric accountValue');
  return `equity $${account.accountValue.toFixed(2)}, ${account.positions.length} positions`;
});

await check('ValidationError rejections (8 invalid inputs)', async () => {
  await assertRejectsValidation(() => fetchOrderBook('hyperliquid', '   '), 'blank symbol');
  await assertRejectsValidation(() => fetchOrderBook('unknown' as never, 'BTC'), 'unknown exchange');
  await assertRejectsValidation(() => fetchOrderBook('hyperliquid', 'BTC', 0), 'depth 0');
  await assertRejectsValidation(() => fetchOrderBook('hyperliquid', 'BTC', 99), 'depth > 50');
  await assertRejectsValidation(() => fetchCrossExchangeSpread('BTC', []), 'empty exchanges');
  await assertRejectsValidation(() => fetchCrossExchangeSpread('BTC', { timeoutMs: 10 }), 'timeoutMs < 100');
  await assertRejectsValidation(
    () => queryClient.fetchQuery(hyperliquidCandlesQueryOptions('BTC', '7m' as never, 10)),
    'invalid candle interval',
  );
  await assertRejectsValidation(
    () => queryClient.fetchQuery(hyperliquidAccountQueryOptions('0xnot-an-address')),
    'invalid EVM address',
  );
  return '8/8 ValidationError rejections verified';
});

await check('subscribeHyperliquidMidsToCache', async () => {
  const observer = new QueryObserver<HyperliquidMidsSnapshot>(queryClient, {
    queryKey: cryptoQueryKeys.hyperliquidMids(),
    enabled: false,
  });
  let notified = 0;
  let handle: { close(): void } | undefined;
  await waitFor(20_000, (done) => {
    const unsubscribe = observer.subscribe((result) => {
      if (result.data) {
        notified += 1;
        done();
      }
    });
    handle = subscribeHyperliquidMidsToCache(queryClient, { coins: ['BTC', 'ETH', 'SOL', 'HYPE'] });
    return () => {
      unsubscribe();
      handle?.close();
    };
  });
  const snap = queryClient.getQueryData<HyperliquidMidsSnapshot>(cryptoQueryKeys.hyperliquidMids());
  assert(snap !== undefined, 'mids not in cache');
  const mids = Object.entries(snap.mids).map(([c, p]) => `${c} ${p}`).join(', ');
  return `${mids}, observer notified ${notified}x, unsubscribed`;
});

await check('subscribeHyperliquidL2BookToCache(BTC)', async () => {
  const key = cryptoQueryKeys.orderBook('hyperliquid', 'BTC', 10);
  await waitFor(20_000, (done) => {
    const handle = subscribeHyperliquidL2BookToCache(queryClient, 'BTC', { onUpdate: done });
    return () => handle.close();
  });
  const book = queryClient.getQueryData<NormalizedOrderBook>(key);
  assert(book !== undefined && book.bids[0] !== undefined && book.asks[0] !== undefined, 'book not in cache');
  return `bid ${book.bids[0].price} / ask ${book.asks[0].price}, ${book.spreadBps} bps, unsubscribed`;
});


await check('hyperliquidOrderbookQueryOptions(BTC, 15)', async () => {
  const options = hyperliquidOrderbookQueryOptions('BTC', 15);
  assert(
    JSON.stringify(options.queryKey) === JSON.stringify(cryptoQueryKeys.orderBook('hyperliquid', 'BTC', 15)),
    'expected shared Hyperliquid order book key',
  );
  const book = await queryClient.fetchQuery(options);
  assert(book.bids.length > 0 && book.asks.length > 0, 'expected non-empty Hyperliquid BTC book');
  return `${book.bids.length} bids / ${book.asks.length} asks, bid ${book.bids[0]?.price} / ask ${book.asks[0]?.price}`;
});

await check('hyperliquidFundingRatesQueryOptions (live + predicted funding)', async () => {
  const rows = await queryClient.fetchQuery(hyperliquidFundingRatesQueryOptions({ limit: 5 }));
  assert(rows.length === 5, `expected 5 funding rows, got ${rows.length}`);
  const withPredicted = rows.filter((r) => r.predicted.length > 0).length;
  return `${rows.map((r) => `${r.coin} ${r.hyperliquidFundingAprPercent}% APR`).join(', ')}; ${withPredicted}/5 with predicted venue rates`;
});

await check('createMultiExchangePriceQueries(BTC) across all 10 exchanges', async () => {
  const queries = createMultiExchangePriceQueries('BTC');
  assert(queries.length === 10, `expected 10 queries, got ${queries.length}`);
  const settled = await Promise.allSettled(queries.map((q) => queryClient.fetchQuery(q)));
  const quotes = settled.map((r) => (r.status === 'fulfilled' ? r.value : undefined));
  const loaded = quotes.filter((q) => q !== undefined);
  assert(loaded.length === 10, `expected 10/10 live quotes, got ${loaded.length}`);
  const comparison = compareExchangePrices('BTC', quotes);
  return `${loaded.length}/10 live: ${loaded.map((q) => `${q.exchange} ${q.midPrice}`).join(', ')}; range ${comparison.midRangeBps} bps`;
});

await check('subscribeHyperliquidMidToQueryCache(ETH)', async () => {
  const key = cryptoQueryKeys.hyperliquidMid('ETH');
  await waitFor(20_000, (done) => {
    const handle = subscribeHyperliquidMidToQueryCache(queryClient, 'ETH', { onUpdate: done });
    return () => handle.close();
  });
  const snap = queryClient.getQueryData<{ coin: string; mid: number }>(key);
  assert(snap !== undefined && snap.mid > 0, 'ETH mid not in cache');
  const shared = queryClient.getQueryData<HyperliquidMidsSnapshot>(cryptoQueryKeys.hyperliquidMids());
  assert(shared?.mids.ETH === snap.mid, 'expected shared mids snapshot to include ETH');
  return `ETH mid ${snap.mid}, merged into shared mids snapshot, unsubscribed`;
});

queryClient.clear();
clearClientCache();
console.log(`${passed}/${passed + failures} CHECKS PASSED`);
process.exitCode = failures === 0 ? 0 : 1;
