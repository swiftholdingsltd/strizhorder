import { useEffect, useState, type FormEvent } from 'react'
import { formatUGX } from '../data/mockData'
import {
  downgradeBusinessToFree,
  fetchBusinessBillingStatus,
  submitSubscriptionPayment,
} from '../lib/superadminApi'
import {
  computeRemainingSeconds,
  formatKampalaDateTime,
  formatRemainingDuration,
  type BusinessBillingStatus,
  type DbSubscriptionPlan,
} from '../lib/tempAccessPolicy'
import { PLAN_COMPARISON_ROWS } from '../lib/plans'

type CustomerBillingPanelProps = {
  businessId: string
  isLiveDb: boolean
  monthlyOrdersUsed: number
  activeProductsCount: number
  customersCount: number
  teamCount: number
  onEntitlementsChanged: (effectivePlanCode: string, effectivePlanName: string) => void
  onNotify: (msg: string) => void
}

const PAYMENT_METHODS = ['MTN Mobile Money', 'Airtel Money', 'Bank Transfer', 'Cash', 'Other'] as const

export function CustomerBillingPanel({
  businessId,
  isLiveDb,
  monthlyOrdersUsed,
  activeProductsCount,
  customersCount,
  teamCount,
  onEntitlementsChanged,
  onNotify,
}: CustomerBillingPanelProps) {
  const [billing, setBilling] = useState<BusinessBillingStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [nowTickMs, setNowTickMs] = useState(() => Date.now())

  // Payment submission modal state
  const [selectedPlan, setSelectedPlan] = useState<DbSubscriptionPlan | null>(null)
  const [submittedAmount, setSubmittedAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<string>('MTN Mobile Money')
  const [transactionRef, setTransactionRef] = useState('')
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  async function refreshBilling() {
    if (!isLiveDb || !businessId || businessId === 'local-biz') return
    setLoading(true)
    setError('')
    try {
      const data = await fetchBusinessBillingStatus(businessId)
      setBilling(data)
      const srvMs = Date.parse(data.server_now)
      if (Number.isFinite(srvMs)) {
        setServerOffsetMs(srvMs - Date.now())
      }
      onEntitlementsChanged(data.entitlements.effective_plan_code, data.entitlements.effective_plan_name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load subscription billing status.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshBilling()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, isLiveDb])

  // Server-synchronized 1-second live countdown ticker
  useEffect(() => {
    if (!billing?.active_temporary_grant) return
    const timer = window.setInterval(() => {
      setNowTickMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [billing?.active_temporary_grant])

  const syncedServerNowMs = nowTickMs + serverOffsetMs
  const activeGrant = billing?.active_temporary_grant ?? null
  const remainingSeconds = activeGrant ? computeRemainingSeconds(activeGrant.expires_at, syncedServerNowMs) : 0

  // Auto-refresh from backend when countdown reaches zero so expired state syncs immediately
  useEffect(() => {
    if (activeGrant && remainingSeconds === 0) {
      refreshBilling()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, activeGrant?.id])

  function openPaymentModal(plan: DbSubscriptionPlan) {
    setSelectedPlan(plan)
    setSubmittedAmount(String(plan.price_ugx))
    setPaymentMethod('MTN Mobile Money')
    setTransactionRef('')
    setEvidenceUrl('')
    setNotes('')
    setSubmitError('')
  }

  async function handleSubmitPayment(event: FormEvent) {
    event.preventDefault()
    if (!selectedPlan) return
    setSubmitting(true)
    setSubmitError('')
    try {
      const res = await submitSubscriptionPayment(businessId, {
        planCode: selectedPlan.code,
        submittedAmountUgx: Number(submittedAmount.replace(/[^0-9]/g, '')) || 0,
        paymentMethod,
        transactionReference: transactionRef.trim(),
        evidenceUrl: evidenceUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      })
      onNotify(res.message)
      setSelectedPlan(null)
      await refreshBilling()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit payment.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDowngradeFree() {
    if (!window.confirm('Switch back to the Free Plan? Your existing orders, customers, and products will never be deleted.')) {
      return
    }
    try {
      await downgradeBusinessToFree(businessId)
      onNotify('Switched to Free Plan. All historical records remain preserved.')
      await refreshBilling()
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to switch plan.')
    }
  }

  if (!isLiveDb) {
    return (
      <section className="dash-card spacious-card">
        <h2>Subscription &amp; 48-Hour Verification Access</h2>
        <p className="card-sub-copy">
          Sign in with your live STRIZH Orders business account to submit subscription payments, receive eligible 48-hour temporary paid access (up to 5 grants per Africa/Kampala calendar month), and track administrator verification in real time.
        </p>
      </section>
    )
  }

  const ent = billing?.entitlements
  const latestGrant = billing?.latest_temporary_grant ?? null
  const latestPayment = billing?.payments?.[0] ?? null
  const monthlyUsed = billing?.monthly_grants_used ?? 0
  const monthlyLimit = billing?.monthly_grants_limit ?? 5
  const limitReached = !activeGrant && monthlyUsed >= monthlyLimit
  const isExpiredPending =
    !activeGrant &&
    latestGrant?.status === 'expired' &&
    latestGrant.verification_status === 'pending'
  const isLatestRejected =
    !activeGrant &&
    (latestPayment?.verification_status === 'rejected' || latestGrant?.verification_status === 'rejected')
  const rejectionReason = latestPayment?.rejection_reason || latestGrant?.rejection_reason || null

  return (
    <div className="spacious-settings-stack">
      {error && (
        <div className="billing-alert billing-alert--danger" role="alert">
          <strong>Unable to sync billing status:</strong> {error}
          <button type="button" className="dash-outline-btn btn-sm" onClick={refreshBilling}>
            Retry
          </button>
        </div>
      )}

      {/* 1. ACTIVE 48-HOUR TEMPORARY PAID ACCESS BANNER */}
      {activeGrant && (
        <section className="billing-temp-banner" aria-live="polite">
          <div className="btb-head">
            <div>
              <span className="btb-pill">Temporary Paid Access Active</span>
              <h2>{activeGrant.plan_name} — Pending Payment Verification</h2>
            </div>
            <div className="btb-countdown-box">
              <span>Time Remaining (Server Synced)</span>
              <strong>{formatRemainingDuration(remainingSeconds)}</strong>
            </div>
          </div>

          <p className="btb-policy-notice">
            Your temporary access is valid for 48 hours while we verify your payment. Your paid subscription period will begin only after your payment is approved. Temporary access does not reduce your paid subscription duration.
          </p>

          <div className="btb-meta-grid">
            <div>
              <span>Selected Plan</span>
              <strong>{activeGrant.plan_name}</strong>
            </div>
            <div>
              <span>Payment Amount</span>
              <strong>{formatUGX(activeGrant.submitted_amount_ugx)}</strong>
            </div>
            <div>
              <span>Payment Method</span>
              <strong>{activeGrant.payment_method}</strong>
            </div>
            <div>
              <span>Transaction Reference</span>
              <strong>{activeGrant.reference}</strong>
            </div>
            <div>
              <span>Payment Status</span>
              <strong>Pending Verification</strong>
            </div>
            <div>
              <span>Temporary Access Expiry</span>
              <strong>{formatKampalaDateTime(activeGrant.expires_at)}</strong>
            </div>
            <div>
              <span>Monthly Grant Usage ({billing?.kampala_month})</span>
              <strong>{monthlyUsed} / {monthlyLimit}</strong>
            </div>
          </div>
        </section>
      )}

      {/* 2. MONTHLY LIMIT REACHED NOTICE (5/5 EXHAUSTED) */}
      {limitReached && (
        <div className="billing-alert billing-alert--warning" role="status">
          <strong>Monthly Temporary Access Limit Reached ({monthlyUsed}/{monthlyLimit} in {billing?.kampala_month})</strong>
          <p>
            Your business has used all five temporary access grants available this month. You can still submit your subscription payment, but paid-plan access will begin after administrator verification.
          </p>
        </div>
      )}

      {/* 3. TEMPORARY ACCESS EXPIRED WHILE PENDING NOTICE */}
      {isExpiredPending && (
        <div className="billing-alert billing-alert--warning" role="status">
          <strong>Temporary Paid Access Expired</strong>
          <p>
            Your temporary access has expired because your payment is still awaiting verification. Your previous subscription entitlements have been restored. If your payment is approved later, your paid subscription will begin from the approval date.
          </p>
        </div>
      )}

      {/* 4. PAYMENT REJECTED NOTICE */}
      {isLatestRejected && (
        <div className="billing-alert billing-alert--danger" role="alert">
          <strong>Payment Rejected — Temporary Access Revoked</strong>
          <p>
            Your payment could not be verified. Temporary paid access has been revoked. Please review the administrator&apos;s explanation.
          </p>
          {rejectionReason && (
            <div className="billing-reject-reason">
              <span>Administrator Explanation:</span> {rejectionReason}
            </div>
          )}
        </div>
      )}

      {/* 5. EFFECTIVE SUBSCRIPTION & USAGE METERS */}
      <section className="dash-card spacious-card">
        <div className="dash-card-head">
          <div>
            <h2>
              Active Entitlements — {ent?.effective_plan_name || 'Free Plan'}
              {ent?.is_temporary && <span className="status-badge status-badge--pending" style={{ marginLeft: 8 }}>Temporary (48h)</span>}
              {ent?.access_source === 'paid_subscription' && <span className="status-badge status-badge--delivered" style={{ marginLeft: 8 }}>Verified Paid</span>}
            </h2>
            <p className="card-sub-copy">
              {ent?.access_source === 'paid_subscription' && ent.paid_expires_at
                ? `Paid subscription started ${formatKampalaDateTime(ent.paid_started_at)} • Valid until ${formatKampalaDateTime(ent.paid_expires_at)}`
                : `Monthly temporary verification grants (${billing?.kampala_month || 'Current Month'}): ${monthlyUsed} / ${monthlyLimit} used`}
            </p>
          </div>
          <button type="button" className="dash-outline-btn btn-sm" onClick={refreshBilling} disabled={loading}>
            {loading ? 'Syncing…' : 'Refresh Status'}
          </button>
        </div>

        <div className="usage-meters-grid">
          <div className="usage-meter-card">
            <div className="um-head">
              <span>Monthly Orders</span>
              <strong>{monthlyOrdersUsed} / {ent?.max_monthly_orders ?? 'Unlimited'}</strong>
            </div>
            <div className="mps-progress-track">
              <div
                className="mps-progress-fill"
                style={{
                  width: ent?.max_monthly_orders
                    ? `${Math.min(100, (monthlyOrdersUsed / ent.max_monthly_orders) * 100)}%`
                    : '22%',
                }}
              />
            </div>
          </div>

          <div className="usage-meter-card">
            <div className="um-head">
              <span>Products</span>
              <strong>{activeProductsCount} / {ent?.max_products ?? 'Unlimited'}</strong>
            </div>
            <div className="mps-progress-track">
              <div
                className="mps-progress-fill"
                style={{
                  width: ent?.max_products
                    ? `${Math.min(100, (activeProductsCount / ent.max_products) * 100)}%`
                    : '22%',
                }}
              />
            </div>
          </div>

          <div className="usage-meter-card">
            <div className="um-head">
              <span>Customers</span>
              <strong>{customersCount} / {ent?.max_customers ?? 'Unlimited'}</strong>
            </div>
            <div className="mps-progress-track">
              <div
                className="mps-progress-fill"
                style={{
                  width: ent?.max_customers
                    ? `${Math.min(100, (customersCount / ent.max_customers) * 100)}%`
                    : '22%',
                }}
              />
            </div>
          </div>

          <div className="usage-meter-card">
            <div className="um-head">
              <span>Temp Grants ({billing?.kampala_month})</span>
              <strong>{monthlyUsed} / {monthlyLimit}</strong>
            </div>
            <div className="mps-progress-track">
              <div
                className="mps-progress-fill"
                style={{ width: `${Math.min(100, (monthlyUsed / Math.max(1, monthlyLimit)) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. LIVE PLANS FROM DATABASE (Single Source of Truth) */}
      <div className="plan-cards-grid">
        {(billing?.plans ?? []).map((plan) => {
          const isCurrentPaid = ent?.access_source === 'paid_subscription' && ent.paid_plan_code === plan.code
          const isCurrentFree = ent?.access_source === 'free' && plan.code === 'free'
          const isCurrentTemp = ent?.access_source === 'temporary_access' && ent.effective_plan_code === plan.code
          const isFeatured = plan.code === 'business'
          const teamLimitLabel = `${teamCount} / ${plan.max_team_members} staff`

          return (
            <article
              key={plan.code}
              className={`plan-tier-card ${isFeatured ? 'plan-tier-card--featured' : ''} ${isCurrentPaid || isCurrentFree ? 'plan-tier-card--active' : ''}`}
            >
              <div className="ptc-top">
                <div className="ptc-title-row">
                  <h3>{plan.short_name}</h3>
                  {isCurrentPaid || isCurrentFree ? (
                    <span className="status-badge status-badge--delivered">Current Plan</span>
                  ) : isCurrentTemp ? (
                    <span className="status-badge status-badge--pending">48h Temporary</span>
                  ) : null}
                </div>
                <div className="ptc-price">
                  <strong>{formatUGX(plan.price_ugx)}</strong>
                  <span>{plan.price_ugx === 0 ? 'Forever free' : `/ ${plan.billing_duration_days} days`}</span>
                </div>
                <p className="ptc-tagline">{plan.tagline}</p>
              </div>

              <ul className="ptc-features">
                {(Array.isArray(plan.features) ? plan.features : []).map((f) => (
                  <li key={f}>{f}</li>
                ))}
                <li>Seats capacity: {teamLimitLabel}</li>
              </ul>

              {plan.price_ugx === 0 ? (
                <button
                  type="button"
                  disabled={isCurrentFree}
                  className="dash-outline-btn full-width-btn"
                  onClick={handleDowngradeFree}
                >
                  {isCurrentFree ? 'Active Plan' : 'Downgrade to Free'}
                </button>
              ) : (
                <button
                  type="button"
                  className={isFeatured ? 'mobile-green-cta' : 'dash-blue-btn full-width-btn'}
                  onClick={() => openPaymentModal(plan)}
                >
                  {isCurrentPaid ? `Renew ${plan.short_name} (Submit Payment)` : `Pay & Activate ${plan.short_name}`}
                </button>
              )}
            </article>
          )
        })}
      </div>

      {/* 7. SUBSCRIPTION PAYMENT VERIFICATION HISTORY */}
      <section className="dash-card dash-table-card">
        <div className="dash-card-head">
          <h2>Subscription Payment Submissions</h2>
        </div>
        <div className="dash-table-scroll">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Plan</th>
                <th>Reference</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Temp Access</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(billing?.payments ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="td-muted">{formatKampalaDateTime(p.submitted_at)}</td>
                  <td className="td-strong">{p.plan_name}</td>
                  <td className="td-strong">{p.reference || '—'}</td>
                  <td>{p.payment_method}</td>
                  <td className="td-strong">{formatUGX(p.submitted_amount_ugx || p.amount_ugx)}</td>
                  <td>
                    {p.temporary_access_granted ? (
                      <span className="status-badge status-badge--processing">48h Granted</span>
                    ) : (
                      <span className="td-muted">Not granted</span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${
                        p.verification_status === 'verified'
                          ? 'status-badge--delivered'
                          : p.verification_status === 'rejected'
                            ? 'status-badge--cancelled'
                            : 'status-badge--pending'
                      }`}
                    >
                      {p.verification_status === 'pending'
                        ? 'Pending Verification'
                        : p.verification_status === 'verified'
                          ? 'Verified'
                          : p.verification_status === 'rejected'
                            ? 'Rejected'
                            : p.verification_status}
                    </span>
                    {p.rejection_reason && (
                      <div className="td-sub-sku" style={{ color: '#c93333', marginTop: 3 }}>
                        Reason: {p.rejection_reason}
                      </div>
                    )}
                    {p.info_request_note && p.verification_status === 'pending' && (
                      <div className="td-sub-sku" style={{ color: '#1468eb', marginTop: 3 }}>
                        Admin note: {p.info_request_note}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {(billing?.payments ?? []).length === 0 && (
                <tr>
                  <td colSpan={7} className="td-empty">
                    No subscription payment submissions yet. Select a paid plan above to submit your Mobile Money or Bank payment details.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 8. PLAN COMPARISON MATRIX */}
      <section className="dash-card dash-table-card">
        <div className="dash-card-head">
          <h2>Plan Comparison</h2>
        </div>
        <div className="dash-table-scroll">
          <table className="dash-table comparison-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th>Free</th>
                <th>Starter</th>
                <th>Business</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_COMPARISON_ROWS.map((row) => (
                <tr key={row.capability}>
                  <td className="td-strong">{row.capability}</td>
                  <td>{row.free}</td>
                  <td>{row.starter}</td>
                  <td className="td-strong">{row.business}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 9. MANUAL PAYMENT SUBMISSION MODAL */}
      {selectedPlan && (
        <div className="dash-modal-backdrop" onClick={() => !submitting && setSelectedPlan(null)}>
          <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>Submit Payment — {selectedPlan.name}</h3>
              <button type="button" className="modal-close-btn" onClick={() => !submitting && setSelectedPlan(null)}>
                ×
              </button>
            </div>

            {billing?.payment_instructions && (
              <div className="payment-order-banner" style={{ marginBottom: 14 }}>
                <span className="payment-info-dot" aria-hidden="true">i</span>
                <div className="payment-banner-copy">
                  <strong>Manual Verification &amp; 48h Temporary Access</strong>
                  <span style={{ fontSize: '0.82rem' }}>{billing.payment_instructions}</span>
                </div>
              </div>
            )}

            <div className="billing-eligibility-hint">
              {activeGrant ? (
                <span>An active 48-hour grant is already running; submitting another payment will not extend or reset the current timer.</span>
              ) : monthlyUsed >= monthlyLimit ? (
                <span>Monthly temporary access grants exhausted ({monthlyUsed}/{monthlyLimit}). Your payment will enter verification without temporary access.</span>
              ) : (
                <span>Eligible for 48-hour temporary {selectedPlan.name} access immediately upon submission ({monthlyUsed}/{monthlyLimit} grants used in {billing?.kampala_month}). Paid period starts only after admin approval.</span>
              )}
            </div>

            <form className="form-section-card" onSubmit={handleSubmitPayment}>
              <div className="dash-field">
                <label htmlFor="sub-pay-amt">Submitted Amount ({formatUGX(selectedPlan.price_ugx)} expected)</label>
                <input
                  id="sub-pay-amt"
                  type="number"
                  min={selectedPlan.price_ugx}
                  required
                  value={submittedAmount}
                  onChange={(e) => setSubmittedAmount(e.target.value)}
                />
              </div>

              <div className="dash-field">
                <label htmlFor="sub-pay-method">Payment Method</label>
                <select id="sub-pay-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className="dash-field">
                <label htmlFor="sub-pay-ref">Official Transaction Reference *</label>
                <input
                  id="sub-pay-ref"
                  type="text"
                  required
                  minLength={4}
                  placeholder="e.g. MTN-928374615"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                />
              </div>

              <div className="dash-field">
                <label htmlFor="sub-pay-ev">Payment Receipt / Evidence URL (Optional)</label>
                <input
                  id="sub-pay-ev"
                  type="url"
                  placeholder="https://... (verified against merchant/bank records)"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                />
              </div>

              <div className="dash-field">
                <label htmlFor="sub-pay-notes">Notes (Optional)</label>
                <input
                  id="sub-pay-notes"
                  type="text"
                  placeholder="Payer phone number or bank account name"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {submitError && <p className="auth-notice" style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }}>{submitError}</p>}

              <div className="form-footer-actions">
                <button type="button" className="dash-outline-btn" onClick={() => setSelectedPlan(null)} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="dash-navy-btn" disabled={submitting}>
                  {submitting ? 'Submitting…' : 'Submit Payment for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
