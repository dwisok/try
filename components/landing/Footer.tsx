'use client';

import { useLang } from '@/lib/useLang';

export default function Footer() {
  const { t } = useLang();

  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <a className="logo" href="#top">
            <span className="seal">九</span>KUDAN <small>九段</small>
          </a>
          <div className="fl">
            <a href="/docs">DOCS</a>
            <a href="/audit">AUDIT</a>
            <a href="#">GITHUB</a>
            <a href="#">X / TWITTER</a>
          </div>
          <div className="addr">
            VAULT <b>0x9dan…404b</b> · ORACLE <b>CHAINLINK NVDA/USD</b>
          </div>
        </div>
        <p className="legal">{t.legal}</p>
      </div>
    </footer>
  );
}
