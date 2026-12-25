import { useEffect } from 'react'
import { ArrowLeftIcon, StrizhLogoMark } from './Icons'

export type LegalDocType = 'terms' | 'privacy'

type LegalPageProps = {
  doc: LegalDocType
  onChangeDoc: (doc: LegalDocType) => void
  onBack: () => void
  embedded?: boolean
}

export function LegalPage({ doc, onChangeDoc, onBack, embedded = false }: LegalPageProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack])

  return (
    <div className={`legal-fullpage ${embedded ? 'legal-fullpage--embedded' : ''}`}>
      <header className="legal-fp-topbar">
        <div className="legal-fp-topbar-inner">
          <button type="button" className="legal-fp-back" onClick={onBack}>
            <ArrowLeftIcon />
            <span>Back</span>
          </button>

          <div className="legal-fp-brand">
            <StrizhLogoMark className="legal-fp-logo" />
            <span>
              STRIZH <b>Orders</b>
            </span>
          </div>

          <div className="legal-fp-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={doc === 'terms'}
              className={`legal-fp-tab ${doc === 'terms' ? 'legal-fp-tab--active' : ''}`}
              onClick={() => onChangeDoc('terms')}
            >
              Terms of Service
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={doc === 'privacy'}
              className={`legal-fp-tab ${doc === 'privacy' ? 'legal-fp-tab--active' : ''}`}
              onClick={() => onChangeDoc('privacy')}
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </header>

      <main className="legal-fp-scroll">
        <div className="legal-fp-container">
          <div className="legal-fp-hero">
            <p className="legal-eyebrow">STRIZH ORDERS • LEGAL &amp; COMPLIANCE</p>
            <h1>{doc === 'terms' ? 'Terms of Service' : 'Privacy & Data Protection Policy'}</h1>
            <div className="legal-meta-bar">
              <span>Effective Date: December 25, 2026</span>
              <span>Version 1.0 • Binding Commercial Agreement</span>
            </div>
          </div>

          {doc === 'terms' ? (
            <article className="legal-article legal-article--full">
              <section>
                <h3>1. Binding Acceptance, Authority &amp; Electronic Consent</h3>
                <p>
                  These Terms of Service (&ldquo;Terms&rdquo;) constitute a legally binding contract between you, whether
                  personally or on behalf of a business entity (&ldquo;Merchant&rdquo;, &ldquo;User&rdquo;, or &ldquo;You&rdquo;),
                  and <strong>STRIZH Orders</strong>, its parent company, owners, directors, officers, affiliates, successors,
                  and assigns (&ldquo;Company&rdquo;, &ldquo;We&rdquo;, &ldquo;Us&rdquo;, or &ldquo;STRIZH&rdquo;). By
                  creating an account, clicking &ldquo;I agree&rdquo;, or accessing the web or mobile application
                  (&ldquo;Platform&rdquo;), You irrevocably accept these Terms and affirm that You are at least 18 years old
                  and possess full legal authority to bind Your business. Our timestamped digital logs, IP records, and
                  account-creation telemetry constitute conclusive, admissible evidence of Your assent in any proceeding.
                </p>
                <p>
                  We reserve the unilateral right to modify, amend, or replace any part of these Terms at any time. Continued
                  use of the Platform after updated Terms are posted constitutes conclusive acceptance of the revised Terms.
                </p>
              </section>

              <section>
                <h3>2. Platform Role — Software Tool Only (Strict Non-Intermediary Disclaimer)</h3>
                <p>
                  STRIZH Orders is strictly a cloud software-as-a-service (SaaS) record-keeping and order-workflow management
                  tool. <strong>STRIZH Orders is NOT a marketplace, seller of record, escrow agent, payment processor, financial
                  institution, mobile money operator, tax advisor, or logistics/courier provider.</strong>
                </p>
                <ul>
                  <li>
                    All contracts of sale, pricing, product quality, authenticity, warranties, delivery, refunds, and tax
                    obligations exist exclusively between the Merchant and the Merchant&apos;s end customer.
                  </li>
                  <li>
                    STRIZH Orders never takes custody of buyer funds and bears zero responsibility or liability for unpaid
                    orders, Mobile Money reversals, chargebacks, fraudulent buyers, undelivered parcels, defective goods, or
                    consumer-protection disputes arising out of WhatsApp, Instagram, TikTok, Facebook, or walk-in sales.
                  </li>
                </ul>
              </section>

              <section>
                <h3>3. Account Security, Access Control &amp; Immediate Termination Rights</h3>
                <p>
                  You are solely responsible for safeguarding login credentials, OTP verification codes, and all actions taken
                  under Your account or by invited team members. We are not liable for any unauthorized access resulting from
                  compromised devices, weak passwords, or staff misuse.
                </p>
                <p>
                  STRIZH Orders reserves the absolute right, at its sole discretion and without prior notice or liability, to
                  suspend, throttle, restrict, or permanently terminate Your account and access if We reasonably suspect:
                  (a) breach of these Terms; (b) fraudulent, counterfeit, illegal, or restricted-goods activity; (c) overdue
                  subscription fees; (d) abusive SMS/email usage; or (e) conduct creating legal, reputational, or technical risk
                  to the Company.
                </p>
              </section>

              <section>
                <h3>4. Subscription Fees, Tier Limits &amp; Strict No-Refund Policy</h3>
                <p>
                  Paid plans (including Starter at UGX 10,000/month and Business at UGX 25,000/month) are billed in advance on
                  a recurring cycle. Plan usage limits (monthly orders including cancelled orders, product counts, customer
                  counts, and team seats) are enforced automatically. <strong>All fees paid to STRIZH Orders are strictly
                  non-refundable and non-creditable</strong>, including for unused periods, partial billing months, account
                  downgrades, or terminations for cause, except where non-waivable statutory law strictly mandates otherwise.
                  We may adjust plan pricing, feature tiers, or free-tier limits upon reasonable notice.
                </p>
              </section>

              <section>
                <h3>5. Acceptable Use, Anti-Spam &amp; Lawful Commerce Warranty</h3>
                <p>
                  You represent and warrant that Your business complies with all applicable commercial, tax, consumer, and
                  telecommunications laws. You strictly agree NOT to: (a) record or facilitate illegal, prohibited, stolen, or
                  counterfeit goods; (b) send unsolicited bulk SMS or email reminders through integrated providers without
                  prior recipient consent; (c) reverse-engineer, scrape, probe, or disrupt Platform servers, APIs, or security
                  controls; or (d) misrepresent any affiliation with or endorsement by STRIZH Orders.
                </p>
              </section>

              <section>
                <h3>6. Third-Party Services &amp; Infrastructure Disclaimer</h3>
                <p>
                  The Platform interoperates with independent third-party providers (including WhatsApp/Meta, Instagram, TikTok,
                  Supabase, Cloudflare, Brevo SMTP, Yoola SMS, Google OAuth, and Mobile Money networks). STRIZH Orders does
                  not control these providers and explicitly disclaims all liability for third-party downtime, undelivered
                  SMS/emails, API rate limits, account bans on social platforms, or third-party data breaches.
                </p>
              </section>

              <section>
                <h3>7. Intellectual Property &amp; Aggregated Analytics Rights</h3>
                <p>
                  All software, source code, UI designs, logos, trademarks, workflows, and documentation belong exclusively to
                  STRIZH Orders. You retain ownership of Your raw business entries, while granting STRIZH Orders a worldwide,
                  royalty-free license to host, process, back up, and display such data to deliver the service, and a perpetual,
                  irrevocable right to generate and use anonymized, aggregated operational statistics that do not personally
                  identify You.
                </p>
              </section>

              <section>
                <h3>8. &ldquo;AS IS&rdquo; Disclaimer of Warranties &amp; User Backup Duty</h3>
                <p>
                  TO THE MAXIMUM EXTENT PERMITTED BY LAW, THE PLATFORM IS PROVIDED STRICTLY ON AN <strong>&ldquo;AS IS&rdquo;
                  AND &ldquo;AS AVAILABLE&rdquo;</strong> BASIS WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
                  MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, UNINTERRUPTED AVAILABILITY, OR ERROR-FREE
                  OPERATION. You acknowledge that cloud software may experience outages or sync interruptions and agree that
                  You bear sole responsibility for maintaining independent financial, invoice, and tax backups.
                </p>
              </section>

              <section>
                <h3>9. Absolute Limitation of Liability &amp; Damages Exclusion</h3>
                <p>
                  TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL STRIZH ORDERS OR ITS OWNERS, DIRECTORS,
                  EMPLOYEES, CONTRACTORS, OR AFFILIATES BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL,
                  EXEMPLARY, OR PUNITIVE DAMAGES, INCLUDING LOSS OF PROFITS, REVENUE, ORDERS, GOODWILL, BUSINESS INTERRUPTION,
                  OR DATA LOSS, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.
                </p>
                <p>
                  <strong>Aggregate Liability Cap:</strong> Notwithstanding anything to the contrary, the total cumulative
                  liability of STRIZH Orders for any and all claims arising from or related to the Platform or these Terms,
                  under contract, tort, negligence, strict liability, or statute, shall strictly NOT exceed the total
                  subscription fees actually paid by You to STRIZH Orders during the <strong>three (3) months</strong>{' '}
                  immediately preceding the event giving rise to the claim, or <strong>UGX 25,000</strong>, whichever is less.
                </p>
              </section>

              <section>
                <h3>10. Broad User Indemnification &amp; Defense of the Company</h3>
                <p>
                  You agree to fully defend, indemnify, and hold harmless STRIZH Orders, its founders, officers, directors,
                  employees, agents, and partners from and against any and all claims, lawsuits, regulatory investigations,
                  demands, fines, penalties, damages, settlements, and reasonable attorneys&apos; fees arising out of or
                  connected to: (a) Your products, services, deliveries, or customer disputes; (b) Your failure to obtain
                  customer consent for SMS/WhatsApp/email communications; (c) Your tax, licensing, or regulatory non-compliance;
                  (d) any content or customer data You upload; or (e) Your breach of these Terms or violation of third-party
                  rights. STRIZH Orders reserves the right to assume exclusive control of the defense of any indemnified
                  matter at Your expense.
                </p>
              </section>

              <section>
                <h3>11. Mandatory Pre-Suit Notice, Binding Arbitration, Class-Action Waiver &amp; Shortened Claim Window</h3>
                <ul>
                  <li>
                    <strong>Mandatory 30-Day Pre-Suit Cure Notice:</strong> Before initiating any formal legal or arbitral
                    proceeding, You must deliver a detailed written notice of claim to STRIZH Orders and allow at least
                    thirty (30) calendar days for good-faith investigation and cure. Failure to provide written pre-suit
                    notice bars recovery of costs or fees.
                  </li>
                  <li>
                    <strong>Binding Individual Arbitration:</strong> Any unresolved dispute shall be finally settled by
                    confidential, binding arbitration conducted by a single arbitrator under applicable commercial arbitration
                    rules in Kampala, Uganda (or the Company&apos;s principal jurisdiction of registration), governed by the
                    laws of the Republic of Uganda without regard to conflict-of-law principles.
                  </li>
                  <li>
                    <strong>Strict Class-Action &amp; Representative Waiver:</strong> All claims must be brought solely in
                    Your individual capacity and NOT as a plaintiff or class member in any purported class, collective,
                    consolidated, or representative proceeding.
                  </li>
                  <li>
                    <strong>Six-Month Contractual Limitation Period:</strong> Any claim or cause of action against STRIZH
                    Orders must be formally filed within <strong>six (6) months</strong> after the event giving rise to the
                    claim occurred, failing which such claim is permanently and irrevocably barred.
                  </li>
                  <li>
                    <strong>Prevailing-Party Fee Recovery:</strong> If STRIZH Orders prevails in defending any claim, action,
                    or arbitration brought by You, or in enforcing these Terms, STRIZH Orders is entitled to recover all
                    reasonable legal fees, arbitration costs, and collection expenses from You.
                  </li>
                </ul>
              </section>

              <section>
                <h3>12. Force Majeure, Evidence Preservation &amp; Severability</h3>
                <p>
                  STRIZH Orders shall not be liable for any delay or failure resulting from causes beyond reasonable control,
                  including power failures, internet/telecom disruptions, cyberattacks, government actions, or natural
                  disasters. If any provision of these Terms is found unenforceable, it shall be narrowed to the minimum
                  extent required while all remaining protective clauses, liability caps, and indemnities remain in full force
                  and survive account termination indefinitely.
                </p>
              </section>
            </article>
          ) : (
            <article className="legal-article legal-article--full">
              <section>
                <h3>1. Scope &amp; Strict Data Controller vs. Data Processor Boundary</h3>
                <p>
                  This Privacy &amp; Data Protection Policy explains how <strong>STRIZH Orders</strong> collects, uses,
                  protects, and retains information. For account, billing, and security records of registered Merchants,
                  STRIZH Orders acts as a Data Controller. For all end-customer records (names, phone numbers, delivery
                  locations, order history, and payment notes) entered by a Merchant, <strong>the Merchant is solely the Data
                  Controller and STRIZH Orders acts strictly as a technical Data Processor</strong> acting on the
                  Merchant&apos;s instructions.
                </p>
                <p>
                  Each Merchant warrants that it has obtained all legally required notices and consents from its customers
                  before entering their personal information or triggering SMS/WhatsApp/email communications. Merchants fully
                  indemnify STRIZH Orders against any privacy complaint or regulatory fine caused by the Merchant&apos;s
                  collection or messaging practices.
                </p>
              </section>

              <section>
                <h3>2. Categories of Data We Collect</h3>
                <ul>
                  <li>
                    <strong>Account &amp; Business Data:</strong> Business name, owner name, email address, phone number,
                    location, subscription plan status, and invited team member details.
                  </li>
                  <li>
                    <strong>Operational Business Records:</strong> Product catalogue, stock quantities, customer contact
                    records, order items, payment logs, and internal notes entered by the Merchant.
                  </li>
                  <li>
                    <strong>Security, Audit &amp; Legal-Defense Telemetry:</strong> Authentication timestamps, IP addresses,
                    device/browser metadata, Terms acceptance records, and API logs used to prevent fraud, verify consent,
                    and defend legal claims.
                  </li>
                </ul>
              </section>

              <section>
                <h3>3. Lawful Purposes &amp; Legal Defense Rights</h3>
                <p>
                  We process data strictly to: (a) operate, secure, and synchronize the STRIZH Orders platform; (b) dispatch
                  transactional OTPs, password resets, and user-initiated order reminders; (c) administer billing and prevent
                  fraud or abuse; (d) generate anonymized, non-identifying product performance insights; and (e) comply with
                  court orders, regulatory inquiries, or establish, exercise, and defend STRIZH Orders&apos; legal rights.
                </p>
              </section>

              <section>
                <h3>4. Sub-Processors &amp; Cross-Border Cloud Infrastructure</h3>
                <p>
                  To deliver reliable global performance, You authorize STRIZH Orders to store and process data through
                  vetted third-party infrastructure sub-processors, including Supabase (database &amp; authentication),
                  Cloudflare (edge hosting, R2 storage &amp; APIs), Brevo (transactional email delivery), and Yoola SMS
                  (SMS delivery). Data may be processed securely across international cloud regions with contractual and
                  technical safeguards.
                </p>
              </section>

              <section>
                <h3>5. Technical &amp; Organizational Security Measures</h3>
                <p>
                  We enforce encrypted HTTPS/TLS transport, PostgreSQL Row Level Security (RLS) isolating each business
                  tenant&apos;s records by authenticated user ID, hashed credential storage, and scoped API keys. However, no
                  digital transmission or cloud storage is 100% impenetrable; STRIZH Orders disclaims liability for breaches
                  originating from Merchant devices, compromised email/SMS accounts, phishing, or third-party networks outside
                  our direct control.
                </p>
              </section>

              <section>
                <h3>6. Data Retention, Deletion &amp; Legal Hold Preservation</h3>
                <p>
                  Active workspace data is retained while Your account remains open. Upon account deletion request, operational
                  business data will be removed or anonymized within a reasonable processing period, <strong>provided that
                  STRIZH Orders expressly retains the right to preserve billing records, consent logs, audit trails, and
                  dispute-related data</strong> for as long as necessary to satisfy tax/statutory mandates, prevent fraud,
                  enforce Terms, or defend potential legal claims.
                </p>
              </section>

              <section>
                <h3>7. Your Rights &amp; Contact</h3>
                <p>
                  You may request access to, correction of, export of, or deletion of Your Merchant account profile through
                  Settings or by contacting STRIZH Orders Legal &amp; Compliance support. End customers seeking access or
                  deletion of order data must direct requests to the relevant Merchant (the Data Controller). Continued use
                  of the Platform after updates to this Policy signifies acceptance of the updated terms.
                </p>
              </section>
            </article>
          )}

          <div className="legal-fp-footer">
            <p className="legal-review-note">
              Company-protective legal template — ready for your business review and local counsel finalization.
            </p>
            <button type="button" className="dash-navy-btn" onClick={onBack}>
              Return to Application
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
