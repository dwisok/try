'use client';

import Nav from '@/components/landing/Nav';
import Footer from '@/components/landing/Footer';
import { LangProvider, useLang } from '@/lib/useLang';
import { docsDict } from '@/lib/i18nDocs';
import { HAIRCUT, REGIME_LTV, TIER_LTV_BOOST, TIER_NAMES, TIER_RATE_DISCOUNT, TIER_THRESHOLDS } from '@/lib/protocol/riskEngine';
import { HF_RANGES, RANK_NAMES } from '@/lib/simulator';

const X_ASSETS = ['xNVDA', 'xAAPL', 'xTSLA', 'xMSTR'] as const;
const REGIME_ORDER = ['OPEN', 'AFTER_HOURS', 'WEEKEND', 'EARNINGS'] as const;

const SECTIONS = ['s1h', 's2h', 's3h', 's4h', 's5h', 's6h', 's7h', 's8h'] as const;

function fmtK(n: number): string {
  return n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1_000}K`;
}

function Docs() {
  const { lang } = useLang();
  const d = docsDict[lang];

  return (
    <>
      <div id="grid-bg" />
      <Nav />
      <main className="docs-main">
        <div className="wrap">
          <div className="eyebrow">
            <span className="kj">文</span> {d.title}
          </div>
          <h2 style={{ marginBottom: 10 }}>
            KUDAN <span className="g">DOCS</span>
          </h2>
          <p style={{ fontSize: 13, color: 'var(--dim)', marginBottom: 50 }}>{d.subtitle}</p>

          <div className="docs-grid">
            <nav className="docs-toc">
              <span className="toc-h">{d.tocTitle}</span>
              {SECTIONS.map((key, i) => (
                <a key={key} href={`#doc-${i + 1}`}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  {d[key]}
                </a>
              ))}
            </nav>

            <div className="docs-body">
              <section id="doc-1">
                <h2>{d.s1h}</h2>
                <p>{d.s1p1}</p>
                <p>{d.s1p2}</p>
              </section>

              <section id="doc-2">
                <h2>{d.s2h}</h2>
                <p>{d.s2p1}</p>
                <p>{d.s2p2}</p>
                <div className="doc-card doc-scroll" data-label={d.colHaircut}>
                  <table className="doc-table">
                    <thead>
                      <tr>
                        <th>{d.colAsset}</th>
                        <th>{d.colRail}</th>
                        <th>{d.colHaircut}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {X_ASSETS.map((a) => (
                        <tr key={a}>
                          <td>
                            <b>{a}</b>{' '}
                            <span style={{ color: 'var(--dimmer)' }}>
                              / {a.slice(1)}
                            </span>
                          </td>
                          <td>SOL + RH</td>
                          <td className={HAIRCUT[a] === 1 ? 'nvc' : 'hotc'}>
                            {(HAIRCUT[a] * 100).toFixed(0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="doc-note">{d.haircutNote}</p>
              </section>

              <section id="doc-3">
                <h2>{d.s3h}</h2>
                <p>{d.s3p1}</p>
                <div className="doc-card doc-scroll" data-label={d.colRegime}>
                  <table className="doc-table">
                    <thead>
                      <tr>
                        <th>{d.colRegime}</th>
                        <th>{d.colWhen}</th>
                        <th>{d.colBaseLtv}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {REGIME_ORDER.map((r, i) => (
                        <tr key={r}>
                          <td>
                            <b>{d.regimeRows[i].r}</b>
                          </td>
                          <td>{d.regimeRows[i].w}</td>
                          <td className={r === 'EARNINGS' ? 'hotc' : 'nvc'}>
                            {(REGIME_LTV[r] * 100).toFixed(0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h3>{d.formulaLabel}</h3>
                <code className="doc-code">{`${d.formula}\n${d.formula2}`}</code>
              </section>

              <section id="doc-4">
                <h2>{d.s4h}</h2>
                <p>{d.s4p1}</p>
                <p>{d.s4p2}</p>
                <h3>{d.rateLabel}</h3>
                <code
                  className="doc-code"
                  dangerouslySetInnerHTML={{ __html: d.rateCode }}
                />
              </section>

              <section id="doc-5">
                <h2>{d.s5h}</h2>
                <p>{d.s5p1}</p>
                <div className="doc-card doc-scroll" data-label="DAN">
                  <table className="doc-table">
                    <thead>
                      <tr>
                        <th>{d.colRank}</th>
                        <th>{d.colName}</th>
                        <th>{d.colHf}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {RANK_NAMES.map((name, i) => (
                        <tr key={name}>
                          <td className="jpc">D{i + 1}</td>
                          <td>
                            <b>{name}</b>
                          </td>
                          <td className={i === 8 ? 'rhc' : ''}>HF {HF_RANGES[i]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section id="doc-6">
                <h2>{d.s6h}</h2>
                <p>{d.s6p1}</p>
                <p>{d.s6p2}</p>
                <div className="doc-card doc-scroll" data-label={d.liqLabel}>
                  <table className="doc-table">
                    <tbody>
                      {d.liqRows.map((row) => (
                        <tr key={row.k}>
                          <td>
                            <b>{row.k}</b>
                          </td>
                          <td>{row.v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section id="doc-7">
                <h2>{d.s7h}</h2>
                <p>{d.s7p1}</p>
                <div className="doc-card doc-scroll" data-label="$KUDAN">
                  <table className="doc-table">
                    <thead>
                      <tr>
                        <th>{d.colTier}</th>
                        <th>{d.colThreshold}</th>
                        <th>{d.colBoost}</th>
                        <th>{d.colDiscount}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TIER_NAMES.map((name, i) => (
                        <tr key={name}>
                          <td className="jpc">
                            <b>{name}</b>
                          </td>
                          <td>{fmtK(TIER_THRESHOLDS[i])} $KUDAN</td>
                          <td className="nvc">+{(TIER_LTV_BOOST[i + 1] * 100).toFixed(0)} pts</td>
                          <td className="rhc">−{(TIER_RATE_DISCOUNT[i + 1] * 100).toFixed(2)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="doc-note">{d.feeSplit}</p>
              </section>

              <section id="doc-8">
                <h2>{d.s8h}</h2>
                <p>{d.s8p1}</p>
                <div className="doc-card doc-scroll" data-label="CONTRACTS">
                  <table className="doc-table">
                    <tbody>
                      {d.s8rows.map((row) => (
                        <tr key={row.k}>
                          <td>
                            <b>{row.k}</b>
                          </td>
                          <td>{row.v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="doc-note warn">{d.s8note}</p>
              </section>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function DocsContent() {
  return (
    <LangProvider>
      <Docs />
    </LangProvider>
  );
}
