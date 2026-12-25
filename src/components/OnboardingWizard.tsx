import { useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { dbCreateProduct, dbUpdateBusinessProfile, loadLiveWorkspace } from '../lib/db'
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
  const [businessName, setBusinessName] = useState(initialBusinessName || 'My Fashion Store')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Fashion & Apparel')

  // Step 2: Contact Info
  const [phone, setPhone] = useState(initialPhone || '+256 700 123456')
  const [whatsappNumber, setWhatsappNumber] = useState(initialPhone || '+256 700 123456')
  const [email, setEmail] = useState(initialEmail || user?.email || '')

  // Step 3: Location
  const [country, setCountry] = useState('Uganda')
  const [city, setCity] = useState('Kampala')
  const [address, setAddress] = useState('Kampala, Uganda')

  // Step 4: Preferences
  const [currency, setCurrency] = useState('UGX')
  const [timezone, setTimezone] = useState('Africa/Kampala')
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY')

  // Step 5: Delivery Configuration
  const [pickupEnabled, setPickupEnabled] = useState(true)
  const [deliveryEnabled, setDeliveryEnabled] = useState(true)
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('5000')

  // Step 6: First Product (Optional)
  const [firstProductName, setFirstProductName] = useState('')
  const [firstProductPrice, setFirstProductPrice] = useState('')
  const [firstProductStock, setFirstProductStock] = useState('25')

  const stepTitles = [
    'Business Profile',
    'Contact Information',
    'Location',
    'Business Preferences',
    'Delivery Configuration',
    'Add Your First Product',
  ]

  async function finishOnboarding(skipProduct: boolean) {
    setError('')
    setSaving(true)
    try {
      if (user) {
        const workspace = await loadLiveWorkspace(user)
        if (workspace?.business.id) {
          await dbUpdateBusinessProfile(workspace.business.id, {
            name: businessName.trim() || 'My Business',
            description: description.trim(),
            category,
            phone: phone.trim(),
            whatsappNumber: whatsappNumber.trim(),
            email: email.trim(),
            country: country.trim(),
            city: city.trim(),
            location: address.trim(),
            currency,
            timezone,
            dateFormat,
            pickupEnabled,
            deliveryEnabled,
            defaultDeliveryFee: Math.max(0, Number(defaultDeliveryFee) || 0),
            onboardingCompleted: true,
          })

          if (!skipProduct && firstProductName.trim()) {
            await dbCreateProduct(workspace.business.id, user.id, {
              name: firstProductName.trim(),
              price: Math.max(0, Number(firstProductPrice.replace(/,/g, '')) || 0),
              stock: Math.max(0, Number(firstProductStock) || 0),
              artwork: 'shoes',
              status: 'Active',
            })
          }
        }
      }
      onComplete()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save business setup.')
    } finally {
      setSaving(false)
    }
  }

  function handleNext(event: FormEvent) {
    event.preventDefault()
    if (step < 6) setStep((s) => s + 1)
    else finishOnboarding(false)
  }

  return (
    <main className="onboarding-shell">
      <div className="onboarding-card anim-card-enter">
        <div className="onboarding-brand">
          <StrizhLogoMark className="onboarding-logo" />
          <div>
            <strong>STRIZH <b>Orders</b></strong>
            <span>Step {step} of 6 — {stepTitles[step - 1]}</span>
          </div>
        </div>

        <div className="onboarding-progress" aria-hidden="true">
          <div className="onboarding-progress-fill" style={{ width: `${(step / 6) * 100}%` }} />
        </div>

        <form className="onboarding-form" onSubmit={handleNext}>
          {step === 1 && (
            <>
              <div className="dash-field">
                <label htmlFor="ob-name">Business Name</label>
                <input id="ob-name" type="text" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="ob-cat">Business Category</label>
                <select id="ob-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option>Fashion &amp; Apparel</option>
                  <option>Shoes &amp; Accessories</option>
                  <option>Electronics &amp; Gadgets</option>
                  <option>Beauty &amp; Cosmetics</option>
                  <option>Food &amp; Catering</option>
                  <option>Other Retail</option>
                </select>
              </div>
              <div className="dash-field">
                <label htmlFor="ob-desc">Business Description (Optional)</label>
                <input id="ob-desc" type="text" placeholder="e.g. Trendy footwear & apparel in Kampala" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="dash-field">
                <label htmlFor="ob-phone">Phone Number</label>
                <input id="ob-phone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="ob-wa">WhatsApp Number</label>
                <input id="ob-wa" type="tel" required value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="ob-email">Business Email</label>
                <input id="ob-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="dash-field">
                <label htmlFor="ob-country">Country</label>
                <input id="ob-country" type="text" required value={country} onChange={(e) => setCountry(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="ob-city">City or District</label>
                <input id="ob-city" type="text" required value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="ob-addr">Physical Address</label>
                <input id="ob-addr" type="text" required value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="dash-field">
                <label htmlFor="ob-curr">Default Currency</label>
                <select id="ob-curr" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="UGX">UGX — Ugandan Shilling</option>
                  <option value="KES">KES — Kenyan Shilling</option>
                  <option value="TZS">TZS — Tanzanian Shilling</option>
                  <option value="USD">USD — US Dollar</option>
                </select>
              </div>
              <div className="dash-field">
                <label htmlFor="ob-tz">Time Zone</label>
                <select id="ob-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  <option value="Africa/Kampala">Africa/Kampala (EAT, UTC+3)</option>
                  <option value="Africa/Nairobi">Africa/Nairobi (EAT, UTC+3)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div className="dash-field">
                <label htmlFor="ob-df">Date Format</label>
                <select id="ob-df" value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <label className="settings-integration-row">
                <div>
                  <strong>Pickup Available</strong>
                  <span>Allow customers to collect orders at your shop</span>
                </div>
                <input type="checkbox" checked={pickupEnabled} onChange={(e) => setPickupEnabled(e.target.checked)} />
              </label>
              <label className="settings-integration-row">
                <div>
                  <strong>Delivery Available</strong>
                  <span>Deliver orders via boda or courier</span>
                </div>
                <input type="checkbox" checked={deliveryEnabled} onChange={(e) => setDeliveryEnabled(e.target.checked)} />
              </label>
              <div className="dash-field">
                <label htmlFor="ob-fee">Default Delivery Fee ({currency})</label>
                <input id="ob-fee" type="number" min={0} value={defaultDeliveryFee} onChange={(e) => setDefaultDeliveryFee(e.target.value)} />
              </div>
            </>
          )}

          {step === 6 && (
            <>
              <div className="dash-field">
                <label htmlFor="ob-pname">First Product Name (Optional)</label>
                <input id="ob-pname" type="text" placeholder="e.g. Sports Shoes" value={firstProductName} onChange={(e) => setFirstProductName(e.target.value)} />
              </div>
              <div className="inline-two-inputs">
                <div className="dash-field">
                  <label htmlFor="ob-pprice">Selling Price ({currency})</label>
                  <input id="ob-pprice" type="text" inputMode="numeric" placeholder="60000" value={firstProductPrice} onChange={(e) => setFirstProductPrice(e.target.value)} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ob-pstock">Stock Qty</label>
                  <input id="ob-pstock" type="number" min={0} value={firstProductStock} onChange={(e) => setFirstProductStock(e.target.value)} />
                </div>
              </div>
            </>
          )}

          {error && <p className="auth-notice" role="status">{error}</p>}

          <div className="onboarding-actions">
            {step > 1 ? (
              <button type="button" className="dash-outline-btn" onClick={() => setStep((s) => s - 1)}>
                Back
              </button>
            ) : (
              <span />
            )}

            <div className="onboarding-right-btns">
              {step === 6 && (
                <button type="button" className="dash-outline-btn" disabled={saving} onClick={() => finishOnboarding(true)}>
                  Skip for Now
                </button>
              )}
              <button type="submit" className="dash-navy-btn" disabled={saving}>
                {saving ? 'Saving…' : step < 6 ? 'Continue →' : 'Finish Setup'}
              </button>
            </div>
          </div>
        </form>
      </div>
      <BottomWaveBanner className="ready-bottom-waves" />
    </main>
  )
}
