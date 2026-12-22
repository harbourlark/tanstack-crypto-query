import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QueryClient } from '@tanstack/query-core';
import {
  ValidationError,
  applyHyperliquidMidToCache,
  cryptoQueryKeys,
  subscribeHyperliquidMidToQueryCache,
} from '../dist/index.js';

function createMockClient() {
  const store = new Map();
  const writes = [];
  return {
    writes,
    getQueryData: (key) => store.get(JSON.stringify(key)),
    setQueryData: (key, value) => {
      store.set(JSON.stringify(key), value);
      writes.push({ key, value });
      return value;
    },
  };
}

describe('applyHyperliquidMidToCache', () => {
  it('writes the coin mid and merges it into the shared mids snapshot', () => {
    const client = createMockClient();
    const snap = applyHyperliquidMidToCache(client, 'btc', { BTC: '90123.5', ETH: '3100' }, 1_000);
    assert.deepEqual(snap, { coin: 'BTC', mid: 90123.5, updatedAt: 1_000 });
    assert.deepEqual(client.getQueryData(cryptoQueryKeys.hyperliquidMid('BTC')), snap);
    assert.deepEqual(client.getQueryData(cryptoQueryKeys.hyperliquidMids()), {
      mids: { BTC: 90123.5 },
      updatedAt: 1_000,
    });

    applyHyperliquidMidToCache(client, 'ETH', { BTC: '90200', ETH: '3111.25' }, 2_000);
    assert.deepEqual(client.getQueryData(cryptoQueryKeys.hyperliquidMids()), {
      mids: { BTC: 90123.5, ETH: 3111.25 },
      updatedAt: 2_000,
    });
    assert.equal(client.getQueryData(cryptoQueryKeys.hyperliquidMid('BTC')).mid, 90123.5);
    assert.equal(client.writes.length, 4);
  });

  it('preserves other coins already streamed into the shared snapshot', () => {
    const client = createMockClient();
    client.setQueryData(cryptoQueryKeys.hyperliquidMids(), { mids: { SOL: 150, HYPE: 30 }, updatedAt: 1 });
    applyHyperliquidMidToCache(client, 'SOL', { SOL: '151.5' }, 5);
    assert.deepEqual(client.getQueryData(cryptoQueryKeys.hyperliquidMids()).mids, { SOL: 151.5, HYPE: 30 });
  });

  it('rejects stale timestamps so older updates cannot overwrite fresher cache entries', () => {
    const client = createMockClient();
    applyHyperliquidMidToCache(client, 'BTC', { BTC: '91000' }, 5_000);
    const stale = applyHyperliquidMidToCache(client, 'BTC', { BTC: '89000' }, 4_000);
    assert.equal(stale, undefined);
    assert.equal(client.getQueryData(cryptoQueryKeys.hyperliquidMid('BTC')).mid, 91000);
    assert.equal(client.getQueryData(cryptoQueryKeys.hyperliquidMids()).mids.BTC, 91000);
  });

  it('ignores missing, non-numeric, or non-positive mids without writing', () => {
    const client = createMockClient();
    assert.equal(applyHyperliquidMidToCache(client, 'BTC', { ETH: '3000' }), undefined);
    assert.equal(applyHyperliquidMidToCache(client, 'BTC', { BTC: 'n/a' }), undefined);
    assert.equal(applyHyperliquidMidToCache(client, 'BTC', { BTC: '0' }), undefined);
    assert.equal(client.writes.length, 0);
  });

  it('rejects invalid coins', () => {
    const client = createMockClient();
    assert.throws(() => applyHyperliquidMidToCache(client, '  ', { BTC: '1' }), ValidationError);
  });

  it('works with a real TanStack QueryClient', () => {
    const queryClient = new QueryClient();
    applyHyperliquidMidToCache(queryClient, 'HYPE', { HYPE: '31.2' }, 42);
    assert.deepEqual(queryClient.getQueryData(cryptoQueryKeys.hyperliquidMid('HYPE')), {
      coin: 'HYPE',
      mid: 31.2,
      updatedAt: 42,
    });
    assert.equal(queryClient.getQueryState(cryptoQueryKeys.hyperliquidMid('HYPE'))?.dataUpdatedAt, 42);
    queryClient.clear();
  });
});

describe('subscribeHyperliquidMidToQueryCache', () => {
  it('validates the coin before opening a WebSocket', () => {
    const queryClient = new QueryClient();
    assert.throws(() => subscribeHyperliquidMidToQueryCache(queryClient, ''), ValidationError);
    assert.throws(() => subscribeHyperliquidMidToQueryCache(queryClient, 'not a coin!'), ValidationError);
  });
});
