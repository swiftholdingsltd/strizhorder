import { useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { loadQueueWorkspace, queueApi } from '../lib/queueApi'
import { BottomWaveBanner, StrizhLogoMark } from './Icons'

type OnboardingWizardProps = {
  user: User | null
  initialBusinessName?: string
  initialEmail?: string
  initialPhone?: string
  onComplete: () => void
}

export function OnboardingWizard({
  user,
  initialBusinessName = '',
  initialEmail = '',
  initialPhone = '',
  onComplete,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Step 1: Business Profile
  const [businessName, setBusinessName] = useState(initialBusinessName || 'My Service Desk')
  const [category, setCategory] = useState('Salon & Barbershop')
  const [phone, setPhone] = useState(initialPhone || '+256 700 123456')
  const [email, setEmail] = useState(initialEmail || user?.email || '')
  const [city, setCity] = useState('Kampala')

  // Step 2: First Service
  const [serviceName, setServiceName] = useState('Haircut')
  const [servicePrefix, setServicePrefix] = useState('A')
  const [serviceDuration, setServiceDuration] = useState(20)

  // Step 3: First Station & Public QR
  const [stationName, setStationName] = useState('Station 01')
  const [enablePublicQr, setEnablePublicQr] = useState(true)

  const stepTitles = ['Business Profile', 'Your First Service', 'First Station & QR Check-In']

  async function finishSetup() {
    setError('')
    setSaving(true)
    try {
      if (user) {
        const ws = await loadQueueWorkspace(user.id)
        if (ws?.business.id) {
          await queueApi.updateBusinessQueueSettings(ws.business.id, {
            name: businessName.trim() || 'My Business',
            category,
            phone: phone.trim(),
            email: email.trim(),
            city: city.trim() || 'Kampala',
            publicRegistrationEnabled: enablePublicQr,
            onboardingCompleted: true,
          })

          if (serviceName.trim()) {
            const firstSvc = ws.services[0]
            await queueApi.saveServiceCategory(ws.business.id, ws.business.ownerId, {
              id: firstSvc?.id,
              name: serviceName.trim(),
              code_prefix: servicePrefix || 'A',
              avg_duration_minutes: Math.max(1, serviceDuration || 15),
            })
          }

          if (stationName.trim()) {
            const firstStn = ws.stations[0]
            await queueApi.saveServiceStation(ws.business.id, ws.business.ownerId, {
              id: firstStn?.id,
              name: stationName.trim(),
              status: 'open',
            })
          }
        }
      }
      onComplete()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save setup.')
    } finally {
      setSaving(false)
    }
  }

  function handleNext(e: FormEvent) {
    e.preventDefault()
    if (step < 3) setStep((s) => s + 1)
    else finishSetup()
  }

  return (
    <main className="onboarding-shell">
      <div className="onboarding-card anim-card-enter">
        <div className="onboarding-brand">
          <StrizhLogoMark className="onboarding-logo" />
          <div>
            <strong>STRIZH <b>Queue</b></strong>
            <span>Quick 3-Step Setup • Step {step} of 3</span>
          </div>
        </div>

        <div className="onboarding-progress" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={3}>
          <div style={{ width: `${(step / 3) * 100}%` }} />
        </div>

        <h1 className="onboarding-title">{stepTitles[step - 1]}</h1>

        <form className="onboarding-form" onSubmit={handleNext}>
          {step === 1 && (
            <>
              <div className="dash-field">
                <label htmlFor="ob-name">Business Name *</label>
                <input id="ob-name" type="text" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="ob-cat">Business Type</label>
                <select id="ob-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option>Salon &amp; Barbershop</option>
                  <option>Clinic &amp; Hospital</option>
                  <option>Restaurant &amp; Cafe</option>
                  <option>Repair Shop</option>
                  <option>Bank &amp; Financial Services</option>
                  <option>Government Service Office</option>
                  <option>Service Centre / Other</option>
                </select>
              </div>
              <div className="profile-fields-grid">
                <div className="dash-field">
                  <label htmlFor="ob-phone">Phone Number</label>
                  <input id="ob-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ob-city">City</label>
                  <input id="ob-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
              </div>
              <div className="dash-field">
                <label htmlFor="ob-email">Business Email</label>
                <input id="ob-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="card-sub-copy">Start with one main service — you can add more anytime in Queue Settings.</p>
              <div className="dash-field">
                <label htmlFor="ob-svc">First Service Name *</label>
                <input id="ob-svc" type="text" required placeholder="e.g. Haircut, Doctor Consultation, Phone Repair" value={serviceName} onChange={(e) => setServiceName(e.target.value)} />
              </div>
              <div className="profile-fields-grid">
                <div className="dash-field">
                  <label htmlFor="ob-pref">Ticket Prefix (e.g. A → A001)</label>
                  <input id="ob-pref" type="text" maxLength={2} value={servicePrefix} onChange={(e) => setServicePrefix(e.target.value.toUpperCase())} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ob-dur">Average Minutes per Customer</label>
                  <input id="ob-dur" type="number" min={1} max={240} value={serviceDuration} onChange={(e) => setServiceDuration(Number(e.target.value) || 15)} />
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <p className="card-sub-copy">Name your first service desk, chair, or counter and enable walk-in QR self-registration.</p>
              <div className="dash-field">
                <label htmlFor="ob-stn">First Service Station *</label>
                <input id="ob-stn" type="text" required placeholder="e.g. Station 01, Counter 1, Chair A" value={stationName} onChange={(e) => setStationName(e.target.value)} />
              </div>
              <div className="settings-integration-row">
                <div>
                  <strong>Enable Public QR Check-In</strong>
                  <span>Walk-in customers can scan a QR code to get a ticket without signing in</span>
                </div>
                <label className="toggle-pill">
                  <input type="checkbox" checked={enablePublicQr} onChange={(e) => setEnablePublicQr(e.target.checked)} />
                  <span>{enablePublicQr ? 'Enabled' : 'Off'}</span>
                </label>
              </div>
            </>
          )}

          {error && <p className="auth-notice">{error}</p>}

          <div className="onboarding-actions">
            {step > 1 ? (
              <button type="button" className="dash-outline-btn" onClick={() => setStep((s) => s - 1)} disabled={saving}>
                ← Back
              </button>
            ) : <span />}
            <button type="submit" className="dash-blue-btn" disabled={saving}>
              {saving ? 'Saving…' : step < 3 ? 'Continue →' : 'Finish Setup →'}
            </button>
          </div>
        </form>
      </div>
      <BottomWaveBanner className="ready-bottom-waves" />
    </main>
  )
}
