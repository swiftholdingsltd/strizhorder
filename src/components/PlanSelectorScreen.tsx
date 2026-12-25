import { useState } from 'react'
import { PLAN_LIST, type PlanCode } from '../lib/plans'
import { BottomWaveBanner, StrizhLogoMark } from './Icons'

type PlanSelectorScreenProps = {
  businessName: string
  toastBanner?: string
  currentPlan?: PlanCode
  onSelectPlan: (planCode: PlanCode) => Promise<void> | void
}

export function PlanSelectorScreen({
  businessName,
  toastBanner = 'Business profile saved! Now choose the plan that fits your store.',
  currentPlan = 'free',
  onSelectPlan,
}: PlanSelectorScreenProps) {
  const [busyPlan, setBusyPlan] = useState<PlanCode | null>(null)

  async function choose(planCode: PlanCode) {
    setBusyPlan(planCode)
    try {
      await onSelectPlan(planCode)
    } finally {
      setBusyPlan(null)
    }
  }

  return (
    <main className="plan-picker-shell">
      <div className="plan-picker-inner">
        <div className="plan-picker-toast" role="status">
          <span className="plan-toast-check">✓</span>
          <span>{toastBanner}</span>
        </div>

        <header className="plan-picker-header">
          <div className="plan-picker-brand">
            <StrizhLogoMark className="onboarding-logo" />
            <strong>
              STRIZH <b>Orders</b>
            </strong>
          </div>
          <h1>Choose Your Subscription Plan</h1>
          <p>
            Setting up <strong>{businessName || 'your business'}</strong> — start free and upgrade anytime as your
            orders grow.
          </p>
        </header>

        <div className="plan-cards-grid">
          {PLAN_LIST.map((plan) => {
            const isFeatured = plan.code === 'business'
            const isCurrent = currentPlan === plan.code
            return (
              <article
                key={plan.code}
                className={`plan-tier-card ${isFeatured ? 'plan-tier-card--featured' : ''}`}
              >
                <div className="ptc-top">
                  <div className="ptc-title-row">
                    <h2>{plan.shortName}</h2>
                    {plan.badge && <span className="ptc-badge">{plan.badge}</span>}
                  </div>
                  <div className="ptc-price">
                    <strong>{plan.priceLabel}</strong>
                    <span>{plan.periodLabel}</span>
                  </div>
                  <p className="ptc-tagline">{plan.tagline}</p>
                </div>

                <ul className="ptc-features">
                  {plan.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={busyPlan !== null}
                  className={isFeatured ? 'mobile-green-cta' : plan.code === 'starter' ? 'dash-blue-btn full-width-btn' : 'dash-navy-btn full-width-btn'}
                  onClick={() => choose(plan.code)}
                >
                  {busyPlan === plan.code
                    ? 'Activating…'
                    : plan.code === 'free'
                      ? 'Start with Free Plan'
                      : isCurrent
                        ? `Continue with ${plan.shortName}`
                        : `Choose ${plan.shortName}`}
                </button>
              </article>
            )
          })}
        </div>
      </div>

      <BottomWaveBanner className="ready-bottom-waves" />
    </main>
  )
}
