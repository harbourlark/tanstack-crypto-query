import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ValidationError,
  cryptoQueryKeys,
  exchangesQueryOptions,
  hyperliquidCandlesQueryOptions,
  hyperliquidFundingRatesQueryOptions,
  hyperliquidOrderbookQueryOptions,
  orderBookQueryOptions,
} from '../dist/index.js';

function assertOptionsShape(options) {
  assert.ok(Array.isArray(options.queryKey), 'queryKey must be an array');
  assert.equal(typeof options.queryFn, 'function', 'queryFn must be a function');
  assert.equal(typeof options.staleTime, 'number', 'staleTime must be a number');
}

describe('queryOptions factories', () => {
  it('exchangesQueryOptions lists all 10 active Siebly SDKs', async () => {
    const options = exchangesQueryOptions();
    assertOptionsShape(options);
    const infos = await options.queryFn();
    assert.equal(infos.length, 10);
    const sdks = infos.map((i) => i.sdk).sort();
    assert.deepEqual(sdks, [
      '@siebly/htx-api',
      '@siebly/hyperliquid-api',
      '@siebly/kraken-api',
      'binance',
      'bitget-api',
      'bybit-api',
      'coinbase-api',
      'gateio-api',
      'kucoin-api',
      'okx-api',
    ]);
  });

  it('hyperliquidOrderbookQueryOptions shares the generic Hyperliquid order book key', () => {
    const specific = hyperliquidOrderbookQueryOptions('BTC', 20);
    const generic = orderBookQueryOptions('hyperliquid', 'btc-perp', 20);
    assertOptionsShape(specific);
    assert.deepEqual(specific.queryKey, generic.queryKey);
    assert.deepEqual(specific.queryKey, ['crypto', 'orderBook', 'hyperliquid', 'BTC', 20]);
    assert.equal(specific.staleTime, 2_000);
  });

  it('hyperliquidCandlesQueryOptions keeps its v0.1 key shape', () => {
    const options = hyperliquidCandlesQueryOptions('ETH', '4h', 48);
    assertOptionsShape(options);
    assert.deepEqual(options.queryKey, cryptoQueryKeys.hyperliquidCandles('ETH', '4h', 48));
  });

  it('hyperliquidFundingRatesQueryOptions accepts a limit or an options object', () => {
    const byLimit = hyperliquidFundingRatesQueryOptions(15);
    const byObject = hyperliquidFundingRatesQueryOptions({ limit: 15 });
    assertOptionsShape(byLimit);
    assert.deepEqual(byLimit.queryKey, byObject.queryKey);
    assert.deepEqual(byLimit.queryKey, ['crypto', 'hyperliquid', 'fundingRates', [], 15, 'funding']);
    assert.equal(byLimit.staleTime, 60_000);

    const filtered = hyperliquidFundingRatesQueryOptions({ coins: ['SOL', 'BTC'], sort: 'coin' });
    assert.deepEqual(filtered.queryKey, ['crypto', 'hyperliquid', 'fundingRates', ['BTC', 'SOL'], null, 'coin']);
  });

  it('funding rate queryFn validates inputs before any network call', async () => {
    await assert.rejects(
      () => hyperliquidFundingRatesQueryOptions({ limit: 0 }).queryFn(),
      (err) => err instanceof ValidationError && err.field === 'limit',
    );
    await assert.rejects(
      () => hyperliquidFundingRatesQueryOptions({ coins: ['   '] }).queryFn(),
      (err) => err instanceof ValidationError,
    );
    await assert.rejects(
      () => hyperliquidOrderbookQueryOptions('BTC', 0).queryFn(),
      (err) => err instanceof ValidationError && err.field === 'depth',
    );
  });
});
