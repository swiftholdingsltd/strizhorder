import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

type QrCodeModalProps = {
  businessName: string
  publicSlug: string
  enabled: boolean
  onClose: () => void
}

export function QrCodeModal({ businessName, publicSlug, enabled, onClose }: QrCodeModalProps) {
  const [svgMarkup, setSvgMarkup] = useState('')
  const [copied, setCopied] = useState(false)
  const registerUrl = `${window.location.origin}/q/${encodeURIComponent(publicSlug)}/register`

  useEffect(() => {
    QRCode.toString(registerUrl, {
      type: 'svg',
      width: 240,
      margin: 2,
      color: { dark: '#041942', light: '#ffffff' },
    })
      .then(setSvgMarkup)
      .catch(() => setSvgMarkup(''))
  }, [registerUrl])

  return (
    <div className="dash-modal-backdrop" onClick={onClose}>
      <div className="dash-modal sq-qr-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dash-modal-head">
          <h3>Customer Self-Registration QR Code</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        {!enabled && (
          <div className="billing-alert billing-alert--warning" style={{ marginBottom: 12 }}>
            <strong>Public registration is currently disabled.</strong> Enable it in Settings → Queue Settings so customers can scan and join.
          </div>
        )}

        <div className="sq-qr-preview">
          <div className="sq-qr-box" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
          <strong>{businessName}</strong>
          <span>Scan with any phone camera to join the waiting line</span>
          <code className="sq-qr-url">{registerUrl}</code>
        </div>

        <div className="form-footer-actions" style={{ marginTop: 14, justifyContent: 'space-between' }}>
          <a className="dash-outline-btn" href={registerUrl} target="_blank" rel="noopener noreferrer">
            Open Link ↗
          </a>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="dash-outline-btn"
              onClick={() => {
                navigator.clipboard?.writeText(registerUrl)
                setCopied(true)
                window.setTimeout(() => setCopied(false), 2200)
              }}
            >
              {copied ? 'Copied ✓' : 'Copy Link'}
            </button>
            <button type="button" className="dash-blue-btn" onClick={() => window.print()}>
              Print QR Poster
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
