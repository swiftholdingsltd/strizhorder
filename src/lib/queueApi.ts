import { supabase } from './supabase'
import type {
  OutboxOperation,
  QueueTicketRecord,
  ServiceCategoryRecord,
  ServiceStationRecord,
} from './offlineQueue'

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error('Supabase client is not configured.')
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('You must be signed in to perform this action.')
  return token
}

async function queueFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken()
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  })
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { error: text }
  }
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`
    throw new Error(msg)
  }
  return data as T
}

export type QueueBusinessProfile = {
  id: string
  ownerId: string
  ownerFullName: string
  name: string
  description: string
  category: string
  logoUrl?: string
  email: string
  phone: string
  country: string
  city: string
  address: string
  isActive: boolean
  onboardingCompleted: boolean
  planSelected: boolean
  appearanceMode: 'light' | 'dark'
  notifyEmail: boolean
  notifySms: boolean
  notifyQueueAlerts: boolean
  publicSlug: string
  publicRegistrationEnabled: boolean
  ticketPrefix: string
  displayAccessToken: string
  displayTheme: 'light' | 'dark' | 'navy'
  displayShowStations: boolean
  displayShowStaff: boolean
  displayUpcomingLimit: number
  displayAnnouncement: string
  displaySoundEnabled: boolean
}

export type QueueCustomerRow = {
  id: string
  full_name: string
  phone: string
  email: string | null
  notes: string | null
  created_at: string
  visit_count: number
  last_visit: string | null
}

export type QueueTeamMemberRow = {
  id: string
  full_name: string
  email: string
  role: 'Owner' | 'Manager' | 'Receptionist' | 'Service Staff' | 'Display Operator' | 'Salesperson' | 'Accountant'
  status: 'Active' | 'Invited' | 'Disabled'
  member_user_id: string | null
  created_at: string
}

export type QueueNotificationRow = {
  id: string
  category: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}

export type QueueDashboardSummary = {
  server_now: string
  range: string
  kpis: {
    total_customers_today: number
    currently_waiting: number
    being_served: number
    completed_today: number
    skipped_in_range: number
    cancelled_in_range: number
    no_show_in_range: number
    served_in_range: number
    total_in_range: number
    avg_wait_minutes: number
    avg_service_minutes: number
    active_stations: number
    total_stations: number
  }
  hourly: Array<{ hour_num: number; label: string; tickets: number }>
  recent: Array<{
    id: string
    ticket_number: string
    customer_name: string
    service_name: string
    station_name: string | null
    status: QueueTicketRecord['status']
    priority: number
    created_at: string
    updated_at: string
    public_token: string
  }>
  by_service: Array<{ service_name: string; total: number; completed: number }>
  by_staff: Array<{ staff_name: string; completed: number; handled: number }>
}

export type QueueWorkspaceData = {
  business: QueueBusinessProfile
  userRole: string
  subscription: {
    id: string
    planCode: string
    planName: string
    isTemporary: boolean
    expiresAt: string | null
    maxTeamMembers: number
  }
  services: ServiceCategoryRecord[]
  stations: ServiceStationRecord[]
  tickets: QueueTicketRecord[]
  customers: QueueCustomerRow[]
  team: QueueTeamMemberRow[]
  notifications: QueueNotificationRow[]
}

export async function loadQueueWorkspace(userId: string): Promise<QueueWorkspaceData | null> {
  if (!supabase) return null

  // Find owned business or active team membership business
  let bizRow = (await supabase.from('businesses').select('*').eq('owner_id', userId).maybeSingle()).data
  let userRole = 'Owner'

  if (!bizRow) {
    const memberRes = await supabase
      .from('team_members')
      .select('business_id, role')
      .eq('member_user_id', userId)
      .eq('status', 'Active')
      .limit(1)
      .maybeSingle()

    if (memberRes.data?.business_id) {
      userRole = memberRes.data.role
      bizRow = (await supabase.from('businesses').select('*').eq('id', memberRes.data.business_id).maybeSingle()).data
    }
  }

  if (!bizRow) return null

  const [servicesRes, stationsRes, ticketsRes, customersRes, teamRes, notifRes, subRes, entRes] = await Promise.all([
    supabase.from('service_categories').select('*').eq('business_id', bizRow.id).order('sort_order', { ascending: true }),
    supabase.from('service_stations').select('*').eq('business_id', bizRow.id).order('sort_order', { ascending: true }),
    supabase.from('queue_tickets').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }).limit(200),
    supabase.from('customers').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }).limit(500),
    supabase.from('team_members').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: true }),
    supabase.from('notifications').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }).limit(60),
    supabase.from('subscriptions').select('*').eq('business_id', bizRow.id).maybeSingle(),
    supabase.rpc('get_effective_entitlements', { p_business_id: bizRow.id }),
  ])

  const tickets = (ticketsRes.data ?? []) as QueueTicketRecord[]
  const visitsByCust = new Map<string, { count: number; last: string }>()
  for (const t of tickets) {
    if (!t.customer_id) continue
    const cur = visitsByCust.get(t.customer_id)
    if (!cur) visitsByCust.set(t.customer_id, { count: 1, last: t.created_at })
    else {
      cur.count += 1
      if (t.created_at > cur.last) cur.last = t.created_at
    }
  }

  const customers: QueueCustomerRow[] = (customersRes.data ?? []).map((c) => {
    const stat = visitsByCust.get(c.id)
    return {
      id: c.id,
      full_name: c.full_name,
      phone: c.phone,
      email: c.email ?? null,
      notes: c.notes ?? null,
      created_at: c.created_at,
      visit_count: stat?.count ?? 0,
      last_visit: stat?.last ?? null,
    }
  })

  const ent = Array.isArray(entRes.data) ? entRes.data[0] : entRes.data

  return {
    business: {
      id: bizRow.id,
      ownerId: bizRow.owner_id,
      ownerFullName: bizRow.owner_full_name ?? '',
      name: bizRow.name ?? 'My Business',
      description: bizRow.description ?? '',
      category: bizRow.category ?? 'Salon & Barbershop',
      logoUrl: bizRow.logo_url ?? undefined,
      email: bizRow.email ?? '',
      phone: bizRow.phone ?? '',
      country: bizRow.country ?? 'Uganda',
      city: bizRow.city ?? 'Kampala',
      address: bizRow.address ?? 'Kampala, Uganda',
      isActive: Boolean(bizRow.is_active),
      onboardingCompleted: Boolean(bizRow.onboarding_completed),
      planSelected: Boolean(bizRow.plan_selected),
      appearanceMode: bizRow.appearance_mode === 'dark' ? 'dark' : 'light',
      notifyEmail: Boolean(bizRow.notify_email),
      notifySms: Boolean(bizRow.notify_sms),
      notifyQueueAlerts: Boolean(bizRow.notify_order_alerts),
      publicSlug: bizRow.public_slug ?? bizRow.id.slice(0, 8),
      publicRegistrationEnabled: bizRow.public_registration_enabled !== false,
      ticketPrefix: bizRow.ticket_prefix || 'A',
      displayAccessToken: bizRow.display_access_token || '',
      displayTheme: (bizRow.display_theme as 'light' | 'dark' | 'navy') || 'navy',
      displayShowStations: bizRow.display_show_stations !== false,
      displayShowStaff: bizRow.display_show_staff === true,
      displayUpcomingLimit: Number(bizRow.display_upcoming_limit ?? 6),
      displayAnnouncement: bizRow.display_announcement ?? '',
      displaySoundEnabled: bizRow.display_sound_enabled !== false,
    },
    userRole,
    subscription: {
      id: subRes.data?.id ?? 'default-sub',
      planCode: ent?.effective_plan_code || subRes.data?.plan_code || 'free',
      planName: ent?.effective_plan_name || subRes.data?.plan_name || 'Free Plan',
      isTemporary: Boolean(ent?.is_temporary),
      expiresAt: ent?.temp_expires_at || ent?.paid_expires_at || subRes.data?.expires_at || null,
      maxTeamMembers: Number(ent?.max_team_members ?? 1),
    },
    services: (servicesRes.data ?? []) as ServiceCategoryRecord[],
    stations: (stationsRes.data ?? []) as ServiceStationRecord[],
    tickets,
    customers,
    team: (teamRes.data ?? []) as QueueTeamMemberRow[],
    notifications: (notifRes.data ?? []) as QueueNotificationRow[],
  }
}

export const queueApi = {
  getSummary: (businessId: string, range = 'today') =>
    queueFetch<QueueDashboardSummary>(`/api/queue/${encodeURIComponent(businessId)}/summary?range=${encodeURIComponent(range)}`),

  registerTicket: (
    businessId: string,
    payload: {
      customerName: string
      customerPhone?: string
      customerEmail?: string
      customerId?: string | null
      serviceCategoryId?: string | null
      serviceStationId?: string | null
      priority?: number
      notes?: string
      source?: 'staff' | 'offline_sync'
      clientOpId?: string
      deviceId?: string
    },
  ) =>
    queueFetch<{ ticket: QueueTicketRecord; queue_position: number; idempotent_replay: boolean }>(
      `/api/queue/${encodeURIComponent(businessId)}/tickets`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  callNext: (businessId: string, serviceStationId?: string | null, serviceCategoryId?: string | null) =>
    queueFetch<{ ok: boolean; empty?: boolean; message?: string; ticket?: QueueTicketRecord }>(
      `/api/queue/${encodeURIComponent(businessId)}/call-next`,
      { method: 'POST', body: JSON.stringify({ serviceStationId, serviceCategoryId }) },
    ),

  transitionTicket: (
    ticketId: string,
    action: 'call' | 'recall' | 'recall_skipped' | 'start_serving' | 'complete' | 'skip' | 'no_show' | 'cancel' | 'transfer',
    serviceStationId?: string | null,
    note?: string,
  ) =>
    queueFetch<{ ok: boolean; ticket: QueueTicketRecord }>(
      `/api/queue/tickets/${encodeURIComponent(ticketId)}/transition`,
      { method: 'POST', body: JSON.stringify({ action, serviceStationId, note }) },
    ),

  syncOutbox: (businessId: string, operations: OutboxOperation[]) =>
    queueFetch<{
      server_now: string
      results: Array<{ opId: string; ok: boolean; data?: unknown; error?: string }>
    }>(`/api/queue/${encodeURIComponent(businessId)}/sync`, {
      method: 'POST',
      body: JSON.stringify({
        operations: operations.map((o) => ({
          opId: o.opId,
          deviceId: o.deviceId,
          opType: o.opType,
          payload: o.payload,
        })),
      }),
    }),

  regenerateDisplayToken: (businessId: string) =>
    queueFetch<{ ok: boolean; display_access_token: string }>(
      `/api/queue/${encodeURIComponent(businessId)}/display-token/regenerate`,
      { method: 'POST' },
    ),

  // Service Categories & Stations CRUD (RLS-protected)
  saveServiceCategory: async (
    businessId: string,
    ownerId: string,
    input: { id?: string; name: string; code_prefix: string; avg_duration_minutes: number; description?: string; is_active?: boolean },
  ) => {
    if (!supabase) throw new Error('Supabase not configured.')
    if (input.id) {
      const { error } = await supabase
        .from('service_categories')
        .update({
          name: input.name.trim(),
          code_prefix: input.code_prefix.trim().toUpperCase().slice(0, 2) || 'A',
          avg_duration_minutes: input.avg_duration_minutes,
          description: input.description?.trim() || null,
          is_active: input.is_active !== false,
        })
        .eq('id', input.id)
      if (error) throw new Error(error.message)
      return
    }
    const { error } = await supabase.from('service_categories').insert({
      business_id: businessId,
      owner_id: ownerId,
      name: input.name.trim(),
      code_prefix: input.code_prefix.trim().toUpperCase().slice(0, 2) || 'A',
      avg_duration_minutes: input.avg_duration_minutes,
      description: input.description?.trim() || null,
      is_active: true,
    })
    if (error) throw new Error(error.message)
  },

  deleteServiceCategory: async (id: string) => {
    if (!supabase) return
    const { error } = await supabase.from('service_categories').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  saveServiceStation: async (
    businessId: string,
    ownerId: string,
    input: { id?: string; name: string; service_category_id?: string | null; assigned_staff_id?: string | null; status: 'open' | 'paused' | 'closed' },
  ) => {
    if (!supabase) throw new Error('Supabase not configured.')
    if (input.id) {
      const { error } = await supabase
        .from('service_stations')
        .update({
          name: input.name.trim(),
          service_category_id: input.service_category_id || null,
          assigned_staff_id: input.assigned_staff_id || null,
          status: input.status,
        })
        .eq('id', input.id)
      if (error) throw new Error(error.message)
      return
    }
    const { error } = await supabase.from('service_stations').insert({
      business_id: businessId,
      owner_id: ownerId,
      name: input.name.trim(),
      service_category_id: input.service_category_id || null,
      assigned_staff_id: input.assigned_staff_id || null,
      status: input.status,
      is_active: true,
    })
    if (error) throw new Error(error.message)
  },

  deleteServiceStation: async (id: string) => {
    if (!supabase) return
    const { error } = await supabase.from('service_stations').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  updateBusinessQueueSettings: async (businessId: string, patch: Partial<QueueBusinessProfile>) => {
    if (!supabase) throw new Error('Supabase not configured.')
    const dbPatch: Record<string, unknown> = {}
    if (patch.name !== undefined) dbPatch.name = patch.name
    if (patch.ownerFullName !== undefined) dbPatch.owner_full_name = patch.ownerFullName
    if (patch.description !== undefined) dbPatch.description = patch.description
    if (patch.category !== undefined) dbPatch.category = patch.category
    if (patch.logoUrl !== undefined) dbPatch.logo_url = patch.logoUrl
    if (patch.email !== undefined) dbPatch.email = patch.email
    if (patch.phone !== undefined) dbPatch.phone = patch.phone
    if (patch.country !== undefined) dbPatch.country = patch.country
    if (patch.city !== undefined) dbPatch.city = patch.city
    if (patch.address !== undefined) dbPatch.address = patch.address
    if (patch.appearanceMode !== undefined) dbPatch.appearance_mode = patch.appearanceMode
    if (patch.notifyEmail !== undefined) dbPatch.notify_email = patch.notifyEmail
    if (patch.notifySms !== undefined) dbPatch.notify_sms = patch.notifySms
    if (patch.notifyQueueAlerts !== undefined) dbPatch.notify_order_alerts = patch.notifyQueueAlerts
    if (patch.publicSlug !== undefined) dbPatch.public_slug = patch.publicSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-')
    if (patch.publicRegistrationEnabled !== undefined) dbPatch.public_registration_enabled = patch.publicRegistrationEnabled
    if (patch.ticketPrefix !== undefined) dbPatch.ticket_prefix = patch.ticketPrefix.toUpperCase().slice(0, 2) || 'A'
    if (patch.displayTheme !== undefined) dbPatch.display_theme = patch.displayTheme
    if (patch.displayShowStations !== undefined) dbPatch.display_show_stations = patch.displayShowStations
    if (patch.displayShowStaff !== undefined) dbPatch.display_show_staff = patch.displayShowStaff
    if (patch.displayUpcomingLimit !== undefined) dbPatch.display_upcoming_limit = patch.displayUpcomingLimit
    if (patch.displayAnnouncement !== undefined) dbPatch.display_announcement = patch.displayAnnouncement
    if (patch.displaySoundEnabled !== undefined) dbPatch.display_sound_enabled = patch.displaySoundEnabled
    if (patch.onboardingCompleted !== undefined) dbPatch.onboarding_completed = patch.onboardingCompleted
    if (patch.planSelected !== undefined) dbPatch.plan_selected = patch.planSelected

    const { error } = await supabase.from('businesses').update(dbPatch).eq('id', businessId)
    if (error) throw new Error(error.message)
  },

  upsertCustomer: async (
    businessId: string,
    ownerId: string,
    input: { id?: string; full_name: string; phone: string; email?: string; notes?: string },
  ) => {
    if (!supabase) throw new Error('Supabase not configured.')
    if (input.id) {
      const { error } = await supabase
        .from('customers')
        .update({
          full_name: input.full_name.trim(),
          phone: input.phone.trim(),
          email: input.email?.trim() || null,
          notes: input.notes?.trim() || null,
        })
        .eq('id', input.id)
      if (error) throw new Error(error.message)
      return
    }
    const { error } = await supabase.from('customers').insert({
      business_id: businessId,
      owner_id: ownerId,
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      notes: input.notes?.trim() || null,
    })
    if (error) throw new Error(error.message)
  },

  inviteTeamMember: async (
    businessId: string,
    ownerId: string,
    input: { full_name: string; email: string; role: QueueTeamMemberRow['role'] },
  ) => {
    if (!supabase) throw new Error('Supabase not configured.')
    const { error } = await supabase.from('team_members').insert({
      business_id: businessId,
      owner_id: ownerId,
      full_name: input.full_name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      status: 'Invited',
    })
    if (error) throw new Error(error.message)
  },

  updateTeamMemberRole: async (id: string, role: QueueTeamMemberRow['role']) => {
    if (!supabase) throw new Error('Supabase not configured.')
    const { error } = await supabase.from('team_members').update({ role }).eq('id', id)
    if (error) throw new Error(error.message)
  },

  removeTeamMember: async (id: string) => {
    if (!supabase) throw new Error('Supabase not configured.')
    const { error } = await supabase.from('team_members').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  markNotificationRead: async (id: string) => {
    if (!supabase) return
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  },

  deleteNotification: async (id: string) => {
    if (!supabase) return
    await supabase.from('notifications').delete().eq('id', id)
  },
}
