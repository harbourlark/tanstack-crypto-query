import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ValidationError,
  dedupeExchanges,
  normalizeBase,
  validateDepth,
  validateEvmAddress,
  validateSymbol,
  validateTimeoutMs,
} from '../dist/index.js';

describe('validation', () => {
  it('normalises base assets', () => {
    assert.equal(normalizeBase(' btc-usdt '), 'BTC');
    assert.equal(normalizeBase('ETH_USDC'), 'ETH');
    assert.equal(normalizeBase('SOL-PERP'), 'SOL');
  });

  it('throws ValidationError with the offending field', () => {
    assert.throws(
      () => validateSymbol(''),
      (err) => err instanceof ValidationError && err.name === 'ValidationError' && err.field === 'symbol',
    );
    assert.throws(() => validateDepth(0), ValidationError);
    assert.throws(() => validateTimeoutMs(99), ValidationError);
    assert.throws(() => validateEvmAddress('0x123'), ValidationError);
  });

  it('deduplicates exchanges and rejects unknown IDs', () => {
    assert.deepEqual(dedupeExchanges(['htx', 'kraken', 'htx']), ['htx', 'kraken']);
    assert.throws(() => dedupeExchanges(['not-an-exchange']), ValidationError);
  });
});
