import {
  WebsocketClient as HyperliquidWsClient,
  type DefaultLogger,
  type WebsocketMessageEvent,
} from '@siebly/hyperliquid-api';
import type { QueryClient } from '@tanstack/query-core';
import { finalizeBook } from './exchanges.js';
import { cryptoQueryKeys } from './keys.js';
import type { BookLevel, NormalizedOrderBook } from './types.js';
import { validateCoins, validateDepth, validateSymbol } from './validation.js';

export interface HyperliquidMidsSnapshot {
  readonly mids: Readonly<Record<string, number>>;
  readonly updatedAt: number;
}

export interface CacheSyncHandle {
  /** Closes the WebSocket and stops writing to the cache. Safe to call more than once. */
  close(): void;
}

export interface CacheSyncOptions {
  /** Called after every cache write. */
  onUpdate?: () => void;
  /** Called when the WebSocket reconnects and triggers cache resynchronisation. */
  onReconnect?: () => void;
  onError?: (error: Error) => void;
  logger?: DefaultLogger;
}

export interface MidsSyncOptions extends CacheSyncOptions {
  /** Only keep these coins. Empty or omitted keeps every market. */
  coins?: ReadonlyArray<string>;
}

export interface L2BookSyncOptions extends CacheSyncOptions {
  depth?: number;
}

export const quietLogger: DefaultLogger = {
  trace: () => {},
  info: () => {},
  error: () => {},
};

function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}

function openClient(options: CacheSyncOptions) {
  const ws = new HyperliquidWsClient({ connectionTimeout: 10_000 }, options.logger ?? quietLogger);
  let closed = false;
  const handle: CacheSyncHandle = {
    close: () => {
      if (closed) return;
      closed = true;
      ws.removeAllListeners();
      ws.closeAll();
    },
  };
  ws.on('exception', (err: unknown) => {
    if (!closed) options.onError?.(toError(err));
  });
  return { ws, handle, isClosed: () => closed };
}

/** Streams Hyperliquid allMids into queryClient under cryptoQueryKeys.hyperliquidMids(). */
export function subscribeHyperliquidMidsToCache(
  queryClient: QueryClient,
  options: MidsSyncOptions = {},
): CacheSyncHandle {
  const coins = options.coins && options.coins.length > 0 ? validateCoins(options.coins) : [];
  const wanted = new Set(coins);
  const { ws, handle, isClosed } = openClient(options);
  const queryKey = cryptoQueryKeys.hyperliquidMids();

  ws.on('reconnected', () => {
    if (isClosed()) return;
    void queryClient.invalidateQueries({ queryKey });
    options.onReconnect?.();
  });

  ws.on('message', (event: WebsocketMessageEvent) => {
    if (isClosed() || event.channel !== 'allMids') return;
    const mids: Record<string, number> = {};
    for (const [coin, raw] of Object.entries(event.data.mids)) {
      if (wanted.size > 0 && !wanted.has(coin)) continue;
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) mids[coin] = parsed;
    }
    if (Object.keys(mids).length === 0) return;
    const updatedAt = Date.now();
    const existing = queryClient.getQueryData<HyperliquidMidsSnapshot>(queryKey);
    if (existing && existing.updatedAt > updatedAt) return;
    queryClient.setQueryData<HyperliquidMidsSnapshot>(
      queryKey,
      { mids, updatedAt },
      { updatedAt },
    );
    options.onUpdate?.();
  });

  ws.subscribe({ type: 'allMids' }).catch((err: unknown) => {
    if (!isClosed()) options.onError?.(toError(err));
  });
  return handle;
}

