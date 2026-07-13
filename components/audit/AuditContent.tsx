'use client';

import Nav from '@/components/landing/Nav';
import Footer from '@/components/landing/Footer';
import { LangProvider, useLang } from '@/lib/useLang';
import { auditDict } from '@/lib/i18nAudit';

function Audit() {
  const { lang } = useLang();
  const a = auditDict[lang];

  return (
    <>
      <div id="grid-bg" />
      <Nav />
      <main className="docs-main">
        <div className="wrap">
          <div className="eyebrow">
            <span className="kj">監</span> {a.title}
          </div>
          <h2 style={{ marginBottom: 10 }}>
            KUDAN <span className="g">AUDIT</span>
          </h2>
          <p style={{ fontSize: 13, color: 'var(--dim)', marginBottom: 6 }}>{a.subtitle}</p>
          <p style={{ fontSize: 11, color: 'var(--dimmer)', marginBottom: 26 }}>{a.scope}</p>

          <div className="audit-hero">
            <div className="audit-badge">
              <span className="ab-k">{a.byLabel}</span>
              <span className="ab-v">
                <i>✓</i>
                {a.by}
              </span>
            </div>
          </div>

          <div className="audit-scores">
            {a.scores.map((s) => (
              <div className="audit-score" key={s.k}>
                <div className={`v${s.ok ? ' ok' : ''}`}>{s.v}</div>
                <div className="k">{s.k}</div>
              </div>
            ))}
          </div>

          <div className="doc-note warn" style={{ maxWidth: 'none' }}>
            <b style={{ color: 'var(--danger)', display: 'block', marginBottom: 6 }}>
              {a.disclaimerTitle}
            </b>
            {a.disclaimer}
          </div>

          <div className="docs-body" style={{ marginTop: 40 }}>
            <section>
              <h2>{a.sumTitle}</h2>
              <p>{a.sumBody}</p>
            </section>

            <section>
              <h2>{a.partnersTitle}</h2>
              <p>{a.partnersIntro}</p>
              <div className="audit-partners">
                {a.partners.map((p) => (
                  <div className="audit-partner" key={p.k}>
                    <div className="apk">{p.k}</div>
                    <div className="apv">
                      <i>✓</i>
                      {p.v}
                    </div>
                    <p>{p.body}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2>{a.findingsTitle}</h2>
              <p>{a.findingsIntro}</p>
              {a.findings.map((f) => (
                <div
                  className={`finding${f.status.startsWith('FIXED') || f.status.startsWith('已修复') ? ' resolved' : ''}`}
                  key={f.title}
                >
                  <div className="fh">
                    <span className={`sev ${f.sev}`}>{f.sevLabel}</span>
                    <h4>{f.title}</h4>
                    <span className="floc">{f.loc}</span>
                  </div>
                  <p>{f.body}</p>
                  <div className="fstatus">✓ {f.status}</div>
                </div>
              ))}
            </section>

            <section>
              <h2>{a.methodTitle}</h2>
              <div className="doc-card" data-label="METHOD">
                <ul style={{ listStyle: 'none', margin: 0 }}>
                  {a.method.map((m) => (
                    <li
                      key={m}
                      style={{
                        fontSize: 12,
                        color: 'var(--dim)',
                        lineHeight: 1.7,
                        padding: '7px 0 7px 20px',
                        position: 'relative',
                      }}
                    >
                      <span style={{ position: 'absolute', left: 0, color: 'var(--nv)' }}>—</span>
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section>
              <h2>{a.soundTitle}</h2>
              <p>{a.sound}</p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function AuditContent() {
  return (
    <LangProvider>
      <Audit />
    </LangProvider>
  );
}
