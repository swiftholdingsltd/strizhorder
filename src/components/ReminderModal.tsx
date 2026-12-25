import { useEffect, useState } from 'react'
import { formatUGX, type OrderItem } from '../data/mockData'
import { SendPlaneIcon, WhatsAppLogo } from './Icons'

type ReminderModalProps = {
  open: boolean
  recipientName: string
  recipientPhone: string
  businessName: string
  order?: OrderItem | null
  onClose: () => void
  onResult: (msg: string) => void
}

type TemplateKey = 'payment' | 'status' | 'pickup' | 'custom'

export function ReminderModal({
  open,
  recipientName,
  recipientPhone,
  businessName,
  order,
  onClose,
  onResult,
}: ReminderModalProps) {
  const [template, setTemplate] = useState<TemplateKey>('payment')
  const [body, setBody] = useState('')
  const [sendingSms, setSendingSms] = useState(false)

  const balance = order ? Math.max(0, order.amount - order.paidAmount) : 0

  function buildTemplateText(key: TemplateKey): string {
    if (key === 'payment') {
      if (order && balance > 0) {
        return `Hello ${recipientName}, friendly reminder from ${businessName} regarding your order ${order.id} (${order.product}). Paid: ${formatUGX(order.paidAmount)}, Remaining Balance: ${formatUGX(balance)}. Thank you!`
      }
      return `Hello ${recipientName}, thank you for your order with ${businessName}! Let us know if you need anything else.`
    }
    if (key === 'status') {
      if (order) {
        return `Hello ${recipientName}, update from ${businessName}: your order ${order.id} (${order.product}) is now ${order.status}. We will keep you updated!`
      }
      return `Hello ${recipientName}, your order from ${businessName} is being processed.`
    }
    if (key === 'pickup') {
      if (order) {
        return `Hello ${recipientName}, your order ${order.id} from ${businessName} is ready for delivery/pickup at ${order.location}. Please confirm availability.`
      }
      return `Hello ${recipientName}, your order from ${businessName} is ready for delivery/pickup.`
    }
    return `Hello ${recipientName}, quick follow-up from ${businessName}: `
  }

  useEffect(() => {
    if (open) {
      setTemplate('payment')
      setBody(buildTemplateText('payment'))
    }
  }, [open, order?.id, recipientName])

  if (!open) return null

  function selectTemplate(key: TemplateKey) {
    setTemplate(key)
    setBody(buildTemplateText(key))
  }

  async function sendViaYoolaSms() {
    if (!body.trim()) return
    setSendingSms(true)
    try {
      const response = await fetch('/api/reminders/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: recipientPhone, message: body.trim() }),
      })
      const data = await response.json().catch(() => ({})) as { ok?: boolean; error?: string }
      if (response.ok) {
        onResult(`SMS reminder sent to ${recipientName} (${recipientPhone}) via Yoola SMS.`)
        onClose()
      } else {
        onResult(data.error || 'Yoola SMS unavailable locally — try Send via WhatsApp.')
      }
    } catch {
      onResult('Could not reach Yoola SMS endpoint — try Send via WhatsApp.')
    } finally {
      setSendingSms(false)
    }
  }

  function sendViaWhatsApp() {
    if (!body.trim()) return
    const digits = recipientPhone.replace(/[^0-9]/g, '')
    const encoded = encodeURIComponent(body.trim())
    const url = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`
    window.open(url, '_blank', 'noopener,noreferrer')
    onResult(`Opened WhatsApp reminder for ${recipientName}.`)
    onClose()
  }

  return (
    <div className="dash-modal-backdrop" onClick={onClose}>
      <div className="dash-modal reminder-modal" onClick={(event) => event.stopPropagation()}>
        <div className="dash-modal-head">
          <h3>Send Message Reminder</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close reminder modal">
            ×
          </button>
        </div>

        <div className="reminder-recipient-bar">
          <div>
            <strong>{recipientName}</strong>
            <span>{recipientPhone}</span>
          </div>
          {order && <span className="order-id-pill">{order.id}</span>}
        </div>

        <div className="reminder-template-chips">
          {(
            [
              ['payment', 'Payment Balance'],
              ['status', 'Order Status'],
              ['pickup', 'Ready / Delivery'],
              ['custom', 'Custom'],
            ] as [TemplateKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`mobile-chip ${template === key ? 'mobile-chip--blue' : ''}`}
              onClick={() => selectTemplate(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="dash-field">
          <label htmlFor="reminder-message-box">Reminder Message</label>
          <textarea
            id="reminder-message-box"
            rows={4}
            className="reminder-textarea"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write your reminder message..."
          />
          <small className="reminder-char-count">{body.length} / 320 characters (SMS friendly)</small>
        </div>

        <div className="reminder-actions">
          <button
            type="button"
            className="dash-navy-btn"
            disabled={sendingSms || !body.trim()}
            onClick={sendViaYoolaSms}
          >
            <SendPlaneIcon />
            <span>{sendingSms ? 'Sending SMS…' : 'Send via SMS'}</span>
          </button>
          <button
            type="button"
            className="dash-wa-share-btn"
            disabled={!body.trim()}
            onClick={sendViaWhatsApp}
          >
            <WhatsAppLogo className="wa-share-svg" />
            <span>Send via WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  )
}
