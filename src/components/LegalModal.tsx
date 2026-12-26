import { useEffect } from 'react'
import { ArrowLeftIcon, LikyCoderLogoMark } from './Icons'

export type LegalDocType = 'terms' | 'privacy'

type LegalPageProps = {
  doc: LegalDocType
  onChangeDoc: (doc: LegalDocType) => void
  onBack: () => void
}

export function LegalPage({ doc, onChangeDoc, onBack }: LegalPageProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack])

  return (
    <div className="legal-shell">
      <header className="legal-header">
        <div className="legal-header-inner">
          <button type="button" className="legal-back-btn" onClick={onBack}>
            <ArrowLeftIcon />
            <span>Back</span>
          </button>

          <div className="legal-brand">
            <LikyCoderLogoMark className="legal-logo" />
            <span>
              <strong>likyCoder</strong> Personal Hub
            </span>
          </div>

          <div className="legal-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={doc === 'terms'}
              className={`legal-tab ${doc === 'terms' ? 'legal-tab--active' : ''}`}
              onClick={() => onChangeDoc('terms')}
            >
              Terms of Service
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={doc === 'privacy'}
              className={`legal-tab ${doc === 'privacy' ? 'legal-tab--active' : ''}`}
              onClick={() => onChangeDoc('privacy')}
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </header>

      <main className="legal-main">
        <div className="legal-card">
          <p className="legal-eyebrow">likyCoder Personal Hub • Legal</p>
          <h1>{doc === 'terms' ? 'Terms of Service' : 'Privacy Policy'}</h1>
          <p className="legal-meta">Effective Date: December 26, 2026</p>

          {doc === 'terms' ? (
            <article className="legal-body">
              <section>
                <h2>1. Acceptance of Terms</h2>
                <p>
                  By creating an account or signing in to <strong>likyCoder Personal Hub</strong>, you agree to be
                  bound by these Terms of Service and all applicable laws governing messaging automation and data usage.
                </p>
              </section>
              <section>
                <h2>2. Permitted Use &amp; Messaging Compliance</h2>
                <p>
                  likyCoder Personal Hub provides unified personal tooling for Telegram integration, WhatsApp QR
                  pairing, automatic AI replies, and smart message forwarding. You are responsible for ensuring your
                  automations comply with Telegram&apos;s and WhatsApp&apos;s terms of service and anti-spam rules.
                </p>
              </section>
              <section>
                <h2>3. Account Security</h2>
                <p>
                  You are responsible for safeguarding your login credentials, email OTP verification codes, and paired
                  messaging sessions. Notify us immediately if you suspect unauthorized access to your account.
                </p>
              </section>
              <section>
                <h2>4. Service Availability</h2>
                <p>
                  We strive for continuous availability and secure operation, while reserving the right to update,
                  improve, or maintain platform services with minimal disruption.
                </p>
              </section>
            </article>
          ) : (
            <article className="legal-body">
              <section>
                <h2>1. Your Data, Your Control</h2>
                <p>
                  <strong>likyCoder Personal Hub</strong> is designed around privacy-first personal automation. We only
                  collect the minimum account details needed to authenticate you (your full name, email address, and
                  authentication metadata managed securely by Supabase Auth).
                </p>
              </section>
              <section>
                <h2>2. Email Verification &amp; Password Recovery</h2>
                <p>
                  Your email address is used to send account verification OTP codes, password reset links, and critical
                  security notifications. We never sell or rent your personal data to third parties.
                </p>
              </section>
              <section>
                <h2>3. Encryption &amp; Session Control</h2>
                <p>
                  Authentication sessions are secured with industry-standard tokens, and you can sign out or revoke
                  access at any time. You retain full ownership and control over your connected messaging workflows.
                </p>
              </section>
              <section>
                <h2>4. Contact &amp; Data Requests</h2>
                <p>
                  You may request deletion or export of your account data at any time through Support in the hub.
                </p>
              </section>
            </article>
          )}
        </div>
      </main>
    </div>
  )
}
