import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { buildCsv } from '../lib/tempAccessPolicy'
import { StrizhLogoMark } from './Icons'
import {
  BellIcon,
  CheckCircleSolidIcon,
  ClockKpiIcon,
  CrownIcon,
  EditIcon,
  InvoiceIcon,
  MenuIcon,
  NavCustomersIcon,
  NavDashboardIcon,
  NavReportsIcon,
  NavSettingsIcon,
  SearchIcon,
  TrashIcon,
  UserIcon,
} from './DashboardIcons'
import { CustomerBillingPanel } from './CustomerBillingPanel'
import { LegalPage, type LegalDocType } from './LegalModal'
import { QrCodeModal } from './QrCodeModal'
import { createCustomerSupportTicket } from '../lib/superadminApi'
import {
  loadQueueWorkspace,
  queueApi,
  type QueueBusinessProfile,
  type QueueCustomerRow,
  type QueueDashboardSummary,
  type QueueNotificationRow,
  type QueueTeamMemberRow,
} from '../lib/queueApi'
import {
  allocateOfflineTicketNumber,
  broadcastLocalBoardUpdate,
  enqueueOutboxOp,
  listOutboxOps,
  loadOfflineSnapshot,
  markOutboxOpFailed,
  removeOutboxOp,
  saveOfflineSnapshot,
  type OutboxOperation,
  type QueueTicketRecord,
  type QueueTicketStatus,
  type ServiceCategoryRecord,
  type ServiceStationRecord,
} from '../lib/offlineQueue'

export type QueueSection = 'dashboard' | 'queue' | 'customers' | 'team' | 'reports' | 'settings' | 'notifications'
type QueueSettingsTab = 'profile' | 'account' | 'notifications' | 'subscription' | 'appearance' | 'queue-settings'

type QueueDashboardProps = {
  user: User | null
  initialSection?: QueueSection
  onSignOut: () => void
}

const STATUS_LABELS: Record<QueueTicketStatus, string> = {
  waiting: 'Waiting',
  called: 'Called',
  being_served: 'Being Served',
  completed: 'Completed',
  skipped: 'Skipped',
  cancelled: 'Cancelled',
  no_show: 'No Show',
}

function statusBadgeClass(status: QueueTicketStatus): string {
  switch (status) {
    case 'being_served': return 'status-badge status-badge--processing'
    case 'called':
    case 'completed': return 'status-badge status-badge--delivered'
    case 'waiting': return 'status-badge status-badge--pending'
    default: return 'status-badge status-badge--cancelled'
  }
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-UG', {
    timeZone: 'Africa/Kampala',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d)
}

