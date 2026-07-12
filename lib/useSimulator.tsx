'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  ASSETS,
  REGIMES,
  STAKE_TIERS,
  computeSim,
  type Asset,
  type Regime,
  type SimResult,
  type StakeTier,
} from '@/lib/simulator';

interface SimulatorState {
  assetIdx: number;
  dep: number;
  borPct: number;
  regimeIdx: number;
  stakeIdx: number;
  asset: Asset;
  regime: Regime;
  stake: StakeTier;
  result: SimResult;
  setAssetIdx: (i: number) => void;
  setDep: (v: number) => void;
  setBorPct: (v: number) => void;
  setRegimeIdx: (i: number) => void;
  setStakeIdx: (i: number) => void;
}

const SimContext = createContext<SimulatorState | null>(null);

export function SimProvider({ children }: { children: ReactNode }) {
  const [assetIdx, setAssetIdx] = useState(0);
  const [dep, setDep] = useState(100);
  const [borPct, setBorPct] = useState(60);
  const [regimeIdx, setRegimeIdx] = useState(0);
  const [stakeIdx, setStakeIdx] = useState(0);

  const asset = ASSETS[assetIdx];
  const regime = REGIMES[regimeIdx];
  const stake = STAKE_TIERS[stakeIdx];

  const result = useMemo(
    () => computeSim({ asset, dep, borPct, regime, stake }),
    [asset, dep, borPct, regime, stake],
  );

  const value: SimulatorState = {
    assetIdx,
    dep,
    borPct,
    regimeIdx,
    stakeIdx,
    asset,
    regime,
    stake,
    result,
    setAssetIdx,
    setDep,
    setBorPct,
    setRegimeIdx,
    setStakeIdx,
  };

  return <SimContext.Provider value={value}>{children}</SimContext.Provider>;
}

export function useSimulator(): SimulatorState {
  const ctx = useContext(SimContext);
  if (!ctx) throw new Error('useSimulator must be used within a SimProvider');
  return ctx;
}
