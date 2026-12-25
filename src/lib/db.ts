import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import {
  computePaymentStatus,
  type AppNotification,
  type CustomerItem,
  type DeliveryStatus,
  type NotificationCategory,
  type OrderItem,
  type OrderSource,
  type OrderStatus,
  type OrderStatusLog,
  type PaymentMethod,
  type PaymentRecord,
  type ProductItem,
  type ProductStatus,
} from '../data/mockData'

export type BusinessProfile = {
  id: string
  ownerId: string
  ownerFullName: string
  name: string
  description: string
  category: string
  logoUrl?: string
  email: string
  phone: string
  whatsappNumber: string
  country: string
  city: string
  location: string
  currency: string
  timezone: string
  dateFormat: string
  pickupEnabled: boolean
  deliveryEnabled: boolean
  defaultDeliveryFee: number
  acceptedPaymentMethods: string[]
  isActive: boolean
  onboardingCompleted: boolean
  planSelected: boolean
  appearanceMode: 'light' | 'dark'
  notifyEmail: boolean
  notifySms: boolean
  notifyOrderAlerts: boolean
  notifyPaymentReminders: boolean
}

export type SubscriptionInfo = {
  id: string
  planCode: 'free' | 'starter' | 'business'
  planName: string
  priceUgx: number
  monthlyOrderLimit: number | null
  billingCycle: 'monthly' | 'yearly'
  status: string
  nextBillingDate: string
}

export type TeamMember = {
  id: string
  fullName: string
  email: string
  role: 'Owner' | 'Manager' | 'Salesperson' | 'Accountant'
  status: 'Active' | 'Invited' | 'Disabled'
}

export type WorkspaceBundle = {
  mode: 'live'
  business: BusinessProfile
  subscription: SubscriptionInfo
  team: TeamMember[]
  products: ProductItem[]
  customers: CustomerItem[]
  orders: OrderItem[]
  payments: PaymentRecord[]
  notifications: AppNotification[]
}

function formatDateLabel(iso: string | null | undefined): string {
  if (!iso) return 'Dec 25, 2026'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Just now'
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms) || ms < 60_000) return 'Just now'
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

function shortCustomerName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length <= 1) return name
  return `${parts[0]} ${parts[1][0]}.`
}