function formatDateShort(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-UG', {
    timeZone: 'Africa/Kampala',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function QueueDashboard({ user, initialSection = 'dashboard', onSignOut }: QueueDashboardProps) {
  const [section, setSection] = useState<QueueSection>(initialSection)
  const [settingsTab, setSettingsTab] = useState<QueueSettingsTab>('profile')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null)
  const [toast, setToast] = useState('')

  // Workspace live state
  const [loading, setLoading] = useState(true)
  const [business, setBusiness] = useState<QueueBusinessProfile | null>(null)
  const [userRole, setUserRole] = useState('Owner')
  const [subscription, setSubscription] = useState({
    id: 'default-sub',
    planCode: 'free',
    planName: 'Free Plan',
    isTemporary: false,
    expiresAt: null as string | null,
    maxTeamMembers: 1,
  })
  const [services, setServices] = useState<ServiceCategoryRecord[]>([])
  const [stations, setStations] = useState<ServiceStationRecord[]>([])
  const [tickets, setTickets] = useState<QueueTicketRecord[]>([])
  const [customers, setCustomers] = useState<QueueCustomerRow[]>([])
  const [team, setTeam] = useState<QueueTeamMemberRow[]>([])
  const [notifications, setNotifications] = useState<QueueNotificationRow[]>([])
  const [summary, setSummary] = useState<QueueDashboardSummary | null>(null)
  const [summaryRange, setSummaryRange] = useState<'today' | '7d' | 'month' | '30d'>('today')

  // Offline & Sync state
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [syncState, setSyncState] = useState<'online' | 'offline' | 'syncing' | 'failed'>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online',
  )
  const [pendingOps, setPendingOps] = useState<OutboxOperation[]>([])

  // Queue Management filters & selected station
  const [queueFilter, setQueueFilter] = useState<'active' | 'waiting' | 'called' | 'being_served' | 'completed' | 'skipped'>('active')
  const [queueSearch, setQueueSearch] = useState('')
  const [selectedStationId, setSelectedStationId] = useState('')
  const [callingNext, setCallingNext] = useState(false)

  // Modals
  const [showRegisterModal, setShowRegisterModal] = useState(false)
  const [showQrModal, setShowQrModal] = useState(false)
  const [lastIssuedTicket, setLastIssuedTicket] = useState<QueueTicketRecord | null>(null)

  // Register Customer / Ticket Form
  const [regCustomerSearch, setRegCustomerSearch] = useState('')
  const [regCustomerId, setRegCustomerId] = useState<string | null>(null)
  const [regName, setRegName] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regServiceId, setRegServiceId] = useState('')
  const [regStationId, setRegStationId] = useState('')
  const [regPriority, setRegPriority] = useState(0)
  const [regNotes, setRegNotes] = useState('')
  const [regBusy, setRegBusy] = useState(false)

  // Customer Management state
  const [custSearch, setCustSearch] = useState('')
  const [editingCustomer, setEditingCustomer] = useState<{ id?: string; full_name: string; phone: string; email: string; notes: string } | null>(null)
  const [inspectCustomer, setInspectCustomer] = useState<QueueCustomerRow | null>(null)

  // Team Management state
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<QueueTeamMemberRow['role']>('Service Staff')

  // Settings: Services & Stations forms + Password + Support + Logo Upload
  const [newSvcName, setNewSvcName] = useState('')
  const [newSvcPrefix, setNewSvcPrefix] = useState('A')
  const [newSvcMins, setNewSvcMins] = useState(15)
  const [newStnName, setNewStnName] = useState('')
  const [newStnSvcId, setNewStnSvcId] = useState('')
  const [newAcctPassword, setNewAcctPassword] = useState('')
  const [confirmAcctPassword, setConfirmAcctPassword] = useState('')
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [supportSubject, setSupportSubject] = useState('')
  const [supportBody, setSupportBody] = useState('')
  const [sendingSupport, setSendingSupport] = useState(false)

  function notify(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 4200)
  }

  // Load workspace from Supabase + IndexedDB cache
  async function refreshWorkspace(rangeOverride?: 'today' | '7d' | 'month' | '30d') {
    if (!user) {
      setLoading(false)
      return
    }
    try {
      const ws = await loadQueueWorkspace(user.id)
      if (!ws) {
        setLoading(false)
        return
      }
      setBusiness(ws.business)
      setUserRole(ws.userRole)
      setSubscription(ws.subscription)
      setServices(ws.services)
      setStations(ws.stations)
      setTickets(ws.tickets)
      setCustomers(ws.customers)
      setTeam(ws.team)
      setNotifications(ws.notifications)

      if (!regServiceId && ws.services[0]) setRegServiceId(ws.services[0].id)
      if (!selectedStationId && ws.stations[0]) setSelectedStationId(ws.stations[0].id)

      // Persist snapshot to IndexedDB for offline resilience
      await saveOfflineSnapshot({
        businessId: ws.business.id,
        updatedAt: new Date().toISOString(),
        services: ws.services,
        stations: ws.stations,
        tickets: ws.tickets,
      })

      const queuedOps = await listOutboxOps(ws.business.id)
      setPendingOps(queuedOps)

      // Fetch real-time KPI summary from backend RPC
      const sum = await queueApi.getSummary(ws.business.id, rangeOverride ?? summaryRange).catch(() => null)
      if (sum) setSummary(sum)
    } catch {
      // Offline fallback: restore cached IndexedDB snapshot if we already know business.id
      if (business?.id) {
        const snap = await loadOfflineSnapshot(business.id)
        if (snap) {
          setServices(snap.services)
          setStations(snap.stations)
          setTickets(snap.tickets)
        }
      }
    } finally {
      setLoading(false)
    }
  }

  // Flush offline outbox idempotently when online
  async function flushOfflineOutbox(targetBusinessId?: string) {
    const bizId = targetBusinessId || business?.id
    if (!bizId || !navigator.onLine) return
    const ops = await listOutboxOps(bizId)
    setPendingOps(ops)
    if (ops.length === 0) {
      setSyncState('online')
      return
    }

    setSyncState('syncing')
    try {
      const res = await queueApi.syncOutbox(bizId, ops)
      let hadFailures = false
      for (const r of res.results) {
        const op = ops.find((o) => o.opId === r.opId)
        if (!op) continue
        if (r.ok) {
          await removeOutboxOp(op.opId)
        } else {
          hadFailures = true
          await markOutboxOpFailed(op, r.error || 'Sync failed')
        }
      }
      const remaining = await listOutboxOps(bizId)
      setPendingOps(remaining)
      setSyncState(hadFailures || remaining.length > 0 ? 'failed' : 'online')
      if (!hadFailures) {
        notify(`Synchronized ${ops.length} offline queue update(s) with server.`)
        await refreshWorkspace()
      } else {
        notify('Some offline actions could not sync yet. Local data is preserved — click Retry Sync.')
      }
    } catch {
      setSyncState('failed')
    }
  }

  useEffect(() => {
    refreshWorkspace()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Online / Offline listeners + auto-sync on reconnect
  useEffect(() => {
    function handleOnline() {
      setIsOnline(true)
      setSyncState('online')
      flushOfflineOutbox()
    }
    function handleOffline() {
      setIsOnline(false)
      setSyncState('offline')
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.id])

  // Supabase Realtime subscription on queue_tickets for instant live updates!
  useEffect(() => {
    if (!supabase || !business?.id) return
    const channel = supabase
      .channel(`queue_tickets_${business.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'queue_tickets', filter: `business_id=eq.${business.id}` },
        () => {
          refreshWorkspace()
        },
      )
      .subscribe()

    return () => {
      supabase?.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.id])

  // Re-fetch summary when range changes
  useEffect(() => {
    if (!business?.id || !isOnline) return
    queueApi.getSummary(business.id, summaryRange).then(setSummary).catch(() => undefined)
  }, [summaryRange, business?.id, isOnline])

  // Computed real KPIs (works both from backend summary AND live local offline state!)
  const liveKpis = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' })
    const todayTickets = tickets.filter((t) => {
      const dStr = new Date(t.created_at).toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' })
      return dStr === todayStr
    })
    const localTotal = todayTickets.length
    const localWaiting = todayTickets.filter((t) => t.status === 'waiting' || t.status === 'called').length
    const localServing = todayTickets.filter((t) => t.status === 'being_served').length
    const localCompleted = todayTickets.filter((t) => t.status === 'completed').length

    if (summary && pendingOps.length === 0) {
      return summary.kpis
    }
    return {
      total_customers_today: Math.max(localTotal, summary?.kpis.total_customers_today ?? 0),
      currently_waiting: localWaiting,
      being_served: localServing,
      completed_today: localCompleted,
      skipped_in_range: tickets.filter((t) => t.status === 'skipped').length,
      cancelled_in_range: tickets.filter((t) => t.status === 'cancelled').length,
      no_show_in_range: tickets.filter((t) => t.status === 'no_show').length,
      served_in_range: localCompleted,
      total_in_range: localTotal,
      avg_wait_minutes: summary?.kpis.avg_wait_minutes ?? 0,
      avg_service_minutes: summary?.kpis.avg_service_minutes ?? 0,
      active_stations: stations.filter((s) => s.is_active && s.status === 'open').length,
      total_stations: stations.filter((s) => s.is_active).length,
    }
  }, [summary, tickets, stations, pendingOps.length])

  const unreadNotifCount = notifications.filter((n) => !n.is_read).length

  const filteredQueueTickets = useMemo(() => {
    const q = queueSearch.trim().toLowerCase()
    return tickets.filter((t) => {
      const matchTab =
        queueFilter === 'active'
          ? ['waiting', 'called', 'being_served'].includes(t.status)
          : queueFilter === 'skipped'
            ? ['skipped', 'no_show', 'cancelled'].includes(t.status)
            : t.status === queueFilter
      if (!matchTab) return false
      if (!q) return true
      return (
        t.ticket_number.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.service_name.toLowerCase().includes(q) ||
        (t.station_name || '').toLowerCase().includes(q)
      )
    })
  }, [tickets, queueFilter, queueSearch])

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q),
    )
  }, [customers, custSearch])

  const matchingRegCustomers = useMemo(() => {
    const q = regCustomerSearch.trim().toLowerCase()
    if (!q) return []
    return customers
      .filter((c) => c.full_name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
      .slice(0, 5)
  }, [customers, regCustomerSearch])

  // ============================================================================
  // QUEUE ACTIONS (Online Atomic RPC + Offline IndexedDB Transactional Outbox)
  // ============================================================================
  function openRegisterCustomerModal() {
    setRegCustomerSearch('')
    setRegCustomerId(null)
    setRegName('')
    setRegPhone('')
    setRegEmail('')
    setRegServiceId(services[0]?.id || '')
    setRegStationId('')
    setRegPriority(0)
    setRegNotes('')
    setLastIssuedTicket(null)
    setShowRegisterModal(true)
  }

  async function handleRegisterTicket(e: FormEvent) {
    e.preventDefault()
    if (!business) return
    const cleanName = regName.trim()
    if (cleanName.length < 2) {
      notify('Please enter the customer name.')
      return
    }
    setRegBusy(true)
    const opId = `op-${crypto.randomUUID()}`

    // OFFLINE PATH: Collision-proof local ticket + IndexedDB Outbox + Local Radar Board broadcast
    if (!isOnline) {
      const { deviceId, ticketNumber } = allocateOfflineTicketNumber()
      const svc = services.find((s) => s.id === regServiceId) ?? services[0]
      const stn = stations.find((s) => s.id === regStationId)
      const localId = `local-${opId}`
      const nowIso = new Date().toISOString()

      const offlineTicket: QueueTicketRecord = {
        id: localId,
        business_id: business.id,
        ticket_number: ticketNumber,
        public_token: `offline-${opId}`,
        customer_id: regCustomerId,
        customer_name: cleanName,
        customer_phone: regPhone.trim(),
        service_category_id: svc?.id ?? null,
        service_name: svc?.name ?? 'General Service',
        service_station_id: stn?.id ?? null,
        station_name: stn?.name ?? null,
        assigned_staff_id: user?.id ?? null,
        assigned_staff_name: business.ownerFullName || 'Staff',
        source: 'offline_sync',
        priority: regPriority,
        status: 'waiting',
        notes: regNotes.trim() || null,
        created_at: nowIso,
        called_at: null,
        served_at: null,
        completed_at: null,
        updated_at: nowIso,
        pendingSync: true,
      }

      const nextTickets = [offlineTicket, ...tickets]
      setTickets(nextTickets)
      await saveOfflineSnapshot({
        businessId: business.id,
        updatedAt: nowIso,
        services,
        stations,
        tickets: nextTickets,
      })
      const op: OutboxOperation = {
        opId,
        businessId: business.id,
        deviceId,
        localTimestamp: nowIso,
        opType: 'register_ticket',
        payload: {
          localTicketId: localId,
          customerName: cleanName,
          customerPhone: regPhone.trim(),
          customerEmail: regEmail.trim() || undefined,
          customerId: regCustomerId,
          serviceCategoryId: svc?.id ?? null,
          serviceStationId: stn?.id ?? null,
          priority: regPriority,
          notes: regNotes.trim() || undefined,
        },
        syncStatus: 'pending',
        retryCount: 0,
      }
      await enqueueOutboxOp(op)
      setPendingOps(await listOutboxOps(business.id))
      broadcastLocalBoardUpdate(business.publicSlug, nextTickets)
      setLastIssuedTicket(offlineTicket)
      setRegBusy(false)
      notify(`Saved offline as ${ticketNumber}. Will sync automatically when reconnected.`)
      return
    }

    // ONLINE PATH: Atomic server RPC
    try {
      const res = await queueApi.registerTicket(business.id, {
        customerName: cleanName,
        customerPhone: regPhone.trim(),
        customerEmail: regEmail.trim() || undefined,
        customerId: regCustomerId,
        serviceCategoryId: regServiceId || null,
        serviceStationId: regStationId || null,
        priority: regPriority,
        notes: regNotes.trim() || undefined,
        clientOpId: opId,
      })
      setLastIssuedTicket(res.ticket)
      notify(`Ticket ${res.ticket.ticket_number} issued for ${res.ticket.customer_name}!`)
      await refreshWorkspace()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to register customer.')
    } finally {
      setRegBusy(false)
    }
  }

  async function handleCallNextCustomer() {
    if (!business) return
    setCallingNext(true)
    try {
      if (!isOnline) {
        const nextWaiting = [...tickets]
          .filter((t) => t.status === 'waiting')
          .sort((a, b) => (b.priority - a.priority) || a.created_at.localeCompare(b.created_at))[0]
        if (!nextWaiting) {
          notify('No customers are currently waiting.')
          return
        }
        await handleTicketAction(nextWaiting, 'call')
        return
      }
      const res = await queueApi.callNext(business.id, selectedStationId || null)
      if (res.empty) {
        notify(res.message || 'No customers are currently waiting.')
      } else if (res.ticket) {
        notify(`Called ${res.ticket.ticket_number} (${res.ticket.customer_name}) to ${res.ticket.station_name || 'Service Desk'}.`)
        await refreshWorkspace()
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not call next customer.')
    } finally {
      setCallingNext(false)
    }
  }

  async function handleTicketAction(
    ticket: QueueTicketRecord,
    action: 'call' | 'recall' | 'recall_skipped' | 'start_serving' | 'complete' | 'skip' | 'no_show' | 'cancel' | 'transfer',
    targetStationId?: string,
  ) {
    if (!business) return

    if (!isOnline) {
      const statusMap: Record<typeof action, QueueTicketStatus> = {
        call: 'called',
        recall: 'called',
        recall_skipped: 'called',
        start_serving: 'being_served',
        complete: 'completed',
        skip: 'skipped',
        no_show: 'no_show',
        cancel: 'cancelled',
        transfer: ticket.status,
      }
      const nowIso = new Date().toISOString()
      const stn = stations.find((s) => s.id === (targetStationId || selectedStationId))
      const updatedTickets = tickets.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              status: statusMap[action],
              station_name: stn?.name ?? t.station_name,
              updated_at: nowIso,
              pendingSync: true,
            }
          : t,
      )
      setTickets(updatedTickets)
      await saveOfflineSnapshot({
        businessId: business.id,
        updatedAt: nowIso,
        services,
        stations,
        tickets: updatedTickets,
      })
      await enqueueOutboxOp({
        opId: `op-${crypto.randomUUID()}`,
        businessId: business.id,
        deviceId: 'LOCAL',
        localTimestamp: nowIso,
        opType: 'transition_ticket',
        payload: {
          ticketId: ticket.id,
          action,
          serviceStationId: targetStationId || selectedStationId || null,
        },
        syncStatus: 'pending',
        retryCount: 0,
      })
      setPendingOps(await listOutboxOps(business.id))
      broadcastLocalBoardUpdate(business.publicSlug, updatedTickets)
      notify(`Updated ${ticket.ticket_number} locally (offline). Will sync when online.`)
      return
    }

    try {
      const res = await queueApi.transitionTicket(ticket.id, action, targetStationId || selectedStationId || null)
      notify(`Ticket ${res.ticket.ticket_number} is now ${STATUS_LABELS[res.ticket.status]}.`)
      await refreshWorkspace()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action not permitted or invalid transition.')
    }
  }

  async function handleSaveCustomer(e: FormEvent) {
    e.preventDefault()
    if (!business || !editingCustomer) return
    try {
      await queueApi.upsertCustomer(business.id, business.ownerId, editingCustomer)
      notify(editingCustomer.id ? 'Customer details updated.' : 'Customer registered.')
      setEditingCustomer(null)
      await refreshWorkspace()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save customer.')
    }
  }

  async function handleInviteStaff(e: FormEvent) {
    e.preventDefault()
    if (!business || !inviteName.trim() || !inviteEmail.trim()) return
    try {
      await queueApi.inviteTeamMember(business.id, business.ownerId, {
        full_name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      })
      setInviteName('')
      setInviteEmail('')
      notify('Team member invited.')
      await refreshWorkspace()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to invite staff member.')
    }
  }

  async function handleAddService(e: FormEvent) {
    e.preventDefault()
    if (!business || !newSvcName.trim()) return
    try {
      await queueApi.saveServiceCategory(business.id, business.ownerId, {
        name: newSvcName,
        code_prefix: newSvcPrefix,
        avg_duration_minutes: newSvcMins,
      })
      setNewSvcName('')
      notify('Service added.')
      await refreshWorkspace()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add service.')
    }
  }

  async function handleAddStation(e: FormEvent) {
    e.preventDefault()
    if (!business || !newStnName.trim()) return
    try {
      await queueApi.saveServiceStation(business.id, business.ownerId, {
        name: newStnName,
        service_category_id: newStnSvcId || null,
        status: 'open',
      })
      setNewStnName('')
      notify('Service station added.')
      await refreshWorkspace()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add station.')
    }
  }

  async function handleSaveBusinessProfile(e?: FormEvent) {
    e?.preventDefault()
    if (!business) return
    try {
      await queueApi.updateBusinessQueueSettings(business.id, business)
      notify('Business & queue settings saved.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings.')
    }
  }

  async function handleLogoUpload(file: File) {
    if (!business) return
    setUploadingLogo(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const session = supabase ? (await supabase.auth.getSession()).data.session : null
      const headers: HeadersInit = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}
      const res = await fetch('/api/uploads/image', { method: 'POST', headers, body: fd })
      const data = await res.json() as { url?: string; error?: string }
      if (!res.ok || !data.url) throw new Error(data.error || 'Logo upload failed.')
      setBusiness((b) => (b ? { ...b, logoUrl: data.url } : b))
      await queueApi.updateBusinessQueueSettings(business.id, { logoUrl: data.url })
      notify('Business logo uploaded to Cloudflare R2.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not upload logo.')
    } finally {
      setUploadingLogo(false)
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault()
    if (newAcctPassword.length < 8 || newAcctPassword !== confirmAcctPassword) {
      notify('Passwords must match and be at least 8 characters.')
      return
    }
    if (!supabase) return
    setUpdatingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newAcctPassword })
      if (error) throw error
      setNewAcctPassword('')
      setConfirmAcctPassword('')
      notify('Password updated successfully.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update password.')
    } finally {
      setUpdatingPassword(false)
    }
  }

  async function handleSubmitSupport(e: FormEvent) {
    e.preventDefault()
    if (!business || !supportSubject.trim() || !supportBody.trim()) return
    setSendingSupport(true)
    try {
      await createCustomerSupportTicket({
        businessId: business.id,
        subject: supportSubject.trim(),
        category: 'General',
        priority: 'normal',
        body: supportBody.trim(),
      })
      setSupportSubject('')
      setSupportBody('')
      notify('Support request sent to STRIZH team.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send support ticket.')
    } finally {
      setSendingSupport(false)
    }
  }

  function handleExportReportsCsv() {
    const csv = buildCsv(
      ['Ticket #', 'Customer', 'Phone', 'Service', 'Station', 'Status', 'Created', 'Called', 'Served', 'Completed'],
      tickets.map((t) => [
        t.ticket_number,
        t.customer_name,
        t.customer_phone,
        t.service_name,
        t.station_name || '',
        STATUS_LABELS[t.status],
        t.created_at,
        t.called_at || '',
        t.served_at || '',
        t.completed_at || '',
      ]),
    )
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `strizh-queue-report-${summaryRange}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify('Queue report exported as CSV.')
  }

  function openRadarBoard() {
    if (!business) return
    const url = `/q/${encodeURIComponent(business.publicSlug)}/board?token=${encodeURIComponent(business.displayAccessToken)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  if (legalDoc) {
    return <LegalPage doc={legalDoc} onChangeDoc={setLegalDoc} onBack={() => setLegalDoc(null)} />
  }

  const isDark = business?.appearanceMode === 'dark'
  const userLetter = (business?.name?.[0] || user?.email?.[0] || 'S').toUpperCase()
  const hourlySeries = summary?.hourly ?? [
    { hour_num: 8, label: '8am', tickets: 0 },
    { hour_num: 10, label: '10am', tickets: 0 },
    { hour_num: 12, label: '12pm', tickets: 0 },
    { hour_num: 14, label: '2pm', tickets: 0 },
    { hour_num: 16, label: '4pm', tickets: 0 },
    { hour_num: 18, label: '6pm', tickets: 0 },
  ]
  const maxHourly = Math.max(4, ...hourlySeries.map((h) => h.tickets))
  const chartW = 460
  const chartH = 170
  const chartCoords = hourlySeries.map((pt, i) => ({
    x: 16 + (i / Math.max(1, hourlySeries.length - 1)) * (chartW - 32),
    y: chartH - 18 - (pt.tickets / maxHourly) * (chartH - 34),
    label: pt.label,
    val: pt.tickets,
  }))
  const lineD = chartCoords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaD = chartCoords.length > 0
    ? `${lineD} L ${chartCoords[chartCoords.length - 1].x.toFixed(1)} ${chartH - 14} L ${chartCoords[0].x.toFixed(1)} ${chartH - 14} Z`
    : ''

  const navItems: Array<{ key: QueueSection; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: 'Dashboard', icon: <NavDashboardIcon /> },
    { key: 'queue', label: 'Queue Management', icon: <InvoiceIcon /> },
    { key: 'customers', label: 'Customers', icon: <NavCustomersIcon /> },
    { key: 'team', label: 'Team Members', icon: <UserIcon /> },
    { key: 'reports', label: 'Reports', icon: <NavReportsIcon /> },
    { key: 'settings', label: 'Settings', icon: <NavSettingsIcon /> },
  ]

  const canManageQueue = ['Owner', 'Manager', 'Receptionist', 'Service Staff', 'Salesperson'].includes(userRole)
  const canCallServe = ['Owner', 'Manager', 'Service Staff', 'Salesperson'].includes(userRole)
  const canSetPriority = ['Owner', 'Manager'].includes(userRole)

  return (
    <div
      className={`dash-shell sq-shell ${isDark ? 'dash-shell--dark' : ''} ${sidebarCollapsed ? 'dash-shell--collapsed' : ''} ${sidebarOpen ? 'dash-shell--mobile-open' : ''}`}
    >
      <div className="dash-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />

      {/* LEFT SIDEBAR — EXACT STRIZH QUEUE NAVIGATION */}
      <aside className="dash-sidebar" aria-label="STRIZH Queue Navigation">
        <div className="dash-sidebar-brand">
          <StrizhLogoMark className="dash-brand-logo" />
          <div className="dash-brand-text">
            <span className="dash-brand-top">STRIZH</span>
            <span className="dash-brand-bottom">Queue</span>
          </div>
        </div>

        <nav className="dash-nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`dash-nav-item ${section === item.key ? 'dash-nav-item--active' : ''}`}
              onClick={() => {
                setSection(item.key)
                setSidebarOpen(false)
              }}
            >
              <span className="dash-nav-icon">{item.icon}</span>
              <span className="dash-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="dash-sidebar-footer">
          <button
            type="button"
            className="sq-plan-footer-card"
            onClick={() => {
              setSettingsTab('subscription')
              setSection('settings')
              setSidebarOpen(false)
            }}
          >
            <div className="sq-pfc-top">
              <CrownIcon />
              <strong>{subscription.planName}</strong>
            </div>
            <span>
              {subscription.isTemporary
                ? '48h Temporary Access'
                : subscription.expiresAt
                  ? `Active until ${formatDateShort(subscription.expiresAt)}`
                  : 'Click to manage plan'}
            </span>
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar-left">
            <button
              type="button"
              className="dash-icon-btn"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth <= 900) setSidebarOpen((o) => !o)
                else setSidebarCollapsed((c) => !c)
              }}
            >
              <MenuIcon />
            </button>
            <span className="dash-mobile-brand">STRIZH <b>Queue</b></span>
          </div>

          <div className="dash-topbar-right">
            {/* Explicit Connection & Sync Status Indicator */}
            <button
              type="button"
              className={`sq-sync-pill sq-sync-pill--${syncState}`}
              onClick={() => {
                if (pendingOps.length > 0 && isOnline) flushOfflineOutbox()
              }}
              title={pendingOps.length > 0 ? `${pendingOps.length} local change(s) pending sync` : 'Connected'}
            >
              <span className="sq-sync-dot" />
              {syncState === 'offline'
                ? `Offline${pendingOps.length ? ` (${pendingOps.length} queued)` : ''}`
                : syncState === 'syncing'
                  ? 'Synchronizing…'
                  : syncState === 'failed'
                    ? `Sync Failed (${pendingOps.length}) — Retry`
                    : 'Online'}
            </button>

            <span className="dash-status-pill">
              <span className="dash-status-dot" />
              <span>{business?.isActive === false ? 'Business Paused' : 'Business Active'}</span>
            </span>

            <button
              type="button"
              className="dash-icon-btn dash-bell-btn"
              aria-label="Notifications"
              onClick={() => setSection('notifications')}
            >
              <BellIcon />
              {unreadNotifCount > 0 && <span className="dash-bell-count">{unreadNotifCount}</span>}
            </button>

            <div className="dash-avatar-wrap">
              <button
                type="button"
                className="dash-avatar-btn"
                aria-label="User menu"
                onClick={() => setShowProfileMenu((o) => !o)}
              >
                {userLetter}
              </button>
              {showProfileMenu && (
                <div className="dash-profile-dropdown">
                  <div className="dash-profile-meta">
                    <strong>{business?.name || 'STRIZH Queue'}</strong>
                    <span>{user?.email} • {userRole}</span>
                  </div>
                  <button type="button" onClick={() => { setShowProfileMenu(false); setSection('settings') }}>Settings &amp; Plan</button>
                  <button type="button" onClick={() => { setShowProfileMenu(false); setLegalDoc('terms') }}>Terms &amp; Privacy</button>
                  <button type="button" className="danger-item" onClick={onSignOut}>Sign Out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="dash-content">
          {toast && <div className="dash-toast" role="status">{toast}</div>}

          {loading ? (
            <div className="dash-view">
              <div className="dash-card"><p className="empty-inline-note">Loading your STRIZH Queue workspace…</p></div>
            </div>
          ) : !business ? (
            <div className="dash-view">
              <div className="dash-card spacious-card">
                <h2>Sign in to manage your queue</h2>
                <p className="card-sub-copy">Sign in with your business account to register customers, call next tickets, and run your live Radar Board.</p>
                <button type="button" className="dash-blue-btn" style={{ alignSelf: 'flex-start' }} onClick={onSignOut}>Go to Sign In</button>
              </div>
            </div>
          ) : (
            <>
              {/* ==================== 1. DASHBOARD (EXACT REFERENCE MATCH) ==================== */}
              {section === 'dashboard' && (
                <div className="dash-view sq-dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Dashboard</h1>
                      <p>Here&apos;s what&apos;s happening with your business today.</p>
                    </div>
                    <div className="report-head-actions">
                      {canCallServe && (
                        <button type="button" className="dash-outline-btn" onClick={handleCallNextCustomer} disabled={callingNext}>
                          {callingNext ? 'Calling…' : 'Call Next Customer'}
                        </button>
                      )}
                      {canManageQueue && (
                        <button type="button" className="dash-blue-btn" onClick={openRegisterCustomerModal}>
                          + Register Customer
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4 Real Summary KPI Cards */}
                  <div className="kpi-grid kpi-grid--4">
                    <article className="kpi-card sq-kpi" onClick={() => setSection('queue')}>
                      <div className="sq-kpi-top">
                        <span className="kpi-icon kpi-icon--blue"><NavCustomersIcon /></span>
                        <span className="kpi-label">Total Customers Today</span>
                      </div>
                      <strong className="kpi-value">{liveKpis.total_customers_today}</strong>
                      <span className="kpi-trend kpi-trend--up">Live today</span>
                    </article>

                    <article className="kpi-card sq-kpi" onClick={() => { setQueueFilter('waiting'); setSection('queue') }}>
                      <div className="sq-kpi-top">
                        <span className="kpi-icon kpi-icon--amber"><ClockKpiIcon /></span>
                        <span className="kpi-label">Currently Waiting</span>
                      </div>
                      <strong className="kpi-value">{liveKpis.currently_waiting}</strong>
                      <span className="kpi-trend">{liveKpis.currently_waiting > 0 ? 'In waiting line' : 'Line is clear'}</span>
                    </article>

                    <article className="kpi-card sq-kpi" onClick={() => { setQueueFilter('being_served'); setSection('queue') }}>
                      <div className="sq-kpi-top">
                        <span className="kpi-icon kpi-icon--green"><UserIcon /></span>
                        <span className="kpi-label">Being Served</span>
                      </div>
                      <strong className="kpi-value">{liveKpis.being_served}</strong>
                      <span className="kpi-trend kpi-trend--up">At active stations</span>
                    </article>

                    <article className="kpi-card sq-kpi" onClick={() => { setQueueFilter('completed'); setSection('queue') }}>
                      <div className="sq-kpi-top">
                        <span className="kpi-icon kpi-icon--purple"><CheckCircleSolidIcon /></span>
                        <span className="kpi-label">Completed Today</span>
                      </div>
                      <strong className="kpi-value">{liveKpis.completed_today}</strong>
                      <span className="kpi-trend kpi-trend--up">Served today</span>
                    </article>
                  </div>

                  {/* 2 Main Panels: Queue Overview + Recent Queue Activity */}
                  <div className="overview-lower-grid">
                    <section className="dash-card sq-overview-card">
                      <div className="dash-card-head">
                        <h2>Queue Overview</h2>
                        <select
                          className="dash-select-sm"
                          value={summaryRange}
                          onChange={(e) => setSummaryRange(e.target.value as 'today' | '7d' | 'month')}
                          aria-label="Queue overview period"
                        >
                          <option value="today">Today</option>
                          <option value="7d">Last 7 Days</option>
                          <option value="month">This Month</option>
                        </select>
                      </div>

                      <div className="sq-chart-box">
                        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="sq-area-svg" aria-label="Hourly queue activity chart">
                          <defs>
                            <linearGradient id="sqAreaGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#1468eb" stopOpacity="0.28" />
                              <stop offset="100%" stopColor="#1468eb" stopOpacity="0.02" />
                            </linearGradient>
                          </defs>
                          {[0.2, 0.5, 0.8].map((r) => (
                            <line key={r} x1="12" y1={(chartH - 18) * r} x2={chartW - 12} y2={(chartH - 18) * r} stroke="#edf2fa" strokeWidth="1" />
                          ))}
                          {areaD && <path d={areaD} fill="url(#sqAreaGrad)" />}
                          {lineD && <path d={lineD} fill="none" stroke="#1468eb" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                          {chartCoords.map((pt) => (
                            <g key={pt.label}>
                              <circle cx={pt.x} cy={pt.y} r="3.6" fill="#1468eb" stroke="#ffffff" strokeWidth="1.6">
                                <title>{`${pt.label}: ${pt.val} ticket(s)`}</title>
                              </circle>
                            </g>
                          ))}
                        </svg>
                        <div className="line-chart-xaxis">
                          {hourlySeries.filter((_, i) => i % 2 === 0).map((h) => (
                            <span key={h.hour_num}>{h.label}</span>
                          ))}
                        </div>
                      </div>

                      <div className="sq-overview-stats">
                        <div className="sq-os-item">
                          <span className="kpi-icon kpi-icon--blue" style={{ width: 32, height: 32 }}><ClockKpiIcon /></span>
                          <div>
                            <span>Avg. Waiting Time</span>
                            <strong>{liveKpis.avg_wait_minutes} min</strong>
                          </div>
                        </div>
                        <div className="sq-os-item">
                          <span className="kpi-icon kpi-icon--green" style={{ width: 32, height: 32 }}><ClockKpiIcon /></span>
                          <div>
                            <span>Avg. Service Time</span>
                            <strong>{liveKpis.avg_service_minutes} min</strong>
                          </div>
                        </div>
                        <div className="sq-os-item">
                          <span className="kpi-icon kpi-icon--purple" style={{ width: 32, height: 32 }}><UserIcon /></span>
                          <div>
                            <span>Active Stations</span>
                            <strong>{liveKpis.active_stations} / {Math.max(1, liveKpis.total_stations)}</strong>
                          </div>
                        </div>
                      </div>
                    </section>

                    <section className="dash-card dash-table-card">
                      <div className="dash-card-head">
                        <h2>Recent Queue Activity</h2>
                        <button type="button" className="dash-link-btn" onClick={() => setSection('queue')}>
                          View All →
                        </button>
                      </div>
                      <div className="dash-table-scroll">
                        <table className="dash-table">
                          <thead>
                            <tr>
                              <th>Ticket #</th>
                              <th>Customer</th>
                              <th>Service</th>
                              <th>Status</th>
                              <th>Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tickets.slice(0, 6).map((t) => (
                              <tr key={t.id} onClick={() => setSection('queue')}>
                                <td className="td-strong">{t.ticket_number}</td>
                                <td>{t.customer_name}</td>
                                <td>{t.service_name}</td>
                                <td><span className={statusBadgeClass(t.status)}>{STATUS_LABELS[t.status]}</span></td>
                                <td className="td-muted">{formatTimeShort(t.updated_at || t.created_at)}</td>
                              </tr>
                            ))}
                            {tickets.length === 0 && (
                              <tr>
                                <td colSpan={5} className="td-empty">
                                  No customers in the queue yet. Click <strong>+ Register Customer</strong> to issue your first ticket!
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  </div>

                  {/* 4 Colored Quick Action Buttons Matching Reference Image */}
                  <div className="sq-quick-actions-grid">
                    <button type="button" className="sq-qa-btn sq-qa-btn--blue" onClick={() => setShowQrModal(true)}>
                      <span className="sq-qa-icon">⊞</span>
                      <div>
                        <strong>Show QR Code</strong>
                        <span>Let customers register</span>
                      </div>
                    </button>

                    <button type="button" className="sq-qa-btn sq-qa-btn--green" onClick={openRadarBoard}>
                      <span className="sq-qa-icon">▣</span>
                      <div>
                        <strong>Open Radar Board</strong>
                        <span>Display queue on screen</span>
                      </div>
                    </button>

                    <button type="button" className="sq-qa-btn sq-qa-btn--navy" onClick={() => setSection('team')}>
                      <span className="sq-qa-icon">👥</span>
                      <div>
                        <strong>Manage Team</strong>
                        <span>Add or manage staff</span>
                      </div>
                    </button>

                    <button type="button" className="sq-qa-btn sq-qa-btn--amber" onClick={() => setSection('reports')}>
                      <span className="sq-qa-icon">📊</span>
                      <div>
                        <strong>View Reports</strong>
                        <span>See detailed reports</span>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== 2. QUEUE MANAGEMENT ENGINE ==================== */}
              {section === 'queue' && (
                <div className="dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Queue Management</h1>
                      <p>Register walk-in customers, call the next ticket, and track every service station live.</p>
                    </div>
                    <div className="report-head-actions">
                      {stations.length > 0 && (
                        <select
                          className="dash-select"
                          value={selectedStationId}
                          onChange={(e) => setSelectedStationId(e.target.value)}
                          aria-label="Active Service Station"
                        >
                          {stations.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name} ({st.status})
                            </option>
                          ))}
                        </select>
                      )}
                      {canCallServe && (
                        <button type="button" className="sq-call-next-btn" onClick={handleCallNextCustomer} disabled={callingNext}>
                          {callingNext ? 'Calling…' : 'Call Next Customer'}
                        </button>
                      )}
                      {canManageQueue && (
                        <button type="button" className="dash-blue-btn" onClick={openRegisterCustomerModal}>
                          + Register Customer
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="dash-card dash-table-card">
                    <div className="dash-filter-bar">
                      <label className="dash-search-wrap">
                        <SearchIcon />
                        <input
                          type="text"
                          placeholder="Search ticket #, customer, service, station..."
                          value={queueSearch}
                          onChange={(e) => setQueueSearch(e.target.value)}
                        />
                      </label>
                      <div className="mobile-chip-row">
                        {(
                          [
                            ['active', 'Active Queue'],
                            ['waiting', 'Waiting'],
                            ['called', 'Called'],
                            ['being_served', 'Being Served'],
                            ['completed', 'Completed'],
                            ['skipped', 'Skipped / Closed'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            className={`mobile-chip ${queueFilter === key ? 'mobile-chip--blue' : ''}`}
                            onClick={() => setQueueFilter(key)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="dash-table-scroll">
                      <table className="dash-table">
                        <thead>
                          <tr>
                            <th>Ticket #</th>
                            <th>Customer</th>
                            <th>Service &amp; Station</th>
                            <th>Status</th>
                            <th>Time</th>
                            <th className="th-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredQueueTickets.map((t) => (
                            <tr key={t.id}>
                              <td className="td-strong">
                                {t.ticket_number}
                                {t.priority > 0 && <span className="status-badge status-badge--cancelled" style={{ marginLeft: 6 }}>Priority</span>}
                                {t.pendingSync && <div className="td-sub-sku" style={{ color: '#c97a08' }}>Offline — pending sync</div>}
                              </td>
                              <td>
                                <strong>{t.customer_name}</strong>
                                <div className="td-sub-sku">{t.customer_phone || 'Walk-in'} • {t.source === 'public_qr' ? 'QR Check-in' : 'Desk'}</div>
                              </td>
                              <td>
                                {t.service_name}
                                <div className="td-sub-sku">{t.station_name || 'Unassigned station'}</div>
                              </td>
                              <td><span className={statusBadgeClass(t.status)}>{STATUS_LABELS[t.status]}</span></td>
                              <td className="td-muted">{formatTimeShort(t.created_at)}</td>
                              <td className="td-right">
                                <div className="table-icon-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                  {canCallServe && t.status === 'waiting' && (
                                    <>
                                      <button type="button" className="dash-blue-btn btn-sm" onClick={() => handleTicketAction(t, 'call')}>Call</button>
                                      <button type="button" className="dash-outline-btn btn-sm" onClick={() => handleTicketAction(t, 'start_serving')}>Start Serving</button>
                                      <button type="button" className="dash-outline-btn btn-sm" onClick={() => handleTicketAction(t, 'skip')}>Skip</button>
                                    </>
                                  )}
                                  {canCallServe && t.status === 'called' && (
                                    <>
                                      <button type="button" className="dash-blue-btn btn-sm" onClick={() => handleTicketAction(t, 'start_serving')}>Start Serving</button>
                                      <button type="button" className="dash-outline-btn btn-sm" onClick={() => handleTicketAction(t, 'recall')}>Recall</button>
                                      <button type="button" className="dash-outline-btn btn-sm" onClick={() => handleTicketAction(t, 'complete')}>Complete</button>
                                      <button type="button" className="dash-outline-btn btn-sm" onClick={() => handleTicketAction(t, 'no_show')}>No Show</button>
                                    </>
                                  )}
                                  {canCallServe && t.status === 'being_served' && (
                                    <button type="button" className="sq-call-next-btn btn-sm" onClick={() => handleTicketAction(t, 'complete')}>
                                      Complete Service
                                    </button>
                                  )}
                                  {canCallServe && (t.status === 'skipped' || t.status === 'no_show') && (
                                    <button type="button" className="dash-blue-btn btn-sm" onClick={() => handleTicketAction(t, 'recall_skipped')}>
                                      Recall Skipped
                                    </button>
                                  )}
                                  {canManageQueue && !['completed', 'cancelled'].includes(t.status) && (
                                    <button type="button" className="dash-outline-btn btn-sm" style={{ color: '#dc2626' }} onClick={() => handleTicketAction(t, 'cancel')}>
                                      Cancel
                                    </button>
                                  )}
                                  {!t.pendingSync && t.public_token && (
                                    <a className="dash-outline-btn btn-sm" href={`/q/ticket/${t.public_token}`} target="_blank" rel="noopener noreferrer">
                                      Track ↗
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                          {filteredQueueTickets.length === 0 && (
                            <tr>
                              <td colSpan={6} className="td-empty">
                                No tickets in this view. Register a walk-in customer or share your QR code.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== 3. CUSTOMERS ==================== */}
              {section === 'customers' && (
                <div className="dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Customers</h1>
                      <p>Customer directory, visit counts, and full queue ticket history</p>
                    </div>
                    <button
                      type="button"
                      className="dash-blue-btn"
                      onClick={() => setEditingCustomer({ full_name: '', phone: '', email: '', notes: '' })}
                    >
                      + Register Customer
                    </button>
                  </div>

                  <div className="dash-card dash-table-card">
                    <div className="dash-filter-bar">
                      <label className="dash-search-wrap">
                        <SearchIcon />
                        <input
                          type="text"
                          placeholder="Search customers by name, phone, or email..."
                          value={custSearch}
                          onChange={(e) => setCustSearch(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="dash-table-scroll">
                      <table className="dash-table">
                        <thead>
                          <tr>
                            <th>Full Name</th>
                            <th>Phone Number</th>
                            <th>Visits</th>
                            <th>Last Visit</th>
                            <th>Registered</th>
                            <th className="th-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCustomers.map((c) => (
                            <tr key={c.id}>
                              <td className="td-strong">{c.full_name}<div className="td-sub-sku">{c.email || 'No email'}</div></td>
                              <td>{c.phone}</td>
                              <td className="td-strong">{c.visit_count}</td>
                              <td className="td-muted">{formatDateShort(c.last_visit)}</td>
                              <td className="td-muted">{formatDateShort(c.created_at)}</td>
                              <td className="td-right">
                                <div className="table-icon-actions" style={{ justifyContent: 'flex-end' }}>
                                  <button type="button" className="dash-outline-btn btn-sm" onClick={() => setInspectCustomer(c)}>History</button>
                                  <button
                                    type="button"
                                    className="icon-act-btn icon-act-btn--edit"
                                    title="Edit customer"
                                    onClick={() =>
                                      setEditingCustomer({
                                        id: c.id,
                                        full_name: c.full_name,
                                        phone: c.phone,
                                        email: c.email || '',
                                        notes: c.notes || '',
                                      })
                                    }
                                  >
                                    <EditIcon />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {filteredCustomers.length === 0 && (
                            <tr><td colSpan={6} className="td-empty">No customers found yet.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== 4. TEAM MEMBERS ==================== */}
              {section === 'team' && (
                <div className="dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Team Members</h1>
                      <p>Invite staff and assign clear queue roles ({team.length} / {subscription.maxTeamMembers} seats on {subscription.planName})</p>
                    </div>
                  </div>

                  <section className="dash-card spacious-card">
                    <h2 className="section-title-icon"><UserIcon /><span>Invite Staff Member</span></h2>
                    <form className="team-invite-bar" onSubmit={handleInviteStaff}>
                      <input type="text" required placeholder="Staff full name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
                      <input type="email" required placeholder="staff@business.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                      <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as QueueTeamMemberRow['role'])}>
                        <option value="Manager">Manager</option>
                        <option value="Receptionist">Receptionist</option>
                        <option value="Service Staff">Service Staff</option>
                        <option value="Display Operator">Display Operator</option>
                      </select>
                      <button type="submit" className="dash-blue-btn">+ Invite</button>
                    </form>

                    <div className="sq-role-guide">
                      <span><strong>Owner:</strong> Full access &amp; billing</span>
                      <span><strong>Manager:</strong> Queues, stations, services &amp; reports</span>
                      <span><strong>Receptionist:</strong> Register customers &amp; issue tickets</span>
                      <span><strong>Service Staff:</strong> Call, serve &amp; complete tickets</span>
                      <span><strong>Display Operator:</strong> Manage Radar Board only</span>
                    </div>

                    <div className="dash-table-scroll">
                      <table className="dash-table">
                        <thead>
                          <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th className="th-right">Action</th></tr>
                        </thead>
                        <tbody>
                          {team.map((m) => (
                            <tr key={m.id}>
                              <td className="td-strong">{m.full_name}</td>
                              <td className="td-muted">{m.email}</td>
                              <td>
                                {m.role === 'Owner' ? (
                                  <span className="status-badge status-badge--delivered">Owner</span>
                                ) : (
                                  <select
                                    className="dash-select-sm"
                                    value={m.role}
                                    onChange={async (e) => {
                                      try {
                                        await queueApi.updateTeamMemberRole(m.id, e.target.value as QueueTeamMemberRow['role'])
                                        notify(`Updated ${m.full_name}'s role.`)
                                        await refreshWorkspace()
                                      } catch (err) {
                                        notify(err instanceof Error ? err.message : 'Unable to update role.')
                                      }
                                    }}
                                  >
                                    <option value="Manager">Manager</option>
                                    <option value="Receptionist">Receptionist</option>
                                    <option value="Service Staff">Service Staff</option>
                                    <option value="Display Operator">Display Operator</option>
                                  </select>
                                )}
                              </td>
                              <td><span className="status-badge status-badge--processing">{m.status}</span></td>
                              <td className="td-right">
                                {m.role !== 'Owner' && (
                                  <button
                                    type="button"
                                    className="icon-act-btn icon-act-btn--delete"
                                    title="Remove member"
                                    onClick={async () => {
                                      await queueApi.removeTeamMember(m.id)
                                      notify(`Removed ${m.full_name}.`)
                                      await refreshWorkspace()
                                    }}
                                  >
                                    <TrashIcon />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* ==================== 5. QUEUE REPORTS ==================== */}
              {section === 'reports' && (
                <div className="dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Queue Reports</h1>
                      <p>Customer service throughput, waiting times, peak hours, and staff performance</p>
                    </div>
                    <div className="report-head-actions">
                      <select
                        className="dash-select"
                        value={summaryRange}
                        onChange={(e) => setSummaryRange(e.target.value as 'today' | '7d' | 'month' | '30d')}
                      >
                        <option value="today">Today</option>
                        <option value="7d">This Week (7 Days)</option>
                        <option value="month">This Month</option>
                        <option value="30d">Last 30 Days</option>
                      </select>
                      <button type="button" className="dash-blue-btn" onClick={handleExportReportsCsv}>
                        Export CSV
                      </button>
                    </div>
                  </div>

                  <div className="kpi-grid kpi-grid--4">
                    <article className="kpi-card">
                      <span className="kpi-label">Customers Served</span>
                      <strong className="kpi-value">{liveKpis.served_in_range}</strong>
                      <span className="kpi-trend kpi-trend--up">Out of {liveKpis.total_in_range} tickets</span>
                    </article>
                    <article className="kpi-card">
                      <span className="kpi-label">Avg. Waiting Time</span>
                      <strong className="kpi-value">{liveKpis.avg_wait_minutes} min</strong>
                      <span className="kpi-trend">Registration → Call</span>
                    </article>
                    <article className="kpi-card">
                      <span className="kpi-label">Avg. Service Time</span>
                      <strong className="kpi-value">{liveKpis.avg_service_minutes} min</strong>
                      <span className="kpi-trend">Start → Complete</span>
                    </article>
                    <article className="kpi-card">
                      <span className="kpi-label">Skipped / No Show / Cancelled</span>
                      <strong className="kpi-value">{liveKpis.skipped_in_range + liveKpis.no_show_in_range + liveKpis.cancelled_in_range}</strong>
                      <span className="kpi-trend">{liveKpis.skipped_in_range} skipped • {liveKpis.no_show_in_range} no-show</span>
                    </article>
                  </div>

                  <div className="reports-lower-grid">
                    <section className="dash-card">
                      <div className="dash-card-head"><h2>Service Popularity</h2></div>
                      <div className="order-summary-lines">
                        {(summary?.by_service ?? []).map((s) => (
                          <div className="summary-line" key={s.service_name}>
                            <span>{s.service_name} ({s.completed} completed)</span>
                            <strong>{s.total} tickets</strong>
                          </div>
                        ))}
                        {(summary?.by_service ?? []).length === 0 && (
                          <p className="empty-inline-note">No completed tickets in this date range yet.</p>
                        )}
                      </div>
                    </section>

                    <section className="dash-card">
                      <div className="dash-card-head"><h2>Staff Activity</h2></div>
                      <div className="order-summary-lines">
                        {(summary?.by_staff ?? []).map((s) => (
                          <div className="summary-line" key={s.staff_name}>
                            <span>{s.staff_name} ({s.handled} handled)</span>
                            <strong>{s.completed} completed</strong>
                          </div>
                        ))}
                        {(summary?.by_staff ?? []).length === 0 && (
                          <p className="empty-inline-note">Staff activity will appear as tickets are called and served.</p>
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {/* ==================== 6. SETTINGS (EXACT 6 TABS) ==================== */}
              {section === 'settings' && (
                <div className="dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Settings</h1>
                      <p>Configure your business profile, queue services, stations, Radar Board, and subscription</p>
                    </div>
                  </div>

                  <div className="settings-tabs" role="tablist">
                    {(
                      [
                        ['profile', 'Profile'],
                        ['account', 'Account & Security'],
                        ['notifications', 'Notifications'],
                        ['subscription', 'Subscription'],
                        ['appearance', 'Appearance'],
                        ['queue-settings', 'Queue Settings'],
                      ] as [QueueSettingsTab, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={settingsTab === key}
                        className={`settings-tab-btn ${settingsTab === key ? 'settings-tab-btn--active' : ''}`}
                        onClick={() => setSettingsTab(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {settingsTab === 'profile' && (
                    <form className="dash-card spacious-card" onSubmit={handleSaveBusinessProfile}>
                      <div className="profile-hero-header">
                        {business.logoUrl ? (
                          <img src={business.logoUrl} alt={business.name} className="sq-profile-logo-img" />
                        ) : (
                          <span className="profile-hero-avatar">{userLetter}</span>
                        )}
                        <div>
                          <h2>{business.name}</h2>
                          <p>{business.category} • {business.city}, {business.country}</p>
                          <label className="dash-outline-btn btn-sm" style={{ marginTop: 8, cursor: 'pointer', display: 'inline-flex' }}>
                            {uploadingLogo ? 'Uploading…' : 'Upload Business Logo (R2)'}
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0]
                                if (f) handleLogoUpload(f)
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="profile-fields-grid">
                        <div className="dash-field">
                          <label htmlFor="sq-bname">Business Name</label>
                          <input id="sq-bname" type="text" required value={business.name} onChange={(e) => setBusiness({ ...business, name: e.target.value })} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sq-cat">Business Type</label>
                          <select id="sq-cat" value={business.category} onChange={(e) => setBusiness({ ...business, category: e.target.value })}>
                            <option>Salon &amp; Barbershop</option>
                            <option>Clinic &amp; Hospital</option>
                            <option>Restaurant &amp; Cafe</option>
                            <option>Repair Shop</option>
                            <option>Bank &amp; Financial Services</option>
                            <option>Government Service Office</option>
                            <option>Service Centre / Other</option>
                          </select>
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sq-owner">Owner Full Name</label>
                          <input id="sq-owner" type="text" value={business.ownerFullName} onChange={(e) => setBusiness({ ...business, ownerFullName: e.target.value })} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sq-phone">Phone Number</label>
                          <input id="sq-phone" type="tel" value={business.phone} onChange={(e) => setBusiness({ ...business, phone: e.target.value })} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sq-email">Business Email</label>
                          <input id="sq-email" type="email" value={business.email} onChange={(e) => setBusiness({ ...business, email: e.target.value })} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sq-city">City / Address</label>
                          <input id="sq-city" type="text" value={business.city} onChange={(e) => setBusiness({ ...business, city: e.target.value })} />
                        </div>
                      </div>

                      <div className="form-footer-actions form-footer-actions--bordered">
                        <button type="submit" className="dash-navy-btn">Save Profile</button>
                      </div>
                    </form>
                  )}

                  {settingsTab === 'account' && (
                    <div className="spacious-settings-stack">
                      <section className="dash-card spacious-card">
                        <h2>Account &amp; Security</h2>
                        <div className="settings-integration-row">
                          <div><strong>Signed-In Account</strong><span>{user?.email} • Role: {userRole}</span></div>
                          <button type="button" className="dash-outline-btn btn-sm" onClick={onSignOut}>Sign Out</button>
                        </div>
                        <form className="profile-fields-grid" onSubmit={handlePasswordChange}>
                          <div className="dash-field">
                            <label htmlFor="sq-pw1">New Password</label>
                            <input id="sq-pw1" type="password" minLength={8} required value={newAcctPassword} onChange={(e) => setNewAcctPassword(e.target.value)} />
                          </div>
                          <div className="dash-field">
                            <label htmlFor="sq-pw2">Confirm New Password</label>
                            <input id="sq-pw2" type="password" minLength={8} required value={confirmAcctPassword} onChange={(e) => setConfirmAcctPassword(e.target.value)} />
                          </div>
                          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                            <button type="submit" className="dash-navy-btn" disabled={updatingPassword}>{updatingPassword ? 'Updating…' : 'Update Password'}</button>
                          </div>
                        </form>
                      </section>

                      <form className="dash-card spacious-card" onSubmit={handleSubmitSupport}>
                        <h2>Need Help? Contact STRIZH Support</h2>
                        <div className="dash-field">
                          <label htmlFor="sq-ssub">Subject</label>
                          <input id="sq-ssub" type="text" required placeholder="How can we help?" value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sq-sbody">Message</label>
                          <textarea id="sq-sbody" rows={3} required style={{ padding: 12, borderRadius: 9, border: '1.25px solid #d5deec' }} value={supportBody} onChange={(e) => setSupportBody(e.target.value)} />
                        </div>
                        <div className="form-footer-actions">
                          <button type="button" className="dash-outline-btn" onClick={() => setLegalDoc('terms')}>Terms &amp; Privacy</button>
                          <button type="submit" className="dash-blue-btn" disabled={sendingSupport}>{sendingSupport ? 'Sending…' : 'Send Support Request'}</button>
                        </div>
                      </form>
                    </div>
                  )}

                  {settingsTab === 'notifications' && (
                    <section className="dash-card spacious-card">
                      <h2>Notification Preferences</h2>
                      <div className="settings-integration-row">
                        <div><strong>Queue Activity Alerts</strong><span>In-app notifications when customers check in or tickets are called</span></div>
                        <label className="toggle-pill"><input type="checkbox" checked={business.notifyQueueAlerts} onChange={(e) => setBusiness({ ...business, notifyQueueAlerts: e.target.checked })} /><span>{business.notifyQueueAlerts ? 'On' : 'Off'}</span></label>
                      </div>
                      <div className="settings-integration-row">
                        <div><strong>Email Notifications</strong><span>Receive verification and subscription alerts by email</span></div>
                        <label className="toggle-pill"><input type="checkbox" checked={business.notifyEmail} onChange={(e) => setBusiness({ ...business, notifyEmail: e.target.checked })} /><span>{business.notifyEmail ? 'On' : 'Off'}</span></label>
                      </div>
                      <div className="settings-integration-row">
                        <div><strong>SMS Alerts</strong><span>SMS updates via Yoola SMS when enabled</span></div>
                        <label className="toggle-pill"><input type="checkbox" checked={business.notifySms} onChange={(e) => setBusiness({ ...business, notifySms: e.target.checked })} /><span>{business.notifySms ? 'On' : 'Off'}</span></label>
                      </div>
                      <div className="form-footer-actions form-footer-actions--bordered">
                        <button type="button" className="dash-navy-btn" onClick={() => handleSaveBusinessProfile()}>Save Notification Settings</button>
                      </div>
                    </section>
                  )}

                  {/* PROTECTED SUBSCRIPTION & 48H TEMPORARY ACCESS MODULE */}
                  {settingsTab === 'subscription' && (
                    <CustomerBillingPanel
                      businessId={business.id}
                      isLiveDb={Boolean(user)}
                      monthlyOrdersUsed={tickets.length}
                      activeProductsCount={services.length}
                      customersCount={customers.length}
                      teamCount={team.length}
                      onEntitlementsChanged={(planCode, planName) => {
                        setSubscription((prev) => ({ ...prev, planCode, planName }))
                      }}
                      onNotify={notify}
                    />
                  )}

                  {settingsTab === 'appearance' && (
                    <section className="dash-card spacious-card">
                      <h2>Dashboard Appearance</h2>
                      <div className="settings-integration-row">
                        <div><strong>Theme Mode</strong><span>Switch between clean Light mode and Dark mode</span></div>
                        <div className="mobile-chip-row">
                          <button
                            type="button"
                            className={`mobile-chip ${business.appearanceMode === 'light' ? 'mobile-chip--blue' : ''}`}
                            onClick={async () => {
                              setBusiness({ ...business, appearanceMode: 'light' })
                              await queueApi.updateBusinessQueueSettings(business.id, { appearanceMode: 'light' })
                              notify('Switched to Light mode.')
                            }}
                          >
                            ☀ Light
                          </button>
                          <button
                            type="button"
                            className={`mobile-chip ${business.appearanceMode === 'dark' ? 'mobile-chip--blue' : ''}`}
                            onClick={async () => {
                              setBusiness({ ...business, appearanceMode: 'dark' })
                              await queueApi.updateBusinessQueueSettings(business.id, { appearanceMode: 'dark' })
                              notify('Switched to Dark mode.')
                            }}
                          >
                            ☾ Dark
                          </button>
                        </div>
                      </div>
                    </section>
                  )}

                  {settingsTab === 'queue-settings' && (
                    <div className="spacious-settings-stack">
                      {/* Services Configuration */}
                      <section className="dash-card spacious-card">
                        <h2>Services Offered</h2>
                        <form className="team-invite-bar" onSubmit={handleAddService}>
                          <input type="text" required placeholder="Service name (e.g. Haircut, Consultation)" value={newSvcName} onChange={(e) => setNewSvcName(e.target.value)} />
                          <input type="text" maxLength={2} placeholder="Prefix (A)" value={newSvcPrefix} onChange={(e) => setNewSvcPrefix(e.target.value.toUpperCase())} />
                          <input type="number" min={1} max={240} value={newSvcMins} onChange={(e) => setNewSvcMins(Number(e.target.value) || 15)} title="Average minutes" />
                          <button type="submit" className="dash-blue-btn">+ Add Service</button>
                        </form>
                        <div className="order-summary-lines">
                          {services.map((s) => (
                            <div className="settings-integration-row" key={s.id}>
                              <div><strong>{s.name} (Prefix: {s.code_prefix})</strong><span>Est. {s.avg_duration_minutes} minutes</span></div>
                              {services.length > 1 && (
                                <button
                                  type="button"
                                  className="icon-act-btn icon-act-btn--delete"
                                  onClick={async () => {
                                    await queueApi.deleteServiceCategory(s.id)
                                    notify(`Removed ${s.name}.`)
                                    await refreshWorkspace()
                                  }}
                                >
                                  <TrashIcon />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* Service Stations Configuration */}
                      <section className="dash-card spacious-card">
                        <h2>Service Stations / Counters</h2>
                        <form className="team-invite-bar" onSubmit={handleAddStation}>
                          <input type="text" required placeholder="Station name (e.g. Station 02, Chair 3)" value={newStnName} onChange={(e) => setNewStnName(e.target.value)} />
                          <select value={newStnSvcId} onChange={(e) => setNewStnSvcId(e.target.value)}>
                            <option value="">All Services</option>
                            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                          </select>
                          <span />
                          <button type="submit" className="dash-blue-btn">+ Add Station</button>
                        </form>
                        <div className="order-summary-lines">
                          {stations.map((st) => (
                            <div className="settings-integration-row" key={st.id}>
                              <div><strong>{st.name}</strong><span>Status: {st.status}</span></div>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <select
                                  className="dash-select-sm"
                                  value={st.status}
                                  onChange={async (e) => {
                                    await queueApi.saveServiceStation(business.id, business.ownerId, {
                                      id: st.id,
                                      name: st.name,
                                      service_category_id: st.service_category_id,
                                      assigned_staff_id: st.assigned_staff_id,
                                      status: e.target.value as 'open' | 'paused' | 'closed',
                                    })
                                    await refreshWorkspace()
                                  }}
                                >
                                  <option value="open">Open</option>
                                  <option value="paused">Paused</option>
                                  <option value="closed">Closed</option>
                                </select>
                                {stations.length > 1 && (
                                  <button
                                    type="button"
                                    className="icon-act-btn icon-act-btn--delete"
                                    onClick={async () => {
                                      await queueApi.deleteServiceStation(st.id)
                                      notify(`Removed ${st.name}.`)
                                      await refreshWorkspace()
                                    }}
                                  >
                                    <TrashIcon />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* Public QR & Radar Board Settings */}
                      <form className="dash-card spacious-card" onSubmit={handleSaveBusinessProfile}>
                        <h2>Public Registration &amp; Radar Board Display</h2>
                        <div className="settings-integration-row">
                          <div><strong>Allow Public QR Self-Registration</strong><span>Let walk-in customers scan QR code to join without logging in</span></div>
                          <label className="toggle-pill">
                            <input type="checkbox" checked={business.publicRegistrationEnabled} onChange={(e) => setBusiness({ ...business, publicRegistrationEnabled: e.target.checked })} />
                            <span>{business.publicRegistrationEnabled ? 'Enabled' : 'Disabled'}</span>
                          </label>
                        </div>

                        <div className="profile-fields-grid">
                          <div className="dash-field">
                            <label htmlFor="qs-slug">Public Queue Slug</label>
                            <input id="qs-slug" type="text" value={business.publicSlug} onChange={(e) => setBusiness({ ...business, publicSlug: e.target.value })} />
                          </div>
                          <div className="dash-field">
                            <label htmlFor="qs-theme">Radar Board Theme</label>
                            <select id="qs-theme" value={business.displayTheme} onChange={(e) => setBusiness({ ...business, displayTheme: e.target.value as 'light' | 'dark' | 'navy' })}>
                              <option value="navy">STRIZH Navy (Default)</option>
                              <option value="dark">High-Contrast Dark</option>
                              <option value="light">Clean Light</option>
                            </select>
                          </div>
                          <div className="dash-field">
                            <label htmlFor="qs-up">Upcoming Tickets Shown</label>
                            <input id="qs-up" type="number" min={1} max={20} value={business.displayUpcomingLimit} onChange={(e) => setBusiness({ ...business, displayUpcomingLimit: Number(e.target.value) || 6 })} />
                          </div>
                          <div className="dash-field">
                            <label htmlFor="qs-ann">Display Announcement Banner</label>
                            <input id="qs-ann" type="text" placeholder="e.g. Welcome! Please have your ticket ready." value={business.displayAnnouncement} onChange={(e) => setBusiness({ ...business, displayAnnouncement: e.target.value })} />
                          </div>
                        </div>

                        <div className="settings-integration-row">
                          <div><strong>Show staff member on Radar Board</strong><span>Display the assigned staff name with the ticket. Off by default.</span></div>
                          <label className="toggle-pill">
                            <input type="checkbox" checked={business.displayShowStaff} onChange={(e) => setBusiness({ ...business, displayShowStaff: e.target.checked })} />
                            <span>{business.displayShowStaff ? 'Enabled' : 'Hidden'}</span>
                          </label>
                        </div>

                        <div className="settings-integration-row">
                          <div>
                            <strong>Revocable Radar Board Access Link</strong>
                            <span>No admin login required on TV screens. Rotate token to immediately revoke old screens.</span>
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" className="dash-outline-btn btn-sm" onClick={openRadarBoard}>Open Board ↗</button>
                            <button
                              type="button"
                              className="dash-outline-btn btn-sm"
                              onClick={async () => {
                                try {
                                  const res = await queueApi.regenerateDisplayToken(business.id)
                                  setBusiness({ ...business, displayAccessToken: res.display_access_token })
                                  notify('Radar Board token rotated. Previous TV links are now revoked.')
                                } catch (err) {
                                  notify(err instanceof Error ? err.message : 'Unable to rotate token.')
                                }
                              }}
                            >
                              Rotate Token
                            </button>
                          </div>
                        </div>

                        <div className="form-footer-actions form-footer-actions--bordered">
                          <button type="button" className="dash-outline-btn" onClick={() => setShowQrModal(true)}>Show QR Code</button>
                          <button type="submit" className="dash-navy-btn">Save Queue Settings</button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== 7. NOTIFICATIONS ==================== */}
              {section === 'notifications' && (
                <div className="dash-view anim-dash-enter">
                  <div className="dash-page-head">
                    <div>
                      <h1>Notifications</h1>
                      <p>{unreadNotifCount} unread alerts</p>
                    </div>
                  </div>
                  <div className="dash-card notif-feed-card">
                    {notifications.map((n) => (
                      <div key={n.id} className={`notif-row ${!n.is_read ? 'notif-row--unread' : ''}`}>
                        <div className="notif-body" onClick={async () => { await queueApi.markNotificationRead(n.id); await refreshWorkspace() }}>
                          <strong>{n.title}</strong>
                          <p>{n.message}</p>
                          <span>{formatTimeShort(n.created_at)} • {n.category}</span>
                        </div>
                        <button
                          type="button"
                          className="icon-act-btn icon-act-btn--delete"
                          title="Delete notification"
                          onClick={async () => { await queueApi.deleteNotification(n.id); await refreshWorkspace() }}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    ))}
                    {notifications.length === 0 && <p className="td-empty">No notifications yet.</p>}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* REGISTER CUSTOMER & GENERATE TICKET MODAL */}
      {showRegisterModal && business && (
        <div className="dash-modal-backdrop" onClick={() => !regBusy && setShowRegisterModal(false)}>
          <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{lastIssuedTicket ? 'Ticket Issued!' : 'Register Customer to Queue'}</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowRegisterModal(false)}>×</button>
            </div>

            {lastIssuedTicket ? (
              <div className="sq-ticket-issued">
                <span className="status-badge status-badge--delivered">Added to Queue</span>
                <div className="sq-big-ticket-number">{lastIssuedTicket.ticket_number}</div>
                <p><strong>{lastIssuedTicket.customer_name}</strong> • {lastIssuedTicket.service_name}</p>
                {lastIssuedTicket.pendingSync && (
                  <p className="sq-public-hint">Saved offline on this device. Will sync automatically when internet returns.</p>
                )}
                <div className="form-footer-actions" style={{ justifyContent: 'center', marginTop: 12 }}>
                  <button type="button" className="dash-outline-btn" onClick={openRegisterCustomerModal}>Register Another</button>
                  <button type="button" className="dash-blue-btn" onClick={() => setShowRegisterModal(false)}>Done</button>
                </div>
              </div>
            ) : (
              <form className="form-section-card" onSubmit={handleRegisterTicket}>
                <div className="dash-field">
                  <label htmlFor="rc-search">Find Existing Customer (Optional)</label>
                  <input
                    id="rc-search"
                    type="text"
                    placeholder="Search by name or phone..."
                    value={regCustomerSearch}
                    onChange={(e) => setRegCustomerSearch(e.target.value)}
                  />
                  {matchingRegCustomers.length > 0 && (
                    <div className="sq-search-suggest">
                      {matchingRegCustomers.map((c) => (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() => {
                            setRegCustomerId(c.id)
                            setRegName(c.full_name)
                            setRegPhone(c.phone)
                            setRegEmail(c.email || '')
                            setRegCustomerSearch('')
                          }}
                        >
                          <strong>{c.full_name}</strong> <span>{c.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="profile-fields-grid">
                  <div className="dash-field">
                    <label htmlFor="rc-name">Customer Name *</label>
                    <input id="rc-name" type="text" required placeholder="e.g. Jane Mwangi" value={regName} onChange={(e) => { setRegName(e.target.value); setRegCustomerId(null) }} />
                  </div>
                  <div className="dash-field">
                    <label htmlFor="rc-phone">Phone Number</label>
                    <input id="rc-phone" type="tel" placeholder="+256 700 123456" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} />
                  </div>
                  <div className="dash-field">
                    <label htmlFor="rc-svc">Service Requested *</label>
                    <select id="rc-svc" value={regServiceId} onChange={(e) => setRegServiceId(e.target.value)}>
                      {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div className="dash-field">
                    <label htmlFor="rc-stn">Station (Optional)</label>
                    <select id="rc-stn" value={regStationId} onChange={(e) => setRegStationId(e.target.value)}>
                      <option value="">Assign when called</option>
                      {stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                </div>

                {canSetPriority && (
                  <div className="dash-field">
                    <label htmlFor="rc-prio">Priority</label>
                    <select id="rc-prio" value={regPriority} onChange={(e) => setRegPriority(Number(e.target.value))}>
                      <option value={0}>Normal</option>
                      <option value={1}>Priority (VIP / Elderly / Urgent)</option>
                    </select>
                  </div>
                )}

                <div className="dash-field">
                  <label htmlFor="rc-notes">Notes (Optional)</label>
                  <input id="rc-notes" type="text" placeholder="Optional staff note..." value={regNotes} onChange={(e) => setRegNotes(e.target.value)} />
                </div>

                <div className="form-footer-actions">
                  <button type="button" className="dash-outline-btn" onClick={() => setShowRegisterModal(false)}>Cancel</button>
                  <button type="submit" className="dash-blue-btn" disabled={regBusy}>
                    {regBusy ? 'Creating Ticket…' : 'Generate Queue Ticket'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* QR CODE MODAL */}
      {showQrModal && business && (
        <QrCodeModal
          businessName={business.name}
          publicSlug={business.publicSlug}
          enabled={business.publicRegistrationEnabled}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {/* ADD / EDIT CUSTOMER MODAL */}
      {editingCustomer && (
        <div className="dash-modal-backdrop" onClick={() => setEditingCustomer(null)}>
          <form className="dash-modal" onSubmit={handleSaveCustomer} onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{editingCustomer.id ? 'Edit Customer' : 'Register Customer'}</h3>
              <button type="button" className="modal-close-btn" onClick={() => setEditingCustomer(null)}>×</button>
            </div>
            <div className="form-section-card">
              <div className="dash-field"><label>Full Name *</label><input type="text" required value={editingCustomer.full_name} onChange={(e) => setEditingCustomer({ ...editingCustomer, full_name: e.target.value })} /></div>
              <div className="dash-field"><label>Phone Number *</label><input type="tel" required value={editingCustomer.phone} onChange={(e) => setEditingCustomer({ ...editingCustomer, phone: e.target.value })} /></div>
              <div className="dash-field"><label>Email (Optional)</label><input type="email" value={editingCustomer.email} onChange={(e) => setEditingCustomer({ ...editingCustomer, email: e.target.value })} /></div>
              <div className="dash-field"><label>Internal Notes</label><input type="text" value={editingCustomer.notes} onChange={(e) => setEditingCustomer({ ...editingCustomer, notes: e.target.value })} /></div>
              <div className="form-footer-actions">
                <button type="button" className="dash-outline-btn" onClick={() => setEditingCustomer(null)}>Cancel</button>
                <button type="submit" className="dash-blue-btn">Save Customer</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* INSPECT CUSTOMER HISTORY MODAL */}
      {inspectCustomer && (
        <div className="dash-modal-backdrop" onClick={() => setInspectCustomer(null)}>
          <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{inspectCustomer.full_name} — Visit History</h3>
              <button type="button" className="modal-close-btn" onClick={() => setInspectCustomer(null)}>×</button>
            </div>
            <div className="order-summary-lines" style={{ marginBottom: 14 }}>
              <div className="summary-line"><span>Phone</span><strong>{inspectCustomer.phone}</strong></div>
              <div className="summary-line"><span>Total Visits</span><strong>{inspectCustomer.visit_count}</strong></div>
              {inspectCustomer.notes && <div className="summary-line"><span>Notes</span><strong>{inspectCustomer.notes}</strong></div>}
            </div>
            <div className="order-summary-lines">
              {tickets
                .filter((t) => t.customer_id === inspectCustomer.id || (t.customer_phone && t.customer_phone === inspectCustomer.phone))
                .slice(0, 10)
                .map((t) => (
                  <div className="summary-line" key={t.id}>
                    <span><strong>{t.ticket_number}</strong> • {t.service_name} ({formatDateShort(t.created_at)})</span>
                    <span className={statusBadgeClass(t.status)}>{STATUS_LABELS[t.status]}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
