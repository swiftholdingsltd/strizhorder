import { computePaymentStatus, formatUGX, type OrderItem, type PaymentRecord } from '../data/mockData'
import type { BusinessProfile } from '../lib/db'

type PosInvoiceModalProps = {
  order: OrderItem | null
  payment?: PaymentRecord | null
  business: BusinessProfile
  onClose: () => void
  onShareWhatsApp: () => void
}

export function PosInvoiceModal({ order, payment = null, business, onClose, onShareWhatsApp }: PosInvoiceModalProps) {
  if (!order) return null

  const isPaymentReceipt = Boolean(payment)
  const subtotal = order.subtotal ?? order.amount
  const discount = order.discount ?? 0
  const deliveryFee = order.deliveryFee ?? 0
  const balance = Math.max(0, order.amount - order.paidAmount)
  const payStatus = order.paymentStatus ?? computePaymentStatus(order.amount, order.paidAmount)
  const cleanItemName = order.product.replace(/^\d+\s*×\s*/i, '').trim() || order.product
  const previouslyPaid = isPaymentReceipt ? Math.max(0, order.paidAmount - (payment?.amount ?? 0)) : 0
  const receiptCode = isPaymentReceipt
    ? `PAY${(payment?.transactionReference || payment?.id || order.id).replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase()}`
    : order.id.replace(/[^A-Z0-9]/gi, '').toUpperCase()

  return (
    <div className="dash-modal-backdrop pos-modal-backdrop" onClick={onClose}>
      <div className="pos-modal-shell" onClick={(event) => event.stopPropagation()}>
        <div className="pos-modal-toolbar no-print">
          <span>
            {isPaymentReceipt
              ? 'Mini-POS Payment Receipt (80mm / 58mm Ready)'
              : 'Mini-POS Thermal Invoice (80mm / 58mm Ready)'}
          </span>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close receipt">
            ×
          </button>
        </div>

        {/* Authentic Thermal Mini-POS Receipt Paper */}
        <div className="pos-receipt-paper pos-print-target" id="pos-thermal-receipt">
          <div className="pos-receipt-header">
            <div className="pos-store-name">{business.name.toUpperCase()}</div>
            <div className="pos-store-meta">{business.location || 'Kampala, Uganda'}</div>
            {business.phone && <div className="pos-store-meta">TEL: {business.phone}</div>}
            {business.email && <div className="pos-store-meta">{business.email}</div>}
          </div>

          <div className="pos-rule-double" />
          <div className="pos-receipt-title">
            {isPaymentReceipt ? 'OFFICIAL PAYMENT RECEIPT' : 'SALES RECEIPT / INVOICE'}
          </div>
          <div className="pos-rule-dashed" />

          <div className="pos-meta-grid">
            <div className="pos-kv">
              <span>{isPaymentReceipt ? 'ORDER NO:' : 'RECEIPT NO:'}</span>
              <strong>{order.id}</strong>
            </div>
            <div className="pos-kv">
              <span>DATE:</span>
              <span>{isPaymentReceipt ? payment?.date || order.date : order.date}</span>
            </div>
            {isPaymentReceipt ? (
              <>
                <div className="pos-kv">
                  <span>METHOD:</span>
                  <strong>{payment?.method}</strong>
                </div>
                {payment?.transactionReference && (
                  <div className="pos-kv">
                    <span>REF NO:</span>
                    <strong>{payment.transactionReference}</strong>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="pos-kv">
                  <span>CHANNEL:</span>
                  <span>{order.source}</span>
                </div>
                <div className="pos-kv">
                  <span>STATUS:</span>
                  <span>{order.status.toUpperCase()}</span>
                </div>
              </>
            )}
          </div>

          <div className="pos-rule-dashed" />

          <div className="pos-customer-block">
            <div className="pos-kv"><span>CUSTOMER:</span><strong>{order.customerName}</strong></div>
            <div className="pos-kv"><span>PHONE:</span><span>{order.phone}</span></div>
            <div className="pos-kv"><span>ADDRESS:</span><span>{order.location}</span></div>
            {order.deliveryPerson && (
              <div className="pos-kv"><span>RIDER:</span><span>{order.deliveryPerson}</span></div>
            )}
          </div>

          <div className="pos-rule-dashed" />

          {isPaymentReceipt && payment ? (
            <>
              <div className="pos-kv pos-kv--grand">
                <strong>AMOUNT RECEIVED</strong>
                <strong>{formatUGX(payment.amount)}</strong>
              </div>
              <div className="pos-rule-dotted" />
              <div className="pos-totals-block">
                <div className="pos-kv"><span>ITEM</span><span>{order.product}</span></div>
                <div className="pos-kv"><span>ORDER TOTAL</span><span>{formatUGX(order.amount)}</span></div>
                <div className="pos-kv"><span>PREVIOUSLY PAID</span><span>{formatUGX(previouslyPaid)}</span></div>
                <div className="pos-kv"><span>THIS PAYMENT</span><strong>{formatUGX(payment.amount)}</strong></div>
                <div className="pos-rule-dotted" />
                <div className="pos-kv"><span>TOTAL PAID</span><strong>{formatUGX(order.paidAmount)}</strong></div>
                <div className="pos-kv pos-kv--balance">
                  <strong>BALANCE DUE</strong>
                  <strong>{formatUGX(balance)}</strong>
                </div>
                {payment.notes && (
                  <div className="pos-kv"><span>NOTE</span><span>{payment.notes}</span></div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="pos-items-head">
                <span>QTY</span>
                <span>ITEM</span>
                <span className="pos-right">AMOUNT</span>
              </div>
              <div className="pos-rule-dotted" />

              <div className="pos-item-row">
                <span>{order.quantity}x</span>
                <span className="pos-item-desc">
                  {cleanItemName}
                  <small>@ {formatUGX(order.unitPrice)}</small>
                </span>
                <span className="pos-right">{formatUGX(subtotal)}</span>
              </div>

              <div className="pos-rule-dashed" />

              <div className="pos-totals-block">
                <div className="pos-kv"><span>SUBTOTAL</span><span>{formatUGX(subtotal)}</span></div>
                {discount > 0 && <div className="pos-kv"><span>DISCOUNT</span><span>- {formatUGX(discount)}</span></div>}
                {deliveryFee > 0 && <div className="pos-kv"><span>DELIVERY FEE</span><span>{formatUGX(deliveryFee)}</span></div>}
                <div className="pos-rule-dotted" />
                <div className="pos-kv pos-kv--grand">
                  <strong>TOTAL</strong>
                  <strong>{formatUGX(order.amount)}</strong>
                </div>
                <div className="pos-kv"><span>PAID</span><span>{formatUGX(order.paidAmount)}</span></div>
                <div className="pos-kv pos-kv--balance">
                  <strong>BALANCE DUE</strong>
                  <strong>{formatUGX(balance)}</strong>
                </div>
              </div>
            </>
          )}

          <div className="pos-rule-dashed" />

          <div className="pos-status-stamp">
            {payStatus === 'Paid' ? 'PAID IN FULL' : `PAYMENT STATUS: ${payStatus.toUpperCase()}`}
          </div>

          <div className="pos-barcode" aria-hidden="true">
            {Array.from({ length: 34 }).map((_, i) => (
              <span
                key={i}
                style={{
                  width: i % 5 === 0 ? '3px' : i % 2 === 0 ? '2px' : '1px',
                  marginRight: i % 3 === 0 ? '2px' : '1px',
                }}
              />
            ))}
          </div>
          <div className="pos-barcode-text">*{receiptCode}*</div>

          <div className="pos-footer-note">
            <div>{isPaymentReceipt ? 'Thank you for your payment!' : 'Thank you for shopping with us!'}</div>
            <div>Keep this receipt for your records.</div>
            <div className="pos-powered">Powered by STRIZH Orders</div>
          </div>
        </div>

        <div className="pos-modal-actions no-print">
          <button type="button" className="dash-outline-btn" onClick={onShareWhatsApp}>
            Share WhatsApp
          </button>
          <button type="button" className="dash-navy-btn" onClick={() => window.print()}>
            {isPaymentReceipt ? 'Print Payment Receipt' : 'Print Mini-POS Receipt'}
          </button>
        </div>
      </div>
    </div>
  )
}