/** Streams a Hyperliquid l2Book into queryClient under cryptoQueryKeys.orderBook('hyperliquid', coin, depth). */
export function subscribeHyperliquidL2BookToCache(
  queryClient: QueryClient,
  coin: string,
  options: L2BookSyncOptions = {},
): CacheSyncHandle {
  const base = validateSymbol(coin, 'coin');
  const depth = validateDepth(options.depth ?? 10);
  const { ws, handle, isClosed } = openClient(options);
  const queryKey = cryptoQueryKeys.orderBook('hyperliquid', base, depth);

  const toLevels = (rows: ReadonlyArray<{ px: string; sz: string }>): BookLevel[] =>
    rows
      .slice(0, depth)
      .map((l) => ({ price: Number(l.px), size: Number(l.sz) }))
      .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size));

  ws.on('reconnected', () => {
    if (isClosed()) return;
    void queryClient.invalidateQueries({ queryKey });
    options.onReconnect?.();
  });

  ws.on('message', (event: WebsocketMessageEvent) => {
    if (isClosed() || event.channel !== 'l2Book' || event.data.coin !== base) return;
    const started = performance.now();
    const [rawBids, rawAsks] = event.data.levels;
    const book = finalizeBook('hyperliquid', base, base, toLevels(rawBids), toLevels(rawAsks), started);
    const eventTime = typeof event.data.time === 'number' && Number.isFinite(event.data.time)
      ? event.data.time
      : book.timestampMs;
    const normalized: NormalizedOrderBook = eventTime === book.timestampMs
      ? book
      : { ...book, timestampMs: eventTime };
    const existing = queryClient.getQueryData<NormalizedOrderBook>(queryKey);
    if (existing && existing.timestampMs > normalized.timestampMs) return;
    queryClient.setQueryData<NormalizedOrderBook>(queryKey, normalized, {
      updatedAt: normalized.timestampMs,
    });
    options.onUpdate?.();
  });

  ws.subscribe({ type: 'l2Book', coin: base }).catch((err: unknown) => {
    if (!isClosed()) options.onError?.(toError(err));
  });
  return handle;
}

export interface HyperliquidMidSnapshot {
  readonly coin: string;
  readonly mid: number;
  readonly updatedAt: number;
}

/** Minimal QueryClient surface needed to write streamed mids into the cache. */
export type MidCacheWriter = Pick<QueryClient, 'setQueryData' | 'getQueryData'>;

/**
 * Writes one coin's mid from an `allMids` payload into
 * `cryptoQueryKeys.hyperliquidMid(coin)` and merges it into the shared
 * `cryptoQueryKeys.hyperliquidMids()` snapshot. Rejects stale timestamps so
 * an older update cannot overwrite a fresher cache entry. Returns the written
 * snapshot, or `undefined` when the payload has no finite mid or is stale.
 */
export function applyHyperliquidMidToCache(
  queryClient: MidCacheWriter,
  coin: string,
  mids: Readonly<Record<string, string | number>>,
  now: number = Date.now(),
): HyperliquidMidSnapshot | undefined {
  const base = validateSymbol(coin, 'coin');
  const raw = mids[base];
  if (raw === undefined) return undefined;
  const mid = Number(raw);
  if (!Number.isFinite(mid) || mid <= 0) return undefined;

  const coinKey = cryptoQueryKeys.hyperliquidMid(base);
  const existingCoin = queryClient.getQueryData<HyperliquidMidSnapshot>(coinKey);
  if (existingCoin && existingCoin.updatedAt > now) {
    return undefined;
  }

  const snapshot: HyperliquidMidSnapshot = { coin: base, mid, updatedAt: now };
  queryClient.setQueryData<HyperliquidMidSnapshot>(coinKey, snapshot, { updatedAt: now });

  const midsKey = cryptoQueryKeys.hyperliquidMids();
  const previous = queryClient.getQueryData<HyperliquidMidsSnapshot>(midsKey);
  if (!previous || previous.updatedAt <= now) {
    queryClient.setQueryData<HyperliquidMidsSnapshot>(
      midsKey,
      {
        mids: { ...(previous?.mids ?? {}), [base]: mid },
        updatedAt: now,
      },
      { updatedAt: now },
    );
  }
  return snapshot;
}

/**
 * Streams the Hyperliquid `allMids` WebSocket and pushes one coin's live mid
 * into the TanStack `QueryClient`. Invalidates the coin query on WebSocket
 * reconnect so missed updates resynchronise cleanly. Call `close()` on the
 * returned handle to unsubscribe and close the socket (safe to call more than once).
 */
export function subscribeHyperliquidMidToQueryCache(
  queryClient: QueryClient,
  coin: string,
  options: CacheSyncOptions = {},
): CacheSyncHandle {
  const base = validateSymbol(coin, 'coin');
  const { ws, handle, isClosed } = openClient(options);
  const coinKey = cryptoQueryKeys.hyperliquidMid(base);

  ws.on('reconnected', () => {
    if (isClosed()) return;
    void queryClient.invalidateQueries({ queryKey: coinKey });
    options.onReconnect?.();
  });

  ws.on('message', (event: WebsocketMessageEvent) => {
    if (isClosed() || event.channel !== 'allMids') return;
    if (applyHyperliquidMidToCache(queryClient, base, event.data.mids)) {
      options.onUpdate?.();
    }
  });

  ws.subscribe({ type: 'allMids' }).catch((err: unknown) => {
    if (!isClosed()) options.onError?.(toError(err));
  });
  return handle;
}
