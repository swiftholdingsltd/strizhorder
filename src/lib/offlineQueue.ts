/**
 * STRIZH Queue — Offline-First IndexedDB Persistence & Transactional Outbox
 * Ensures queue operations work uninterrupted offline, prevents multi-device
 * ticket-number collisions via device-scoped local ticket codes, and replays
 * idempotently via client_op_id on reconnect.
 */

export type QueueTicketStatus =
  | 'waiting'
  | 'called'
  | 'being_served'
  | 'completed'
  | 'skipped'
  | 'cancelled'
  | 'no_show'

export type QueueTicketRecord = {
  id: string
  business_id: string
  ticket_number: string
  public_token: string
  customer_id: string | null
  customer_name: string
  customer_phone: string
  service_category_id: string | null
  service_name: string
  service_station_id: string | null
  station_name: string | null
  assigned_staff_id: string | null
  assigned_staff_name: string | null
  source: 'staff' | 'public_qr' | 'offline_sync'
  priority: number
  status: QueueTicketStatus
  notes: string | null
  created_at: string
  called_at: string | null
  served_at: string | null
  completed_at: string | null
  updated_at: string
  pendingSync?: boolean
}

export type ServiceCategoryRecord = {
  id: string
  business_id: string
  name: string
  code_prefix: string
  avg_duration_minutes: number
  description: string | null
  is_active: boolean
  sort_order: number
}

export type ServiceStationRecord = {
  id: string
  business_id: string
  name: string
  service_category_id: string | null
  assigned_staff_id: string | null
  status: 'open' | 'paused' | 'closed'
  is_active: boolean
  sort_order: number
}

export type OutboxOperation = {
  opId: string
  businessId: string
  deviceId: string
  localTimestamp: string
  opType: 'register_ticket' | 'transition_ticket'
  payload: Record<string, unknown>
  syncStatus: 'pending' | 'syncing' | 'failed'
  retryCount: number
  lastError?: string
}

export type OfflineWorkspaceSnapshot = {
  businessId: string
  updatedAt: string
  services: ServiceCategoryRecord[]
  stations: ServiceStationRecord[]
  tickets: QueueTicketRecord[]
}

const DB_NAME = 'strizh_queue_offline_v1'
const DB_VERSION = 1
const STORE_SNAPSHOTS = 'snapshots'
const STORE_OUTBOX = 'outbox'
const DEVICE_KEY = 'strizh_queue_device_id'
const OFFLINE_SEQ_KEY = 'strizh_queue_offline_seq'

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'DEV'
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY)
    if (existing && existing.length >= 3) return existing
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = ''
    for (let i = 0; i < 3; i++) {
      code += chars[Math.floor(Math.random() * chars.length)]
    }
    window.localStorage.setItem(DEVICE_KEY, code)
    return code
  } catch {
    return 'DEV'
  }
}

/**
 * Collision-free offline ticket code: e.g. Q-D4K-01.
 * Distinct per device so multiple offline devices never collide before server sync.
 */
export function allocateOfflineTicketNumber(): { deviceId: string; ticketNumber: string } {
  const deviceId = getOrCreateDeviceId()
  let next = 1
  if (typeof window !== 'undefined') {
    try {
      const todayKey = `${OFFLINE_SEQ_KEY}_${new Date().toISOString().slice(0, 10)}`
      const current = Number(window.localStorage.getItem(todayKey) || '0')
      next = Number.isFinite(current) ? current + 1 : 1
      window.localStorage.setItem(todayKey, String(next))
    } catch {
      next = Math.floor(Math.random() * 90) + 10
    }
  }
  return {
    deviceId,
    ticketNumber: `Q-${deviceId}-${String(next).padStart(2, '0')}`,
  }
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'businessId' })
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        const store = db.createObjectStore(STORE_OUTBOX, { keyPath: 'opId' })
        store.createIndex('businessId', 'businessId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
  })
}

export async function saveOfflineSnapshot(snapshot: OfflineWorkspaceSnapshot): Promise<void> {
  const db = await openOfflineDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite')
    tx.objectStore(STORE_SNAPSHOTS).put(snapshot)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function loadOfflineSnapshot(businessId: string): Promise<OfflineWorkspaceSnapshot | null> {
  const db = await openOfflineDb()
  if (!db) return null
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SNAPSHOTS, 'readonly')
    const req = tx.objectStore(STORE_SNAPSHOTS).get(businessId)
    req.onsuccess = () => resolve((req.result as OfflineWorkspaceSnapshot | undefined) ?? null)
    req.onerror = () => resolve(null)
  })
}

export async function enqueueOutboxOp(op: OutboxOperation): Promise<void> {
  const db = await openOfflineDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite')
    tx.objectStore(STORE_OUTBOX).put(op)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function listOutboxOps(businessId: string): Promise<OutboxOperation[]> {
  const db = await openOfflineDb()
  if (!db) return []
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_OUTBOX, 'readonly')
    const idx = tx.objectStore(STORE_OUTBOX).index('businessId')
    const req = idx.getAll(businessId)
    req.onsuccess = () => {
      const items = (req.result as OutboxOperation[] | undefined) ?? []
      items.sort((a, b) => a.localTimestamp.localeCompare(b.localTimestamp))
      resolve(items)
    }
    req.onerror = () => resolve([])
  })
}

export async function removeOutboxOp(opId: string): Promise<void> {
  const db = await openOfflineDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite')
    tx.objectStore(STORE_OUTBOX).delete(opId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function markOutboxOpFailed(op: OutboxOperation, errorMsg: string): Promise<void> {
  await enqueueOutboxOp({
    ...op,
    syncStatus: 'failed',
    retryCount: op.retryCount + 1,
    lastError: errorMsg,
  })
}

/**
 * Broadcasts local queue state to any Radar Board tab open on the same device
 * so display updates work even during an offline outage.
 */
export function broadcastLocalBoardUpdate(slug: string, tickets: QueueTicketRecord[]) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
  try {
    const ch = new BroadcastChannel('strizh-queue-local')
    ch.postMessage({ type: 'local_tickets_updated', slug, tickets, sentAt: new Date().toISOString() })
    ch.close()
  } catch {
    // Ignore unsupported browser environments
  }
}
