import { QueryClient, QueryObserver } from '@tanstack/query-core';
import {
  crossExchangeSpreadQueryOptions,
  cryptoQueryKeys,
  exchangesQueryOptions,
  hyperliquidAccountQueryOptions,
  hyperliquidCandlesQueryOptions,
  hyperliquidPerpsQueryOptions,
  orderBookQueryOptions,
  subscribeHyperliquidL2BookToCache,
  subscribeHyperliquidMidsToCache,
  type HyperliquidMidsSnapshot,
  type NormalizedOrderBook,
} from './index.js';

const HLP_VAULT = '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303';
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
let failures = 0;

async function check(name: string, run: () => Promise<string>): Promise<void> {
  try {
    console.log(`PASS ${name}: ${await run()}`);
  } catch (err) {
    failures += 1;
    console.log(`FAIL ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function waitFor(timeoutMs: number, setup: (done: () => void) => () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    let teardown: () => void = () => {};
    const timer = setTimeout(() => {
      teardown();
      reject(new Error(`timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    teardown = setup(() => {
      clearTimeout(timer);
      teardown();
      resolve();
    });
  });
}

await check('exchangesQueryOptions', async () => {
  const list = await queryClient.fetchQuery(exchangesQueryOptions());
  assert(list.length === 10, `expected 10 exchanges, got ${list.length}`);
  return `${list.length}/10 exchanges configured`;
});

await check('crossExchangeSpreadQueryOptions(BTC)', async () => {
  const options = crossExchangeSpreadQueryOptions('BTC');
  const snap = await queryClient.fetchQuery(options);
  assert(snap.errors.length === 0, snap.errors.map((e) => `${e.exchange}: ${e.message}`).join('; '));
  const sorted = [...snap.tickers].sort((a, b) => a.midPrice - b.midPrice);
  const low = sorted[0];
  const high = sorted[sorted.length - 1];
  assert(low !== undefined && high !== undefined, 'no tickers');
  const bps = ((high.midPrice - low.midPrice) / low.midPrice) * 10_000;
  assert(queryClient.getQueryData(options.queryKey) === snap, 'cache miss');
  return `${snap.tickers.length}/10 ok, ${snap.errors.length} errors, low ${low.exchange} ${low.midPrice} -> high ${high.exchange} ${high.midPrice}, ${bps.toFixed(3)} bps, cache hit`;
});

await check('orderBookQueryOptions(hyperliquid, ETH, 5)', async () => {
  const book = await queryClient.fetchQuery(orderBookQueryOptions('hyperliquid', 'ETH', 5));
  assert(book.bids[0] !== undefined && book.asks[0] !== undefined, 'empty book');
  return `bid ${book.bids[0].price} / ask ${book.asks[0].price}, ${book.spreadBps} bps`;
});

await check('hyperliquidPerpsQueryOptions(10)', async () => {
  const perps = await queryClient.fetchQuery(hyperliquidPerpsQueryOptions(10));
  const picks = ['BTC', 'ETH', 'SOL', 'HYPE'].map((c) => perps.find((p) => p.coin === c));
  const missing = picks.filter((p) => p === undefined).length;
  assert(missing === 0, `${missing} of BTC/ETH/SOL/HYPE missing from top 10`);
  return picks.map((p) => (p ? `${p.coin} ${p.markPrice} ${p.fundingAprPercent}% APR` : '')).join(', ');
});

await check('hyperliquidCandlesQueryOptions(BTC, 1h, 12)', async () => {
  const candles = await queryClient.fetchQuery(hyperliquidCandlesQueryOptions('BTC', '1h', 12));
  assert(candles.length === 12, `expected 12 candles, got ${candles.length}`);
  return `${candles.length} candles, last close ${candles[candles.length - 1]?.close}`;
});

await check('hyperliquidAccountQueryOptions(HLP vault)', async () => {
  const account = await queryClient.fetchQuery(hyperliquidAccountQueryOptions(HLP_VAULT));
  let rejected = false;
  try {
    await queryClient.fetchQuery(hyperliquidAccountQueryOptions('0xnot-an-address'));
  } catch {
    rejected = true;
  }
  assert(rejected, 'invalid address was not rejected');
  return `equity $${account.accountValue.toFixed(2)}, ${account.positions.length} positions, invalid address rejected`;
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

queryClient.clear();
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