export async function loadLiveWorkspace(user: User): Promise<WorkspaceBundle | null> {
  if (!supabase) return null

  const bizQuery = await supabase
    .from('businesses')
    .select('*')
    .eq('owner_id', user.id)
    .maybeSingle()

  if (bizQuery.error) return null

  let bizRow = bizQuery.data
  if (!bizRow) {
    const ownerFull = (user.user_metadata?.full_name as string | undefined)?.trim() || user.email?.split('@')[0] || 'Owner'
    const defaultName =
      (user.user_metadata?.business_name as string | undefined)?.trim() || `${ownerFull} Store`
    const inserted = await supabase
      .from('businesses')
      .insert({
        owner_id: user.id,
        owner_full_name: ownerFull,
        name: defaultName,
        email: user.email ?? '',
        phone: (user.user_metadata?.phone as string | undefined) || user.phone || '',
        whatsapp_number: (user.user_metadata?.phone as string | undefined) || user.phone || '',
      })
      .select('*')
      .single()

    if (inserted.error || !inserted.data) return null
    bizRow = inserted.data
  }

  const subQuery = await supabase
    .from('subscriptions')
    .select('*')
    .eq('business_id', bizRow.id)
    .maybeSingle()

  let subRow = subQuery.data
  if (!subRow && !subQuery.error) {
    const insertedSub = await supabase
      .from('subscriptions')
      .insert({
        business_id: bizRow.id,
        owner_id: user.id,
        plan_code: 'free',
        plan_name: 'Free Plan',
        price_ugx: 0,
        monthly_order_limit: 20,
        billing_cycle: 'monthly',
        status: 'active',
      })
      .select('*')
      .single()
    subRow = insertedSub.data ?? null
  }

  const [productsRes, customersRes, ordersRes, itemsRes, historyRes, paymentsRes, teamRes, notifRes, entRes] =
    await Promise.all([
      supabase.from('products').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }),
      supabase.from('customers').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }),
      supabase.from('orders').select('*').eq('business_id', bizRow.id).order('ordered_at', { ascending: false }),
      supabase.from('order_items').select('*').eq('business_id', bizRow.id),
      supabase.from('order_status_history').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }),
      supabase.from('payments').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }),
      supabase.from('team_members').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: true }),
      supabase.from('notifications').select('*').eq('business_id', bizRow.id).order('created_at', { ascending: false }),
      supabase.rpc('get_effective_entitlements', { p_business_id: bizRow.id }),
    ])

  const effectiveEnt = Array.isArray(entRes.data) ? entRes.data[0] : entRes.data

  const rawOrders = ordersRes.data ?? []
  const rawItems = itemsRes.data ?? []
  const rawHistory = historyRes.data ?? []

  const ordersByCustomer = new Map<string, { total: number; count: number; last: string }>()
  for (const o of rawOrders) {
    const key = o.customer_id || o.customer_phone || o.customer_name
    const existing = ordersByCustomer.get(key)
    const amt = Number(o.total_amount_ugx || 0)
    const dt = formatDateLabel(o.ordered_at)
    if (!existing) ordersByCustomer.set(key, { total: amt, count: 1, last: dt })
    else {
      existing.total += amt
      existing.count += 1
    }
  }

  const orderNumById = new Map<string, { num: string; customer: string }>()
  const orders: OrderItem[] = rawOrders.map((row) => {
    orderNumById.set(row.id, { num: row.order_number, customer: row.customer_name })
    const firstItem = rawItems.find((it) => it.order_id === row.id)
    const history: OrderStatusLog[] = rawHistory
      .filter((h) => h.order_id === row.id)
      .map((h) => ({
        id: h.id,
        previousStatus: h.previous_status,
        newStatus: h.new_status,
        note: h.note ?? undefined,
        createdAt: formatDateLabel(h.created_at),
      }))
    const total = Number(row.total_amount_ugx || 0)
    const paid = Number(row.paid_amount_ugx || 0)
    return {
      id: row.order_number,
      dbId: row.id,
      customerId: row.customer_id ?? undefined,
      customerName: row.customer_name,
      customerShort: shortCustomerName(row.customer_name),
      phone: row.customer_phone,
      source: (row.source as OrderSource) || 'WhatsApp',
      deliveryType: (row.delivery_type as 'delivery' | 'pickup') || 'delivery',
      deliveryPerson: row.delivery_person ?? undefined,
      deliveryStatus: (row.delivery_status as DeliveryStatus) || 'Awaiting Dispatch',
      product: row.product_summary,
      productArtwork: (firstItem?.artwork as ProductItem['artwork']) || 'shoes',
      quantity: Number(firstItem?.quantity || 1),
      unitPrice: Number(firstItem?.unit_price_ugx || total),
      subtotal: Number(row.subtotal_ugx || total),
      discount: Number(row.discount_ugx || 0),
      deliveryFee: Number(row.delivery_fee_ugx || 0),
      amount: total,
      paidAmount: paid,
      paymentStatus: (row.payment_status as OrderItem['paymentStatus']) || computePaymentStatus(total, paid),
      status: (row.status as OrderStatus) || 'Pending',
      date: formatDateLabel(row.ordered_at),
      orderedAtIso: row.ordered_at,
      location: row.delivery_location || 'Kampala, Uganda',
      notes: row.notes ?? undefined,
      statusHistory: history,
    }
  })

  const products: ProductItem[] = (productsRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    sku: row.sku ?? undefined,
    price: Number(row.price_ugx || 0),
    stock: Number(row.stock || 0),
    status: (row.status as ProductStatus) || 'Active',
    artwork: (row.artwork as ProductItem['artwork']) || 'shoes',
    imageUrl: row.image_url ?? undefined,
  }))

  const customers: CustomerItem[] = (customersRes.data ?? []).map((row) => {
    const stats = ordersByCustomer.get(row.id) ?? ordersByCustomer.get(row.phone)
    return {
      id: row.id,
      name: row.full_name,
      phone: row.phone,
      email: row.email ?? undefined,
      location: row.delivery_address || 'Kampala, Uganda',
      notes: row.notes ?? undefined,
      totalSpent: stats?.total ?? 0,
      ordersCount: stats?.count ?? 0,
      lastOrder: stats?.last ?? formatDateLabel(row.created_at),
    }
  })

  const payments: PaymentRecord[] = (paymentsRes.data ?? []).map((row) => {
    const meta = orderNumById.get(row.order_id)
    return {
      id: row.id,
      orderId: meta?.num ?? row.order_id,
      orderDbId: row.order_id,
      customerName: meta?.customer ?? 'Customer',
      amount: Number(row.amount_ugx || 0),
      method: (row.payment_method as PaymentMethod) || 'MTN Mobile Money',
      transactionReference: row.transaction_reference ?? undefined,
      date: row.payment_date,
      notes: row.notes ?? undefined,
    }
  })

  const team: TeamMember[] = (teamRes.data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role as TeamMember['role'],
    status: row.status as TeamMember['status'],
  }))

  const notifications: AppNotification[] = (notifRes.data ?? []).map((row) => ({
    id: row.id,
    category: (row.category as NotificationCategory) || 'Orders',
    title: row.title,
    message: row.message,
    isRead: Boolean(row.is_read),
    relatedOrderId: row.related_order_id ?? undefined,
    createdAtLabel: formatRelativeTime(row.created_at),
  }))

  return {
    mode: 'live',
    business: {
      id: bizRow.id,
      ownerId: bizRow.owner_id,
      ownerFullName: bizRow.owner_full_name ?? '',
      name: bizRow.name,
      description: bizRow.description ?? '',
      category: bizRow.category ?? 'Fashion & Apparel',
      logoUrl: bizRow.logo_url ?? undefined,
      email: bizRow.email ?? user.email ?? '',
      phone: bizRow.phone ?? '',
      whatsappNumber: bizRow.whatsapp_number ?? bizRow.phone ?? '',
      country: bizRow.country ?? 'Uganda',
      city: bizRow.city ?? 'Kampala',
      location: bizRow.address ?? 'Kampala, Uganda',
      currency: bizRow.currency ?? 'UGX',
      timezone: bizRow.timezone ?? 'Africa/Kampala',
      dateFormat: bizRow.date_format ?? 'DD/MM/YYYY',
      pickupEnabled: Boolean(bizRow.pickup_enabled),
      deliveryEnabled: Boolean(bizRow.delivery_enabled),
      defaultDeliveryFee: Number(bizRow.default_delivery_fee_ugx ?? 5000),
      acceptedPaymentMethods: Array.isArray(bizRow.accepted_payment_methods)
        ? bizRow.accepted_payment_methods
        : ['MTN Mobile Money', 'Airtel Money', 'Bank Transfer', 'Cash'],
      isActive: Boolean(bizRow.is_active),
      onboardingCompleted: Boolean(bizRow.onboarding_completed),
      planSelected: Boolean(bizRow.plan_selected),
      appearanceMode: (bizRow.appearance_mode as 'light' | 'dark') || 'light',
      notifyEmail: Boolean(bizRow.notify_email),
      notifySms: Boolean(bizRow.notify_sms),
      notifyOrderAlerts: Boolean(bizRow.notify_order_alerts),
      notifyPaymentReminders: Boolean(bizRow.notify_payment_reminders),
    },
    subscription: subRow
      ? {
          id: subRow.id,
          planCode: ((effectiveEnt?.effective_plan_code || subRow.plan_code) as SubscriptionInfo['planCode']) || 'free',
          planName: effectiveEnt?.effective_plan_name || subRow.plan_name,
          priceUgx: Number(subRow.price_ugx || 0),
          monthlyOrderLimit: effectiveEnt?.max_monthly_orders ?? subRow.monthly_order_limit ?? null,
          billingCycle: subRow.billing_cycle,
          status: effectiveEnt?.is_temporary ? 'temporary' : subRow.status,
          nextBillingDate: formatDateLabel(effectiveEnt?.temp_expires_at || subRow.expires_at || subRow.next_billing_date),
        }
      : {
          id: 'default-sub',
          planCode: 'free',
          planName: 'Free Plan',
          priceUgx: 0,
          monthlyOrderLimit: 20,
          billingCycle: 'monthly',
          status: 'active',
          nextBillingDate: 'Jan 23, 2027',
        },
    team,
    products,
    customers,
    orders,
    payments,
    notifications,
  }
}

