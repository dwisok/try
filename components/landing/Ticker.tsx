'use client';

import { Fragment } from 'react';

const ITEMS = (
  <>
    <div className="ticker-item">
      xNVDA <b>$184.62</b> <span className="up">▲ 2.31%</span>
    </div>
    <div className="ticker-item">
      xTSLA <b>$342.10</b> <span className="dn">▼ 1.12%</span>
    </div>
    <div className="ticker-item">
      xAAPL <b>$254.30</b> <span className="up">▲ 0.44%</span>
    </div>
    <div className="ticker-item">
      $KUDAN <b>$0.50</b> <span className="up">▲ 3.16%</span>
    </div>
    <div className="ticker-item">
      BRIDGED FROM SOLANA <b>$9.7M</b> <span className="up">▲ 12%</span>
    </div>
    <div className="ticker-item">
      USDG SUPPLIED <b>$12.4M</b>
    </div>
    <div className="ticker-item">
      TVL <b>$28.9M</b> <span className="up">▲ 6.8%</span>
    </div>
    <div className="ticker-item">
      BORROW APR <b>4.21%</b>
    </div>
    <div className="ticker-item">
      $KUDAN BACKSTOP <b>$3.1M STAKED</b>
    </div>
    <div className="ticker-item">
      ORACLE <b>CHAINLINK × PYTH</b>
    </div>
    <div className="ticker-item">
      ROBINHOOD CHAIN <b>100ms BLOCKS</b>
    </div>
    <div className="ticker-item">
      AVG RANK <b>6.2 DAN</b>
    </div>
  </>
);

export default function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {/* track rendered twice so the -50% marquee loops seamlessly, as in the original */}
        <Fragment>{ITEMS}</Fragment>
        <Fragment>{ITEMS}</Fragment>
      </div>
    </div>
  );
}
