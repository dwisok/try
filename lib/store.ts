'use client';

import { create } from 'zustand';
import { MockProtocol } from '@/lib/protocol/mock';
import { LiveProtocol } from '@/lib/protocol/live';
import { liveEnvReady } from '@/lib/protocol/env';
import type {
  ActivityItem,
  KudanProtocol,
  MarketInfo,
  Position,
  ProtocolMode,
  RegimeInfo,
  StakeInfo,
} from '@/lib/protocol/types';
import type { AssetSymbol, XStockSymbol } from '@/lib/protocol/riskEngine';

const MODE_KEY = 'kudan.mode';

export type ToastKind = 'pending' | 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  hash?: string;
}

let toastSeq = 0;

/** Single demo protocol instance shared across mode flips (state kept). */
const mockProtocol = new MockProtocol();

function protocolFor(mode: ProtocolMode): KudanProtocol {
  return mode === 'live' ? new LiveProtocol() : mockProtocol;
}

export interface AppStore {
  mode: ProtocolMode;
  protocol: KudanProtocol;
  markets: MarketInfo[];
  position: Position | null;
  regime: RegimeInfo | null;
  stakeInfo: StakeInfo | null;
  activity: ActivityItem[];
  walletBalances: {
    sol: Partial<Record<XStockSymbol, number>>;
    rh: Partial<Record<AssetSymbol, number>>;
  };
  toasts: Toast[];
  hydrated: boolean;

  hydrate: () => void;
  setMode: (mode: ProtocolMode) => void;
  refresh: () => Promise<void>;
  tick: () => void;
  pushToast: (kind: ToastKind, message: string, hash?: string) => number;
  updateToast: (id: number, kind: ToastKind, message: string, hash?: string) => void;
  dismissToast: (id: number) => void;
  setEarningsArmed: (on: boolean) => void;
  resetDemo: () => void;
  setPayInKudan: (on: boolean) => Promise<void>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  mode: 'demo',
  protocol: mockProtocol,
  markets: [],
  position: null,
  regime: null,
  stakeInfo: null,
  activity: [],
  walletBalances: { sol: {}, rh: {} },
  toasts: [],
  hydrated: false,

  hydrate: () => {
    if (get().hydrated) return;
    const saved =
      typeof window !== 'undefined' ? window.localStorage.getItem(MODE_KEY) : null;
    const mode: ProtocolMode = saved === 'live' && liveEnvReady() ? 'live' : 'demo';
    mockProtocol.onLiquidation = (item) => {
      get().pushToast('error', item.summary, item.hash);
    };
    set({ mode, protocol: protocolFor(mode), hydrated: true });
    void get().refresh();
  },

  setMode: (mode) => {
    if (typeof window !== 'undefined') window.localStorage.setItem(MODE_KEY, mode);
    set({ mode, protocol: protocolFor(mode), position: null, markets: [] });
    void get().refresh();
  },

  refresh: async () => {
    const { protocol } = get();
    try {
      const [markets, position, regime, stakeInfo, activity] = await Promise.all([
        protocol.getMarkets(),
        protocol.getPosition(),
        protocol.getRegime(),
        protocol.getStake(),
        protocol.getActivity(),
      ]);
      const walletBalances =
        protocol instanceof MockProtocol ? protocol.getWalletBalances() : { sol: {}, rh: {} };
      set({ markets, position, regime, stakeInfo, activity, walletBalances });
    } catch {
      // LIVE with no contracts (or RPC down): keep last known state.
    }
  },

  tick: () => {
    const { protocol } = get();
    if (protocol instanceof MockProtocol) protocol.tick();
    void get().refresh();
  },

  pushToast: (kind, message, hash) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, kind, message, hash }].slice(-5) }));
    if (kind !== 'pending') {
      setTimeout(() => get().dismissToast(id), 6000);
    }
    return id;
  },

  updateToast: (id, kind, message, hash) => {
    set((s) => ({
      toasts: s.toasts.map((t) => (t.id === id ? { ...t, kind, message, hash } : t)),
    }));
    if (kind !== 'pending') {
      setTimeout(() => get().dismissToast(id), 6000);
    }
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setEarningsArmed: (on) => {
    if (get().protocol instanceof MockProtocol) {
      mockProtocol.setEarningsArmed(on);
      void get().refresh();
    }
  },

  resetDemo: () => {
    mockProtocol.reset();
    void get().refresh();
  },

  setPayInKudan: async (on) => {
    await get().protocol.setPayInKudan(on);
    void get().refresh();
  },
}));

/** Wrap a protocol write with pending/success/error toasts, then refresh. */
export async function runTx(
  labels: { pending: string; success: string; error: (code: string) => string },
  fn: () => Promise<{ hash: string }>,
): Promise<boolean> {
  const { pushToast, updateToast, refresh } = useAppStore.getState();
  const id = pushToast('pending', labels.pending);
  try {
    const { hash } = await fn();
    updateToast(id, 'success', labels.success, hash);
    await refresh();
    return true;
  } catch (e) {
    const code = e instanceof Error ? e.message : 'UNKNOWN';
    updateToast(id, 'error', labels.error(code));
    await refresh();
    return false;
  }
}
