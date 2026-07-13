'use client';

import { useLang } from '@/lib/useLang';

export default function Nav() {
  const { lang, t, toggle } = useLang();

  return (
    <nav>
      <a className="logo" href="/">
        <span className="seal">九</span>
        KUDAN <small>九段</small>
      </a>
      <div className="nav-links">
        <a href="/#protocol">
          <span>01</span>
          {t.navProtocol}
        </a>
        <a href="/#rails">
          <span>02</span>RAILS
        </a>
        <a href="/#demo">
          <span>03</span>
          {t.navSimulator}
        </a>
        <a href="/#risk">
          <span>04</span>
          {t.navRisk}
        </a>
        <a href="/docs">
          <span>05</span>
          {t.navDocs}
        </a>
        <a href="/#token">
          <span>06</span>$KUDAN
        </a>
      </div>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <button
          className="lang-btn"
          aria-label="Translate page / 翻译页面"
          onClick={toggle}
        >
          {lang === 'en' ? '中文' : 'EN'}
        </button>
        <a className="launch-btn" href="/app">
          {t.launchApp}
        </a>
      </div>
    </nav>
  );
}