export async function dbCreateProduct(
  businessId: string,
  ownerId: string,
  input: {
    name: string
    description?: string
    sku?: string
    price: number
    stock: number
    artwork: ProductItem['artwork']
    imageUrl?: string
    status: ProductStatus
  },
): Promise<ProductItem | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('products')
    .insert({
      business_id: businessId,
      owner_id: ownerId,
      name: input.name,
      description: input.description ?? null,
      sku: input.sku ?? null,
      price_ugx: input.price,
      stock: input.stock,
      artwork: input.artwork,
      image_url: input.imageUrl ?? null,
      status: input.status,
      is_archived: input.status === 'Archived',
    })
    .select('*')
    .single()
  if (error || !data) throw new Error(error?.message || 'Could not save product.')
  return {
    id: data.id,
    name: data.name,
    description: data.description ?? undefined,
    sku: data.sku ?? undefined,
    price: Number(data.price_ugx),
    stock: Number(data.stock),
    status: data.status,
    artwork: data.artwork,
    imageUrl: data.image_url ?? undefined,
  }
}

export async function dbUpdateProduct(
  id: string,
  input: {
    name: string
    description?: string
    sku?: string
    price: number
    stock: number
    artwork: ProductItem['artwork']
    imageUrl?: string
    status: ProductStatus
  },
) {
  if (!supabase) return
  const { error } = await supabase
    .from('products')
    .update({
      name: input.name,
      description: input.description ?? null,
      sku: input.sku ?? null,
      price_ugx: input.price,
      stock: input.stock,
      artwork: input.artwork,
      image_url: input.imageUrl ?? null,
      status: input.status,
      is_archived: input.status === 'Archived',
    })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function dbDeleteProduct(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function dbCreateCustomer(
  businessId: string,
  ownerId: string,
  input: { name: string; phone: string; email?: string; location: string; notes?: string },
): Promise<CustomerItem | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('customers')
    .upsert(
      {
        business_id: businessId,
        owner_id: ownerId,
        full_name: input.name,
        phone: input.phone,
        email: input.email ?? null,
        delivery_address: input.location,
        notes: input.notes ?? null,
      },
      { onConflict: 'business_id,phone' },
    )
    .select('*')
    .single()
  if (error || !data) throw new Error(error?.message || 'Could not save customer.')
  return {
    id: data.id,
    name: data.full_name,
    phone: data.phone,
    email: data.email ?? undefined,
    location: data.delivery_address,
    notes: data.notes ?? undefined,
    totalSpent: 0,
    ordersCount: 0,
    lastOrder: formatDateLabel(data.created_at),
  }
}

export async function dbCreateOrder(
  businessId: string,
  ownerId: string,
  input: {
    customerId?: string
    customerName: string
    customerPhone: string
    source: OrderSource
    deliveryType: 'delivery' | 'pickup'
    location: string
    productId?: string
    productName: string
    productArtwork: ProductItem['artwork']
    quantity: number
    unitPrice: number
    discount?: number
    deliveryFee?: number
    notes?: string
  },
): Promise<OrderItem | null> {
  if (!supabase) return null
  const subtotal = Math.max(0, input.quantity * input.unitPrice)
  const discount = Math.max(0, input.discount ?? 0)
  const deliveryFee = input.deliveryType === 'pickup' ? 0 : Math.max(0, input.deliveryFee ?? 0)
  const total = Math.max(0, subtotal - discount + deliveryFee)
  const summary = input.quantity > 1 ? `${input.quantity} × ${input.productName}` : input.productName

  const { data: orderRow, error } = await supabase
    .from('orders')
    .insert({
      business_id: businessId,
      owner_id: ownerId,
      order_number: '',
      customer_id: input.customerId ?? null,
      customer_name: input.customerName,
      customer_phone: input.customerPhone,
      source: input.source,
      delivery_type: input.deliveryType,
      delivery_location: input.location,
      product_summary: summary,
      subtotal_ugx: subtotal,
      discount_ugx: discount,
      delivery_fee_ugx: deliveryFee,
      total_amount_ugx: total,
      paid_amount_ugx: 0,
      payment_status: 'Unpaid',
      status: 'Pending',
      notes: input.notes ?? null,
    })
    .select('*')
    .single()

  if (error || !orderRow) throw new Error(error?.message || 'Could not create order.')

  await supabase.from('order_items').insert({
    order_id: orderRow.id,
    business_id: businessId,
    owner_id: ownerId,
    product_id: input.productId ?? null,
    product_name: input.productName,
    artwork: input.productArtwork,
    quantity: input.quantity,
    unit_price_ugx: input.unitPrice,
  })

  if (input.productId) {
    const { data: prod } = await supabase.from('products').select('stock').eq('id', input.productId).maybeSingle()
    if (prod) {
      const nextStock = Math.max(0, Number(prod.stock || 0) - input.quantity)
      await supabase
        .from('products')
        .update({ stock: nextStock, status: nextStock === 0 ? 'Inactive' : nextStock <= 5 ? 'Low Stock' : 'Active' })
        .eq('id', input.productId)
    }
  }

  return {
    id: orderRow.order_number,
    dbId: orderRow.id,
    customerId: input.customerId,
    customerName: orderRow.customer_name,
    customerShort: shortCustomerName(orderRow.customer_name),
    phone: orderRow.customer_phone,
    source: orderRow.source as OrderSource,
    deliveryType: input.deliveryType,
    deliveryStatus: 'Awaiting Dispatch',
    product: orderRow.product_summary,
    productArtwork: input.productArtwork,
    quantity: input.quantity,
    unitPrice: input.unitPrice,
    subtotal,
    discount,
    deliveryFee,
    amount: total,
    paidAmount: 0,
    paymentStatus: 'Unpaid',
    status: 'Pending',
    date: formatDateLabel(orderRow.ordered_at),
    orderedAtIso: orderRow.ordered_at,
    location: orderRow.delivery_location,
    notes: orderRow.notes ?? undefined,
    statusHistory: [
      { id: `h-${Date.now()}`, previousStatus: null, newStatus: 'Pending', note: 'Order created', createdAt: 'Just now' },
    ],
  }
}

export async function dbRecordPayment(
  businessId: string,
  ownerId: string,
  orderDbId: string,
  input: { amount: number; method: PaymentMethod; transactionReference?: string; date: string; notes?: string },
) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('payments')
    .insert({
      business_id: businessId,
      owner_id: ownerId,
      order_id: orderDbId,
      amount_ugx: input.amount,
      payment_method: input.method,
      transaction_reference: input.transactionReference?.trim() || null,
      payment_date: input.date,
      notes: input.notes ?? null,
    })
    .select('*')
    .single()
  if (error || !data) throw new Error(error?.message || 'Could not record payment.')
  return data
}

