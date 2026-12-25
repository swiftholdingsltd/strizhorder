import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCsv,
  computeRemainingSeconds,
  formatRemainingDuration,
  getKampalaMonthBounds,
  TEMP_ACCESS_DURATION_HOURS,
  TEMP_ACCESS_MONTHLY_LIMIT,
} from '../src/lib/tempAccessPolicy.ts'
import workerApp from '../worker/index.ts'

test('Policy constants match STRIZH 48-hour / 5-grant monthly specification', () => {
  assert.equal(TEMP_ACCESS_DURATION_HOURS, 48)
  assert.equal(TEMP_ACCESS_MONTHLY_LIMIT, 5)
})

test('Africa/Kampala (UTC+3) month boundary splits 2026-12-31T20:59:59Z and 2026-12-31T21:00:00Z accurately', () => {
  const decEndKampala = new Date('2026-12-31T20:59:59.000Z') // 2026-12-31 23:59:59 EAT
  const janStartKampala = new Date('2026-12-31T21:00:00.000Z') // 2027-01-01 00:00:00 EAT

  const b1 = getKampalaMonthBounds(decEndKampala)
  const b2 = getKampalaMonthBounds(janStartKampala)

  assert.equal(b1.label, 'December 2026')
  assert.equal(b1.monthStartUtc.toISOString(), '2026-11-30T21:00:00.000Z')
  assert.equal(b1.monthEndUtc.toISOString(), '2026-12-31T21:00:00.000Z')

  assert.equal(b2.label, 'January 2027')
  assert.equal(b2.monthStartUtc.toISOString(), '2026-12-31T21:00:00.000Z')
  assert.equal(b2.monthEndUtc.toISOString(), '2027-01-31T21:00:00.000Z')
})

test('Server-synchronized countdown computes exact remaining duration and expires at zero', () => {
  const expiresAt = '2026-12-27T10:00:00.000Z'
  const beforeExpiry = Date.parse('2026-12-25T10:00:00.000Z') // exactly 48h left
  const oneSecBefore = Date.parse('2026-12-27T09:59:59.000Z')
  const atExpiry = Date.parse('2026-12-27T10:00:00.000Z')
  const afterExpiry = Date.parse('2026-12-27T12:00:00.000Z')

  assert.equal(computeRemainingSeconds(expiresAt, beforeExpiry), 48 * 3600)
  assert.equal(formatRemainingDuration(48 * 3600), '48h 00m 00s')
  assert.equal(computeRemainingSeconds(expiresAt, oneSecBefore), 1)
  assert.equal(formatRemainingDuration(1), '00h 00m 01s')
  assert.equal(computeRemainingSeconds(expiresAt, atExpiry), 0)
  assert.equal(computeRemainingSeconds(expiresAt, afterExpiry), 0)
  assert.equal(formatRemainingDuration(0), 'Expired')
})

test('CSV export helper safely escapes commas, quotes, and newlines', () => {
  const csv = buildCsv(
    ['Business', 'Notes'],
    [['Sarah "VIP", Store', 'Line 1\nLine 2']],
  )
  assert.equal(csv, 'Business,Notes\n"Sarah ""VIP"", Store","Line 1\nLine 2"')
})

test('Worker health endpoint responds 200 with server_now timestamp', async () => {
  const res = await workerApp.request('/api/health', { method: 'GET' }, {})
  assert.equal(res.status, 200)
  const json = (await res.json()) as { status: string; server_now: string }
  assert.equal(json.status, 'ok')
  assert.ok(Number.isFinite(Date.parse(json.server_now)))
})

test('Worker blocks unauthenticated access to all billing, queue, and superadmin endpoints with 401', async () => {
  const protectedRoutes: Array<[string, string]> = [
    ['GET', '/api/billing/00000000-0000-0000-0000-000000000001/status'],
    ['POST', '/api/billing/00000000-0000-0000-0000-000000000001/payments'],
    ['POST', '/api/billing/00000000-0000-0000-0000-000000000001/downgrade-free'],
    ['POST', '/api/support/tickets'],
    ['GET', '/api/queue/00000000-0000-0000-0000-000000000001/summary'],
    ['POST', '/api/queue/00000000-0000-0000-0000-000000000001/tickets'],
    ['POST', '/api/queue/00000000-0000-0000-0000-000000000001/call-next'],
    ['POST', '/api/queue/tickets/00000000-0000-0000-0000-000000000001/transition'],
    ['POST', '/api/queue/00000000-0000-0000-0000-000000000001/sync'],
    ['POST', '/api/queue/00000000-0000-0000-0000-000000000001/display-token/regenerate'],
    ['GET', '/api/superadmin/me'],
    ['GET', '/api/superadmin/overview'],
    ['GET', '/api/superadmin/businesses'],
    ['GET', '/api/superadmin/users'],
    ['GET', '/api/superadmin/payments'],
    ['POST', '/api/superadmin/payments/00000000-0000-0000-0000-000000000001/approve'],
    ['POST', '/api/superadmin/payments/00000000-0000-0000-0000-000000000001/reject'],
    ['GET', '/api/superadmin/temp-grants'],
    ['POST', '/api/superadmin/temp-grants/00000000-0000-0000-0000-000000000001/revoke'],
    ['GET', '/api/superadmin/plans'],
    ['GET', '/api/superadmin/revenue'],
    ['GET', '/api/superadmin/revenue.csv'],
    ['GET', '/api/superadmin/audit-logs'],
    ['GET', '/api/superadmin/support'],
    ['PUT', '/api/superadmin/settings'],
  ]

  for (const [method, path] of protectedRoutes) {
    const res = await workerApp.request(path, { method }, {})
    assert.equal(res.status, 401, `Expected 401 on unauthenticated ${method} ${path}, got ${res.status}`)
  }
})

test('Worker rejects Radar Board request without revocable display access token with 403', async () => {
  const res = await workerApp.request('/api/public/q/glow-salon/board', { method: 'GET' }, {})
  assert.equal(res.status, 403)
})

test('Worker rejects malformed JSON on payment submission with 400 when token is present', async () => {
  const fakeToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature1234567890'
  const res = await workerApp.request(
    '/api/billing/00000000-0000-0000-0000-000000000001/payments',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${fakeToken}`, 'Content-Type': 'application/json' },
      body: '{invalid-json',
    },
    {},
  )
  assert.equal(res.status, 400)
})
