import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_EXCHANGES,
  ValidationError,
  buildExchangeComparisonQueries,
  compareExchangePrices,
  createMultiExchangePriceQueries,
  cryptoQueryKeys,
  fetchExchangePrice,
} from '../dist/index.js';

describe('createMultiExchangePriceQueries', () => {
  it('builds one query per active Siebly SDK exchange by default', () => {
    const queries = createMultiExchangePriceQueries('BTC');
    assert.equal(queries.length, 10);
    assert.deepEqual(queries.map((q) => q.exchange), [...ALL_EXCHANGES]);
    for (const q of queries) {
      assert.deepEqual(q.queryKey, cryptoQueryKeys.exchangePrice(q.exchange, 'BTC', 5));
      assert.equal(typeof q.queryFn, 'function');
      assert.equal(q.staleTime, 5_000);
    }
  });

  it('deduplicates exchanges, preserves order, and honours depth and staleTime', () => {
    const queries = createMultiExchangePriceQueries('eth-usdt', {
      exchanges: ['okx', 'hyperliquid', 'okx', 'htx'],
      depth: 10,
      staleTime: 1_000,
    });
    assert.deepEqual(queries.map((q) => q.exchange), ['okx', 'hyperliquid', 'htx']);
    assert.deepEqual(queries[0].queryKey, ['crypto', 'price', 'okx', 'ETH', 10]);
    assert.equal(queries[1].staleTime, 1_000);
  });

  it('is aliased by buildExchangeComparisonQueries', () => {
    assert.equal(buildExchangeComparisonQueries, createMultiExchangePriceQueries);
  });

  it('validates symbol, exchanges, and depth eagerly', () => {
    assert.throws(() => createMultiExchangePriceQueries(''), ValidationError);
    assert.throws(() => createMultiExchangePriceQueries('BTC', { exchanges: [] }), ValidationError);
    assert.throws(() => createMultiExchangePriceQueries('BTC', { exchanges: ['nope'] }), ValidationError);
    assert.throws(() => createMultiExchangePriceQueries('BTC', { depth: 51 }), ValidationError);
  });

  it('fetchExchangePrice validates before any network call', async () => {
    await assert.rejects(() => fetchExchangePrice('binance', 'BTC', -1), ValidationError);
    await assert.rejects(() => fetchExchangePrice('unknown', 'BTC'), ValidationError);
  });
});

function quote(exchange, midPrice) {
  return {
    exchange,
    market: exchange,
    symbol: 'BTC',
    bestBid: midPrice - 1,
    bestAsk: midPrice + 1,
    midPrice,
    spreadBps: 0,
    latencyMs: 1,
    timestampMs: 0,
  };
}

describe('compareExchangePrices', () => {
  it('sorts loaded quotes and computes the mid range', () => {
    const result = compareExchangePrices('btc', [
      quote('binance', 100.5),
      undefined,
      quote('hyperliquid', 100),
      quote('okx', 100.2),
    ]);
    assert.equal(result.symbol, 'BTC');
    assert.deepEqual(result.quotes.map((q) => q.exchange), ['hyperliquid', 'okx', 'binance']);
    assert.equal(result.lowestMid.exchange, 'hyperliquid');
    assert.equal(result.highestMid.exchange, 'binance');
    assert.equal(result.midRangeBps, 50);
    assert.equal(result.averageMid, 100.2333);
  });

  it('returns nulls when nothing has loaded', () => {
    const result = compareExchangePrices('ETH', [undefined, undefined]);
    assert.deepEqual(result.quotes, []);
    assert.equal(result.lowestMid, null);
    assert.equal(result.highestMid, null);
    assert.equal(result.midRangeBps, null);
    assert.equal(result.averageMid, null);
  });
});