export async function dbUpdateOrderStatus(
  orderDbId: string,
  status: OrderStatus,
  deliveryPerson?: string,
  deliveryStatus?: DeliveryStatus,
) {
  if (!supabase) return
  const patch: Record<string, unknown> = { status }
  if (deliveryPerson !== undefined) patch.delivery_person = deliveryPerson || null
  if (deliveryStatus !== undefined) patch.delivery_status = deliveryStatus
  const { error } = await supabase.from('orders').update(patch).eq('id', orderDbId)
  if (error) throw new Error(error.message)
}

export async function dbUpdateOrderNotes(orderDbId: string, notes: string) {
  if (!supabase) return
  const { error } = await supabase.from('orders').update({ notes: notes || null }).eq('id', orderDbId)
  if (error) throw new Error(error.message)
}

export async function dbUpdateBusinessProfile(businessId: string, patch: Partial<BusinessProfile>) {
  if (!supabase) return
  const { error } = await supabase
    .from('businesses')
    .update({
      owner_full_name: patch.ownerFullName,
      name: patch.name,
      description: patch.description,
      category: patch.category,
      logo_url: patch.logoUrl,
      phone: patch.phone,
      whatsapp_number: patch.whatsappNumber,
      country: patch.country,
      city: patch.city,
      address: patch.location,
      currency: patch.currency,
      timezone: patch.timezone,
      date_format: patch.dateFormat,
      pickup_enabled: patch.pickupEnabled,
      delivery_enabled: patch.deliveryEnabled,
      default_delivery_fee_ugx: patch.defaultDeliveryFee,
      accepted_payment_methods: patch.acceptedPaymentMethods,
      is_active: patch.isActive,
      onboarding_completed: patch.onboardingCompleted,
      plan_selected: patch.planSelected,
      appearance_mode: patch.appearanceMode,
      notify_email: patch.notifyEmail,
      notify_sms: patch.notifySms,
      notify_order_alerts: patch.notifyOrderAlerts,
      notify_payment_reminders: patch.notifyPaymentReminders,
    })
    .eq('id', businessId)
  if (error) throw new Error(error.message)
}

