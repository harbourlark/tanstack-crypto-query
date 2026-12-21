import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALL_EXCHANGES, cryptoQueryKeys } from '../dist/index.js';

describe('cryptoQueryKeys', () => {
  it('exposes a stable root key', () => {
    assert.deepEqual(cryptoQueryKeys.all, ['crypto']);
    assert.deepEqual(cryptoQueryKeys.hyperliquid(), ['crypto', 'hyperliquid']);
  });

  it('normalises symbols in order book keys', () => {
    assert.deepEqual(
      cryptoQueryKeys.orderBook('binance', 'btc-usdt'),
      cryptoQueryKeys.orderBook('binance', 'BTC', 10),
    );
    assert.deepEqual(cryptoQueryKeys.orderBook('hyperliquid', 'eth', 5), ['crypto', 'orderBook', 'hyperliquid', 'ETH', 5]);
  });

  it('deduplicates and sorts spread exchange lists', () => {
    assert.deepEqual(
      cryptoQueryKeys.spread('BTC', ['okx', 'binance', 'okx']),
      cryptoQueryKeys.spread('BTCUSDT', ['binance', 'okx']),
    );
  });

  it('builds per-coin Hyperliquid mid keys', () => {
    assert.deepEqual(cryptoQueryKeys.hyperliquidMid('btc-perp'), ['crypto', 'hyperliquid', 'mid', 'BTC']);
    assert.notDeepEqual(cryptoQueryKeys.hyperliquidMid('BTC'), cryptoQueryKeys.hyperliquidMid('ETH'));
  });

  it('normalises funding rate keys regardless of coin order or duplicates', () => {
    assert.deepEqual(
      cryptoQueryKeys.hyperliquidFundingRates(['ETH', 'btc', 'ETH'], 10),
      cryptoQueryKeys.hyperliquidFundingRates(['BTC', 'ETH'], 10, 'funding'),
    );
    assert.deepEqual(cryptoQueryKeys.hyperliquidFundingRates(), ['crypto', 'hyperliquid', 'fundingRates', [], null, 'funding']);
    assert.notDeepEqual(
      cryptoQueryKeys.hyperliquidFundingRates([], 10, 'funding'),
      cryptoQueryKeys.hyperliquidFundingRates([], 10, 'coin'),
    );
  });

  it('builds per-exchange price keys for all 10 exchanges', () => {
    assert.equal(ALL_EXCHANGES.length, 10);
    const keys = ALL_EXCHANGES.map((exchange) => cryptoQueryKeys.exchangePrice(exchange, 'BTC'));
    assert.equal(new Set(keys.map((k) => JSON.stringify(k))).size, 10);
    assert.deepEqual(cryptoQueryKeys.exchangePrice('kraken', 'xbtusd'), ['crypto', 'price', 'kraken', 'XBT', 5]);
    assert.deepEqual(cryptoQueryKeys.exchangePrices(), ['crypto', 'price']);
  });
});