export async function dbUpdateSubscriptionPlan(
  businessId: string,
  planCode: 'free' | 'starter' | 'business',
) {
  if (!supabase) return
  if (planCode === 'free') {
    const { error } = await supabase.rpc('downgrade_to_free_plan', { p_business_id: businessId })
    if (error) throw new Error(error.message)
    return
  }
  throw new Error('Paid plans require payment submission and administrator verification.')
}

export async function dbInviteTeamMember(
  businessId: string,
  ownerId: string,
  input: { fullName: string; email: string; role: TeamMember['role'] },
): Promise<TeamMember | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('team_members')
    .insert({
      business_id: businessId,
      owner_id: ownerId,
      full_name: input.fullName,
      email: input.email,
      role: input.role,
      status: 'Invited',
    })
    .select('*')
    .single()
  if (error || !data) throw new Error(error?.message || 'Could not invite team member.')
  return {
    id: data.id,
    fullName: data.full_name,
    email: data.email,
    role: data.role,
    status: data.status,
  }
}

export async function dbRemoveTeamMember(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('team_members').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// REAL NOTIFICATIONS CRUD (Read, Mark All Read, Delete, Clear Read)
export async function dbMarkNotificationRead(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function dbMarkAllNotificationsRead(businessId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('business_id', businessId)
    .eq('is_read', false)
  if (error) throw new Error(error.message)
}

export async function dbDeleteNotification(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('notifications').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function dbDeleteReadNotifications(businessId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('business_id', businessId)
    .eq('is_read', true)
  if (error) throw new Error(error.message)
}
