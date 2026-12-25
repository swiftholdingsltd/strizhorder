import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import {
  ALL_ORDER_SOURCES,
  ALL_ORDER_STATUSES,
  ALL_PAYMENT_METHODS,
  computePaymentStatus,
  formatUGX,
  getInitials,
  INITIAL_CUSTOMERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PAYMENTS,
  INITIAL_PRODUCTS,
  type AppNotification,
  type CustomerItem,
  type DeliveryStatus,
  type OrderItem,
  type OrderSource,
  type OrderStatus,
  type PaymentMethod,
  type PaymentRecord,
  type ProductItem,
  type ProductStatus,
} from '../data/mockData'
import {
  dbCreateCustomer,
  dbCreateOrder,
  dbCreateProduct,
  dbDeleteNotification,
  dbDeleteProduct,
  dbDeleteReadNotifications,
  dbInviteTeamMember,
  dbMarkAllNotificationsRead,
  dbMarkNotificationRead,
  dbRecordPayment,
  dbRemoveTeamMember,
  dbUpdateBusinessProfile,
  dbUpdateOrderNotes,
  dbUpdateOrderStatus,
  dbUpdateProduct,
  dbUpdateSubscriptionPlan,
  loadLiveWorkspace,
  type BusinessProfile,
  type SubscriptionInfo,
  type TeamMember,
} from '../lib/db'
import { ArrowLeftIcon, PhoneIcon, StoreIcon, StrizhLogoMark, WhatsAppLogo } from './Icons'
import {
  BellIcon,
  CartKpiIcon,
  CheckCircleSolidIcon,
  ClockKpiIcon,
  CrownIcon,
  DotsVerticalIcon,
  EditIcon,
  InfoCircleIcon,
  InstagramCircleIcon,
  InvoiceIcon,
  MenuIcon,
  NavCustomersIcon,
  NavDashboardIcon,
  NavOrdersIcon,
  NavPaymentsIcon,
  NavProductsIcon,
  NavReportsIcon,
  NavSettingsIcon,
  NoteIcon,
  ProductArtwork,
  RevenueKpiIcon,
  SearchIcon,
  SlidersFilterIcon,
  TikTokCircleIcon,
  TrashIcon,
  TruckIcon,
  UserIcon,
  WhatsAppCircleIcon,
} from './DashboardIcons'
import { LegalPage, type LegalDocType } from './LegalModal'
import { PosInvoiceModal } from './PosInvoiceModal'
import { ReminderModal } from './ReminderModal'
import { CustomerBillingPanel } from './CustomerBillingPanel'
import { createCustomerSupportTicket } from '../lib/superadminApi'
import { PLAN_LIST, PLANS, type PlanCode } from '../lib/plans'

export type DashboardSection =
  | 'overview'
  | 'orders'
  | 'new-order'
  | 'order-details'
  | 'payments'
  | 'customers'
  | 'customer-details'
  | 'products'
  | 'reports'
  | 'settings'
  | 'subscription'
  | 'notifications'

type SettingsTab =
  | 'profile'
  | 'account'
  | 'notifications'
  | 'delivery'
  | 'payments'
  | 'subscription'
  | 'team'
  | 'legal'

type CartLine = {
  productId: string
  name: string
  price: number
  artwork: ProductItem['artwork']
  quantity: number
}

type DashboardProps = {
  user: User | null
  initialSection?: DashboardSection
  initialPlanCode?: PlanCode
  onSignOut: () => void
}

const SALES_BARS_BY_PERIOD: Record<string, { label: string; primary: number; secondary: number }[]> = {
  'This Month': [
    { label: 'Week 1', primary: 210, secondary: 0 },
    { label: 'Week 2', primary: 370, secondary: 265 },
    { label: 'Week 3', primary: 525, secondary: 360 },
    { label: 'Week 4', primary: 740, secondary: 520 },
  ],
  'Last 30 Days': [
    { label: 'Week 1', primary: 260, secondary: 180 },
    { label: 'Week 2', primary: 410, secondary: 300 },
    { label: 'Week 3', primary: 590, secondary: 420 },
    { label: 'Week 4', primary: 710, secondary: 540 },
  ],
  'This Quarter': [
    { label: 'Week 1', primary: 310, secondary: 220 },
    { label: 'Week 2', primary: 480, secondary: 370 },
    { label: 'Week 3', primary: 620, secondary: 490 },
    { label: 'Week 4', primary: 750, secondary: 610 },
  ],
}

const REPORT_POINTS_BY_RANGE: Record<string, { sales: number; orders: number; customers: number; points: number[] }> = {
  'Last 30 Days': { sales: 2850000, orders: 96, customers: 42, points: [250, 790, 560, 1080, 1180, 1340, 1210, 1460] },
  'Last 7 Days': { sales: 850000, orders: 24, customers: 14, points: [320, 480, 410, 650, 740, 820, 910, 1050] },
  'Last 90 Days': { sales: 7940000, orders: 284, customers: 118, points: [420, 680, 890, 820, 1120, 1260, 1390, 1490] },
}

export function Dashboard({ user, initialSection = 'overview', initialPlanCode = 'free', onSignOut }: DashboardProps) {
  const [section, setSection] = useState<DashboardSection>(initialSection)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profile')
  const [mobileSettingsDetail, setMobileSettingsDetail] = useState<'list' | SettingsTab>('list')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [toast, setToast] = useState('')
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [showBillingModal, setShowBillingModal] = useState(false)
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null)
  const [showMobilePaymentForm, setShowMobilePaymentForm] = useState(false)
  const [productViewMode, setProductViewMode] = useState<'table' | 'cards'>('cards')
  const [reminderTarget, setReminderTarget] = useState<{
    name: string
    phone: string
    order?: OrderItem | null
  } | null>(null)
  const [limitModal, setLimitModal] = useState<{
    title: string
    usageLabel: string
    message: string
    recommended: PlanCode
  } | null>(null)

  // Live Supabase sync state
  const [isLiveDb, setIsLiveDb] = useState(false)
  const [syncing, setSyncing] = useState(Boolean(user))
  const [business, setBusiness] = useState<BusinessProfile>({
    id: 'local-biz',
    ownerId: user?.id ?? 'local',
    ownerFullName: (user?.user_metadata?.full_name as string | undefined) || 'Business Owner',
    name: (user?.user_metadata?.business_name as string | undefined) || 'Sarah Fashion Store',
    description: '',
    category: 'Fashion & Apparel',
    email: user?.email ?? 'owner@strizhorders.app',
    phone: (user?.user_metadata?.phone as string | undefined) || '+256 700 123456',
    whatsappNumber: (user?.user_metadata?.phone as string | undefined) || '+256 700 123456',
    country: 'Uganda',
    city: 'Kampala',
    location: 'Kampala, Uganda',
    currency: 'UGX',
    timezone: 'Africa/Kampala',
    dateFormat: 'DD/MM/YYYY',
    pickupEnabled: true,
    deliveryEnabled: true,
    defaultDeliveryFee: 5000,
    acceptedPaymentMethods: ['MTN Mobile Money', 'Airtel Money', 'Bank Transfer', 'Cash'],
    isActive: true,
    onboardingCompleted: true,
    planSelected: true,
    appearanceMode: 'light',
    notifyEmail: true,
    notifySms: true,
    notifyOrderAlerts: true,
    notifyPaymentReminders: true,
  })
  const [subscription, setSubscription] = useState<SubscriptionInfo>(() => {
    const def = PLANS[initialPlanCode] ?? PLANS.free
    return {
      id: 'local-sub',
      planCode: def.code,
      planName: def.name,
      priceUgx: def.priceUgx,
      monthlyOrderLimit: def.maxMonthlyOrders,
      billingCycle: 'monthly',
      status: 'active',
      nextBillingDate: 'Jan 23, 2027',
    }
  })
  const [team, setTeam] = useState<TeamMember[]>([
    {
      id: 't1',
      fullName: (user?.user_metadata?.full_name as string | undefined) || 'Business Owner',
      email: user?.email ?? 'owner@strizhorders.app',
      role: 'Owner',
      status: 'Active',
    },
  ])

  // Core business state
  const [orders, setOrders] = useState<OrderItem[]>(INITIAL_ORDERS)
  const [customers, setCustomers] = useState<CustomerItem[]>(INITIAL_CUSTOMERS)
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS)
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS)
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS)
  const [selectedOrderId, setSelectedOrderId] = useState<string>(INITIAL_ORDERS[0].id)
  const [selectedCustomerDetailId, setSelectedCustomerDetailId] = useState<string>(INITIAL_CUSTOMERS[0].id)
  const [customerDetailTab, setCustomerDetailTab] = useState<'overview' | 'history'>('overview')

  // Hydrate from Supabase when authenticated
  useEffect(() => {
    if (!user) {
      setSyncing(false)
      setIsLiveDb(false)
      return
    }
    let cancelled = false
    setSyncing(true)
    loadLiveWorkspace(user)
      .then((bundle) => {
        if (cancelled) return
        if (bundle && bundle.mode === 'live') {
          setIsLiveDb(true)
          setBusiness(bundle.business)
          setSubscription(bundle.subscription)
          if (bundle.team.length > 0) setTeam(bundle.team)
          setProducts(bundle.products)
          setCustomers(bundle.customers)
          setOrders(bundle.orders)
          setPayments(bundle.payments)
          setNotifications(bundle.notifications)
          if (bundle.orders[0]) {
            setSelectedOrderId(bundle.orders[0].id)
            setDraftStatus(bundle.orders[0].status)
            setDraftDeliveryPerson(bundle.orders[0].deliveryPerson ?? '')
            setDraftDeliveryStatus(bundle.orders[0].deliveryStatus ?? 'Awaiting Dispatch')
          }
          if (bundle.customers[0]) {
            setSelectedCustomerDetailId(bundle.customers[0].id)
          }
        } else {
          setIsLiveDb(false)
        }
      })
      .catch(() => {
        if (!cancelled) setIsLiveDb(false)
      })
      .finally(() => {
        if (!cancelled) setSyncing(false)
      })

    return () => {
      cancelled = true
    }
  }, [user])

  // Filters & controls
  const [salesPeriod, setSalesPeriod] = useState('This Month')
  const [reportRange, setReportRange] = useState('Last 30 Days')
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All')
  const [ordersPage, setOrdersPage] = useState(1)
  const [customerSearch, setCustomerSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [productStatusFilter, setProductStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All')
  const [notifFilter, setNotifFilter] = useState<'All' | 'Orders' | 'Payments'>('All')

  // Create Order form state (supports multi-product stepper on mobile + clean dropdown on desktop)
  const [orderCustomerMode, setOrderCustomerMode] = useState<'existing' | 'new'>('existing')
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(INITIAL_CUSTOMERS[0]?.id ?? '')
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('+256 700 123456')
  const [cartLines, setCartLines] = useState<CartLine[]>([
    { productId: INITIAL_PRODUCTS[0].id, name: INITIAL_PRODUCTS[0].name, price: INITIAL_PRODUCTS[0].price, artwork: INITIAL_PRODUCTS[0].artwork, quantity: 1 },
    { productId: INITIAL_PRODUCTS[1].id, name: INITIAL_PRODUCTS[1].name, price: INITIAL_PRODUCTS[1].price, artwork: INITIAL_PRODUCTS[1].artwork, quantity: 1 },
  ])
  const [selectedProductId, setSelectedProductId] = useState<string>(INITIAL_PRODUCTS[0]?.id ?? '')
  const [customProductName, setCustomProductName] = useState('')
  const [newQty, setNewQty] = useState('1')
  const [newUnitPrice, setNewUnitPrice] = useState('60000')
  const [newDiscount, setNewDiscount] = useState('0')
  const [newDeliveryFee, setNewDeliveryFee] = useState('0')
  const [newSource, setNewSource] = useState<OrderSource>('WhatsApp')
  const [deliveryMethod, setDeliveryMethod] = useState<'Delivery' | 'Pickup'>('Delivery')
  const [newLocation, setNewLocation] = useState('Kampala, Uganda')
  const [newNotes, setNewNotes] = useState('')

  // Record Payment form state
  const [payAmount, setPayAmount] = useState('50000')
  const [payMethod, setPayMethod] = useState<PaymentMethod>('MTN Mobile Money')
  const [payRef, setPayRef] = useState('')
  const [payDate, setPayDate] = useState('2026-12-25')
  const [payNotes, setPayNotes] = useState('Deposit from MTN')

  // Order Details controls
  const [draftStatus, setDraftStatus] = useState<OrderStatus>('Pending')
  const [draftDeliveryPerson, setDraftDeliveryPerson] = useState(INITIAL_ORDERS[0].deliveryPerson ?? '')
  const [draftDeliveryStatus, setDraftDeliveryStatus] = useState<DeliveryStatus>(INITIAL_ORDERS[0].deliveryStatus ?? 'Awaiting Dispatch')
  const [showInvoiceModal, setShowInvoiceModal] = useState(false)
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null)
  const [newAcctPassword, setNewAcctPassword] = useState('')
  const [confirmAcctPassword, setConfirmAcctPassword] = useState('')
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [supportSubject, setSupportSubject] = useState('')
  const [supportCategory, setSupportCategory] = useState('Billing')
  const [supportPriority, setSupportPriority] = useState('normal')
  const [supportBody, setSupportBody] = useState('')
  const [sendingSupport, setSendingSupport] = useState(false)
  const [showNoteEditor, setShowNoteEditor] = useState(false)
  const [orderNoteDraft, setOrderNoteDraft] = useState('')

  // Modals
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [custName, setCustName] = useState('')
  const [custPhone, setCustPhone] = useState('')
  const [custEmail, setCustEmail] = useState('')
  const [custLocation, setCustLocation] = useState('Kampala')

  const [showProductModal, setShowProductModal] = useState(false)
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [prodName, setProdName] = useState('')
  const [prodDesc, setProdDesc] = useState('')
  const [prodSku, setProdSku] = useState('')
  const [prodPrice, setProdPrice] = useState('')
  const [prodStock, setProdStock] = useState('50')
  const [prodStatus, setProdStatus] = useState<ProductStatus>('Active')
  const [prodArtwork, setProdArtwork] = useState<ProductItem['artwork']>('shoes')
  const [prodImageUrl, setProdImageUrl] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)

  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('Salesperson')

  const selectedOrder = useMemo(
    () => orders.find((item) => item.id === selectedOrderId) ?? orders[0],
    [orders, selectedOrderId],
  )

  const selectedCustomerDetail = useMemo(
    () => customers.find((c) => c.id === selectedCustomerDetailId) ?? customers[0],
    [customers, selectedCustomerDetailId],
  )

  const customerOrders = useMemo(() => {
    if (!selectedCustomerDetail) return []
    return orders.filter(
      (o) =>
        o.customerId === selectedCustomerDetail.id ||
        o.customerName.toLowerCase() === selectedCustomerDetail.name.toLowerCase(),
    )
  }, [orders, selectedCustomerDetail])

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase()
    return orders.filter((item) => {
      const matchesStatus = orderStatusFilter === 'All' || item.status === orderStatusFilter
      const matchesQuery =
        !query ||
        item.id.toLowerCase().includes(query) ||
        item.customerName.toLowerCase().includes(query) ||
        item.product.toLowerCase().includes(query)
      return matchesStatus && matchesQuery
    })
  }, [orders, orderSearch, orderStatusFilter])

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase()
    if (!query) return customers
    return customers.filter(
      (c) => c.name.toLowerCase().includes(query) || c.phone.toLowerCase().includes(query),
    )
  }, [customers, customerSearch])

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase()
    return products.filter((p) => {
      const matchesSearch = !query || p.name.toLowerCase().includes(query)
      const matchesStatus =
        productStatusFilter === 'All' ||
        (productStatusFilter === 'Active' ? p.status === 'Active' : p.status !== 'Active')
      return matchesSearch && matchesStatus
    })
  }, [products, productSearch, productStatusFilter])

  const notificationsFeed = useMemo(() => {
    if (notifFilter === 'All') return notifications
    return notifications.filter((item) => item.category === notifFilter)
  }, [notifications, notifFilter])

  const unreadNotifCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  )

  const desktopOrderSubtotal = Math.max(0, (Number(newQty) || 0) * (Number(newUnitPrice.replace(/,/g, '')) || 0))
  const desktopOrderDiscount = Math.max(0, Number(newDiscount.replace(/,/g, '')) || 0)
  const desktopOrderDeliveryFee = deliveryMethod === 'Pickup' ? 0 : Math.max(0, Number(newDeliveryFee.replace(/,/g, '')) || 0)
  const desktopOrderTotal = Math.max(0, desktopOrderSubtotal - desktopOrderDiscount + desktopOrderDeliveryFee)

  // Live metrics
  const totalOrdersCount = isLiveDb ? orders.length : 19 + orders.length
  const revenueTotal = useMemo(() => {
    const liveSum = orders.reduce((acc, item) => acc + item.paidAmount, 0)
    return isLiveDb ? liveSum : 400000 + liveSum
  }, [orders, isLiveDb])
  const totalBalanceDue = useMemo(
    () => orders.reduce((acc, item) => acc + Math.max(0, item.amount - item.paidAmount), 0),
    [orders],
  )
  const pendingOrdersCount = useMemo(() => {
    const livePending = orders.filter((item) => item.status === 'Pending').length
    return isLiveDb ? livePending : 7 + livePending
  }, [orders, isLiveDb])
  const customersTotalCount = isLiveDb ? customers.length : 14 + customers.length

  const mobileCartTotal = useMemo(
    () => cartLines.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartLines],
  )
  const userLetter = (user?.email?.[0] ?? business.name[0] ?? 'L').toUpperCase()

  const topProducts = useMemo(() => {
    if (!isLiveDb || orders.length === 0) {
      return [
        { rank: '1. Shoes', pct: 38 },
        { rank: '2. T-Shirt', pct: 32 },
        { rank: '3. Hoodie', pct: 30 },
      ]
    }
    const tally = new Map<string, number>()
    let grand = 0
    for (const o of orders) {
      const label = o.product.replace(/^\d+\s*×\s*/i, '').trim() || o.product
      tally.set(label, (tally.get(label) ?? 0) + o.amount)
      grand += o.amount
    }
    return Array.from(tally.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, val], i) => ({
        rank: `${i + 1}. ${name}`,
        pct: grand > 0 ? Math.max(5, Math.round((val / grand) * 100)) : 33,
      }))
  }, [orders, isLiveDb])

  function notify(text: string) {
    setToast(text)
    window.setTimeout(() => {
      setToast((current) => (current === text ? '' : current))
    }, 3400)
  }

  function navigateTo(next: DashboardSection) {
    setSection(next)
    setSidebarOpen(false)
    setShowProfileMenu(false)
    if (next === 'settings') setMobileSettingsDetail('list')
    if (next === 'payments') setShowMobilePaymentForm(false)
  }

  const activePlan = PLANS[subscription.planCode] ?? PLANS.free

  // Monthly orders count (includes Cancelled orders so limits cannot be bypassed)
  const monthlyOrdersUsed = useMemo(() => {
    const now = new Date()
    const currentMonth = now.getMonth()
    const currentYear = now.getFullYear()
    return orders.filter((item) => {
      if (!item.orderedAtIso) return true
      const d = new Date(item.orderedAtIso)
      if (Number.isNaN(d.getTime())) return true
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear
    }).length
  }, [orders])

  const activeProductsCount = useMemo(
    () => products.filter((p) => p.status !== 'Archived').length,
    [products],
  )

  const salesBySource = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>()
    for (const o of orders) {
      const prev = map.get(o.source) ?? { count: 0, total: 0 }
      prev.count += 1
      prev.total += o.amount
      map.set(o.source, prev)
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total)
  }, [orders])

  const paymentsByMethod = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of payments) {
      map.set(p.method, (map.get(p.method) ?? 0) + p.amount)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [payments])

  function checkLimitOrWarn(kind: 'order' | 'product' | 'customer' | 'team' | 'export'): boolean {
    if (kind === 'order' && activePlan.maxMonthlyOrders !== null && monthlyOrdersUsed >= activePlan.maxMonthlyOrders) {
      setLimitModal({
        title: "You've reached your monthly order limit.",
        usageLabel: `${monthlyOrdersUsed} / ${activePlan.maxMonthlyOrders} Monthly limit reached`,
        message:
          activePlan.code === 'free'
            ? 'Upgrade to Starter to manage up to 200 orders per month, unlimited products, unlimited customers, and advanced reports.'
            : 'Upgrade to Business for unlimited monthly orders, up to 5 staff accounts, and full audit analytics.',
        recommended: activePlan.code === 'free' ? 'starter' : 'business',
      })
      return false
    }
    if (kind === 'product' && activePlan.maxProducts !== null && activeProductsCount >= activePlan.maxProducts) {
      setLimitModal({
        title: 'Product catalogue limit reached',
        usageLabel: `${activeProductsCount} / ${activePlan.maxProducts} products used`,
        message: 'Free Plan supports up to 10 products. Upgrade to Starter for unlimited products and customers.',
        recommended: 'starter',
      })
      return false
    }
    if (kind === 'customer' && activePlan.maxCustomers !== null && customers.length >= activePlan.maxCustomers) {
      setLimitModal({
        title: 'Customer directory limit reached',
        usageLabel: `${customers.length} / ${activePlan.maxCustomers} customers used`,
        message: 'Free Plan supports up to 30 customers. Upgrade to Starter for unlimited customers.',
        recommended: 'starter',
      })
      return false
    }
    if (kind === 'team' && team.length >= activePlan.maxTeamMembers) {
      setLimitModal({
        title: 'Team member seats full',
        usageLabel: `${team.length} / ${activePlan.maxTeamMembers} seat(s) used`,
        message: 'Upgrade to Business Plan (UGX 25,000/month) to invite up to 5 staff accounts with Manager, Salesperson, and Accountant roles.',
        recommended: 'business',
      })
      return false
    }
    if (kind === 'export' && !activePlan.canExport) {
      setLimitModal({
        title: 'PDF & CSV exports require Starter or Business',
        usageLabel: 'Free Plan — Basic reports only',
        message: 'Upgrade to Starter (UGX 10,000/month) to export PDF & CSV reports and unlock sales by source and payment breakdowns.',
        recommended: 'starter',
      })
      return false
    }
    return true
  }

  function openNewOrderForm() {
    if (!checkLimitOrWarn('order')) return
    if (customers.length > 0) {
      setOrderCustomerMode('existing')
      setSelectedCustomerId(customers[0].id)
    } else {
      setOrderCustomerMode('new')
    }
    if (products.length > 0) {
      setSelectedProductId(products[0].id)
      setNewUnitPrice(String(products[0].price))
      if (cartLines.length === 0) {
        setCartLines([
          { productId: products[0].id, name: products[0].name, price: products[0].price, artwork: products[0].artwork, quantity: 1 },
        ])
      }
    }
    setNewQty('1')
    navigateTo('new-order')
  }

  function openOrderDetails(order: OrderItem) {
    setSelectedOrderId(order.id)
    setDraftStatus(order.status)
    setDraftDeliveryPerson(order.deliveryPerson ?? '')
    setDraftDeliveryStatus(order.deliveryStatus ?? 'Awaiting Dispatch')
    setOrderNoteDraft(order.notes ?? '')
    setShowNoteEditor(false)
    navigateTo('order-details')
  }

  async function handleMarkNotifRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
    if (isLiveDb) {
      dbMarkNotificationRead(id).catch(() => undefined)
    }
  }

  async function handleMarkAllNotifsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    if (isLiveDb) {
      await dbMarkAllNotificationsRead(business.id).catch(() => undefined)
    }
    notify('All notifications marked as read.')
  }

  async function handleDeleteNotif(id: string) {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
    if (isLiveDb) {
      try {
        await dbDeleteNotification(id)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not delete notification.')
        return
      }
    }
    notify('Notification deleted.')
  }

  async function handleClearReadNotifs() {
    setNotifications((prev) => prev.filter((n) => !n.isRead))
    if (isLiveDb) {
      await dbDeleteReadNotifications(business.id).catch(() => undefined)
    }
    notify('Cleared read notifications.')
  }

  async function handleUploadProductImage(file: File | null) {
    if (!file) return
    setUploadingImage(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const session = supabase ? (await supabase.auth.getSession()).data.session : null
      const headers: HeadersInit = session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : {}
      const res = await fetch('/api/uploads/image', { method: 'POST', headers, body: formData })
      const data = await res.json() as { url?: string; error?: string }
      if (!res.ok || !data.url) {
        notify(data.error || 'R2 bucket credentials pending — image upload activates once R2 is connected.')
      } else {
        setProdImageUrl(data.url)
        notify('Product image uploaded to Cloudflare R2.')
      }
    } catch {
      notify('Could not reach R2 upload endpoint.')
    } finally {
      setUploadingImage(false)
    }
  }

  async function handleExportCsv() {
    if (!checkLimitOrWarn('export')) return
    const headers = ['Order #', 'Customer', 'Phone', 'Source', 'Product', 'Total (UGX)', 'Paid (UGX)', 'Balance (UGX)', 'Payment Status', 'Order Status', 'Date']
    const rows = orders.map((o) => [
      o.id,
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.phone,
      o.source,
      `"${o.product.replace(/"/g, '""')}"`,
      o.amount,
      o.paidAmount,
      Math.max(0, o.amount - o.paidAmount),
      o.paymentStatus ?? computePaymentStatus(o.amount, o.paidAmount),
      o.status,
      `"${o.date}"`,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `strizh-orders-report-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify('CSV report exported.')
  }

  async function handleSwitchPlan(planCode: 'free' | 'starter' | 'business') {
    if (planCode === 'free') {
      if (isLiveDb && business.id !== 'local-biz') {
        try {
          await dbUpdateSubscriptionPlan(business.id, 'free')
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Unable to switch plan.')
          return
        }
      }
      setSubscription((prev) => ({ ...prev, planCode: 'free', planName: 'Free Plan', priceUgx: 0, monthlyOrderLimit: 20 }))
      setShowUpgradeModal(false)
      notify('Switched to Free Plan. Your historical records remain preserved.')
      return
    }
    // Paid plans require manual payment submission & backend verification (with eligible 48h temporary access)
    setShowUpgradeModal(false)
    setSection('subscription')
    notify(`Submit your ${PLANS[planCode].name} payment details below for verification & eligible 48-hour temporary access.`)
  }

  async function handleSubmitSupportTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supportSubject.trim() || !supportBody.trim()) return
    if (!isLiveDb || business.id === 'local-biz') {
      notify('Sign in with a live account to submit support tickets.')
      return
    }
    setSendingSupport(true)
    try {
      await createCustomerSupportTicket({
        businessId: business.id,
        subject: supportSubject.trim(),
        category: supportCategory,
        priority: supportPriority,
        body: supportBody.trim(),
      })
      setSupportSubject('')
      setSupportBody('')
      notify('Support request sent! STRIZH Support will respond shortly.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit support ticket.')
    } finally {
      setSendingSupport(false)
    }
  }

  function openCustomerDetails(customer: CustomerItem) {
    setSelectedCustomerDetailId(customer.id)
    setCustomerDetailTab('overview')
    navigateTo('customer-details')
  }

  function openRecordPayment(order: OrderItem) {
    setSelectedOrderId(order.id)
    const remaining = Math.max(0, order.amount - order.paidAmount)
    setPayAmount(String(remaining > 0 ? Math.min(50000, remaining) : 0))
    navigateTo('payments')
  }

  function handleSelectProductForOrder(productId: string) {
    setSelectedProductId(productId)
    const chosen = products.find((p) => p.id === productId)
    if (chosen) setNewUnitPrice(String(chosen.price))
  }

  function addProductToMobileCart() {
    const nextProd = products.find((p) => !cartLines.some((line) => line.productId === p.id)) ?? products[0]
    if (!nextProd) return
    setCartLines((prev) => {
      const exists = prev.find((line) => line.productId === nextProd.id)
      if (exists) {
        return prev.map((line) =>
          line.productId === nextProd.id ? { ...line, quantity: line.quantity + 1 } : line,
        )
      }
      return [
        ...prev,
        { productId: nextProd.id, name: nextProd.name, price: nextProd.price, artwork: nextProd.artwork, quantity: 1 },
      ]
    })
  }

  function adjustMobileCartQty(productId: string, delta: number) {
    setCartLines((prev) =>
      prev
        .map((line) =>
          line.productId === productId ? { ...line, quantity: Math.max(0, line.quantity + delta) } : line,
        )
        .filter((line) => line.quantity > 0),
    )
  }

  async function createOrderRecord(useMobileCart: boolean) {
    if (!checkLimitOrWarn('order')) return
    let customerId: string | undefined
    let customerName = ''
    let customerPhone = ''

    if (orderCustomerMode === 'existing' && customers.length > 0) {
      const found = customers.find((c) => c.id === selectedCustomerId) ?? customers[0]
      customerId = found.id
      customerName = found.name
      customerPhone = found.phone
    } else {
      customerName = newCustomerName.trim() || 'Walk-in Customer'
      customerPhone = newCustomerPhone.trim() || '+256 700 000000'
      if (isLiveDb && user) {
        try {
          const savedCust = await dbCreateCustomer(business.id, user.id, {
            name: customerName,
            phone: customerPhone,
            location: newLocation,
          })
          if (savedCust) {
            customerId = savedCust.id
            setCustomers((prev) => [savedCust, ...prev])
          }
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Failed to create customer.')
          return
        }
      } else {
        const localCust: CustomerItem = {
          id: `c-${Date.now()}`,
          name: customerName,
          phone: customerPhone,
          location: newLocation,
          totalSpent: useMobileCart ? mobileCartTotal : desktopOrderTotal,
          ordersCount: 1,
          lastOrder: 'Dec 25, 2026',
        }
        customerId = localCust.id
        setCustomers((prev) => [localCust, ...prev])
      }
    }

    let prodId: string | undefined
    let prodNameClean = 'Custom Item'
    let artwork: ProductItem['artwork'] = 'shoes'
    let qty = 1
    let unitPrice = 0

    if (useMobileCart && cartLines.length > 0) {
      const primary = cartLines[0]
      prodId = primary.productId
      prodNameClean = cartLines.length === 1 ? primary.name : `${primary.name} + ${cartLines.length - 1} more`
      artwork = primary.artwork
      qty = cartLines.reduce((sum, l) => sum + l.quantity, 0)
      unitPrice = Math.round(mobileCartTotal / Math.max(1, qty))
    } else {
      const chosenProd = products.find((p) => p.id === selectedProductId)
      prodId = chosenProd?.id
      prodNameClean = chosenProd?.name || customProductName.trim() || 'Custom Item'
      artwork = chosenProd?.artwork || 'shoes'
      qty = Math.max(1, Number(newQty) || 1)
      unitPrice = Math.max(0, Number(newUnitPrice.replace(/,/g, '')) || 0)
    }

    const locationFinal = deliveryMethod === 'Pickup' ? 'Pickup at Store' : newLocation

    if (isLiveDb && user) {
      try {
        const created = await dbCreateOrder(business.id, user.id, {
          customerId,
          customerName,
          customerPhone,
          source: newSource,
          deliveryType: deliveryMethod === 'Pickup' ? 'pickup' : 'delivery',
          location: locationFinal,
          productId: prodId,
          productName: prodNameClean,
          productArtwork: artwork,
          quantity: qty,
          unitPrice,
          discount: useMobileCart ? 0 : desktopOrderDiscount,
          deliveryFee: useMobileCart ? 0 : desktopOrderDeliveryFee,
          notes: newNotes.trim() || undefined,
        })
        if (created) {
          setOrders((prev) => [created, ...prev])
          setNotifications((prev) => [
            {
              id: `notif-${Date.now()}`,
              category: 'Orders',
              title: 'New Order Created',
              message: `${created.id} • ${created.customerName} (${formatUGX(created.amount)})`,
              isRead: false,
              createdAtLabel: 'Just now',
            },
            ...prev,
          ])
          setSelectedOrderId(created.id)
          setDraftStatus(created.status)
          notify(`Order ${created.id} saved to database.`)
          navigateTo('order-details')
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save order.')
      }
      return
    }

    const parts = customerName.split(/\s+/)
    const shortName = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : customerName
    const nextNumber = 25 + Math.max(0, orders.length - INITIAL_ORDERS.length)
    const total = useMobileCart ? mobileCartTotal : desktopOrderTotal
    const created: OrderItem = {
      id: `#ORD-00${nextNumber}`,
      customerId,
      customerName,
      customerShort: shortName,
      phone: customerPhone,
      source: newSource,
      deliveryType: deliveryMethod === 'Pickup' ? 'pickup' : 'delivery',
      deliveryStatus: 'Awaiting Dispatch',
      product: qty > 1 ? `${qty} × ${prodNameClean}` : prodNameClean,
      productArtwork: artwork,
      quantity: qty,
      unitPrice,
      subtotal: qty * unitPrice,
      discount: useMobileCart ? 0 : desktopOrderDiscount,
      deliveryFee: useMobileCart ? 0 : desktopOrderDeliveryFee,
      amount: total,
      paidAmount: 0,
      paymentStatus: 'Unpaid',
      status: 'Pending',
      date: 'Dec 25, 2026',
      location: locationFinal,
      notes: newNotes.trim() || undefined,
      statusHistory: [
        { id: `h-${Date.now()}`, previousStatus: null, newStatus: 'Pending', note: `Created via ${newSource}`, createdAt: 'Just now' },
      ],
    }
    setOrders((prev) => [created, ...prev])
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        category: 'Orders',
        title: 'New Order Created',
        message: `${created.id} • ${created.customerName} (${formatUGX(created.amount)})`,
        isRead: false,
        createdAtLabel: 'Just now',
      },
      ...prev,
    ])
    setSelectedOrderId(created.id)
    setDraftStatus(created.status)
    notify(`Order ${created.id} created successfully.`)
    navigateTo('order-details')
  }

  async function handleRecordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedOrder) return
    const paid = Math.max(0, Number(payAmount.replace(/,/g, '')) || 0)
    if (paid <= 0) {
      notify('Enter a valid payment amount.')
      return
    }

    if (isLiveDb && user && selectedOrder.dbId) {
      try {
        await dbRecordPayment(business.id, user.id, selectedOrder.dbId, {
          amount: paid,
          method: payMethod,
          transactionReference: payRef.trim() || undefined,
          date: payDate,
          notes: payNotes.trim() || undefined,
        })
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to record payment.')
        return
      }
    }

    const newPaymentEntry: PaymentRecord = {
      id: `pay-${Date.now()}`,
      orderId: selectedOrder.id,
      orderDbId: selectedOrder.dbId,
      customerName: selectedOrder.customerName,
      amount: paid,
      method: payMethod,
      transactionReference: payRef.trim() || undefined,
      date: payDate,
      notes: payNotes.trim() || undefined,
    }

    setOrders((prev) =>
      prev.map((item) =>
        item.id === selectedOrder.id
          ? {
              ...item,
              paidAmount: item.paidAmount + paid,
              paymentStatus: computePaymentStatus(item.amount, item.paidAmount + paid),
              notes: payNotes.trim() || item.notes,
            }
          : item,
      ),
    )
    setPayments((prev) => [newPaymentEntry, ...prev])
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        category: 'Payments',
        title: 'Payment Received',
        message: `${formatUGX(paid)} via ${payMethod} for ${selectedOrder.id}`,
        isRead: false,
        createdAtLabel: 'Just now',
      },
      ...prev,
    ])
    setPayRef('')
    setShowMobilePaymentForm(false)
    setReceiptPayment(newPaymentEntry)
    setShowInvoiceModal(true)
    notify(`Payment of ${formatUGX(paid)} recorded — receipt ready to print.`)
  }

  async function handleUpdateOrderStatus() {
    if (!selectedOrder) return
    if (isLiveDb && selectedOrder.dbId) {
      try {
        await dbUpdateOrderStatus(selectedOrder.dbId, draftStatus, draftDeliveryPerson, draftDeliveryStatus)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not update order status.')
        return
      }
    }
    setOrders((prev) =>
      prev.map((item) =>
        item.id === selectedOrder.id
          ? {
              ...item,
              status: draftStatus,
              deliveryPerson: draftDeliveryPerson.trim() || undefined,
              deliveryStatus: draftDeliveryStatus,
              statusHistory: [
                {
                  id: `h-${Date.now()}`,
                  previousStatus: item.status,
                  newStatus: draftStatus,
                  note: draftDeliveryPerson ? `Rider: ${draftDeliveryPerson}` : 'Status updated',
                  createdAt: 'Just now',
                },
                ...(item.statusHistory ?? []),
              ],
            }
          : item,
      ),
    )
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        category: draftStatus === 'Out for Delivery' || draftStatus === 'Delivered' ? 'Delivery' : 'Orders',
        title: `Order ${draftStatus}`,
        message: `${selectedOrder.id} updated to ${draftStatus}`,
        isRead: false,
        createdAtLabel: 'Just now',
      },
      ...prev,
    ])
    notify(`Order ${selectedOrder.id} updated to ${draftStatus}.`)
  }

  async function handleSaveOrderNote() {
    if (!selectedOrder) return
    if (isLiveDb && selectedOrder.dbId) {
      try {
        await dbUpdateOrderNotes(selectedOrder.dbId, orderNoteDraft.trim())
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not save order note.')
        return
      }
    }
    setOrders((prev) =>
      prev.map((item) =>
        item.id === selectedOrder.id ? { ...item, notes: orderNoteDraft.trim() || undefined } : item,
      ),
    )
    setShowNoteEditor(false)
    notify('Order note saved.')
  }

  function handleShareWhatsApp(orderTarget?: OrderItem, paymentTarget?: PaymentRecord | null) {
    const target = orderTarget ?? selectedOrder
    if (!target) return
    const balance = Math.max(0, target.amount - target.paidAmount)
    const activePay = paymentTarget ?? receiptPayment
    const text = activePay
      ? encodeURIComponent(
          `${business.name} — OFFICIAL PAYMENT RECEIPT\nOrder: ${target.id}\nCustomer: ${target.customerName}\nAmount Received: ${formatUGX(activePay.amount)}\nMethod: ${activePay.method}${activePay.transactionReference ? `\nRef: ${activePay.transactionReference}` : ''}\nTotal Paid: ${formatUGX(target.paidAmount)}\nBalance Due: ${formatUGX(balance)}\nThank you for your payment!`,
        )
      : encodeURIComponent(
          `${business.name} — Order ${target.id}\nCustomer: ${target.customerName}\nItems: ${target.product}\nTotal: ${formatUGX(target.amount)}\nPaid: ${formatUGX(target.paidAmount)}\nBalance: ${formatUGX(balance)}\nStatus: ${target.status}`,
        )
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  function openPaymentReceipt(entry: PaymentRecord) {
    const matchingOrder = orders.find((o) => o.id === entry.orderId || (entry.orderDbId && o.dbId === entry.orderDbId))
    if (matchingOrder) setSelectedOrderId(matchingOrder.id)
    setReceiptPayment(entry)
    setShowInvoiceModal(true)
  }

  function toggleAcceptedPaymentMethod(method: string) {
    setBusiness((b) => {
      const exists = b.acceptedPaymentMethods.includes(method)
      const next = exists
        ? b.acceptedPaymentMethods.filter((m) => m !== method)
        : [...b.acceptedPaymentMethods, method]
      return { ...b, acceptedPaymentMethods: next.length > 0 ? next : [method] }
    })
  }

  async function handleChangeAccountPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newAcctPassword.length < 8) {
      notify('New password must be at least 8 characters.')
      return
    }
    if (newAcctPassword !== confirmAcctPassword) {
      notify('Passwords do not match.')
      return
    }
    if (!supabase || !user) {
      notify('Sign in with a live account to update your password.')
      return
    }
    setUpdatingPassword(true)
    const { error } = await supabase.auth.updateUser({ password: newAcctPassword })
    setUpdatingPassword(false)
    if (error) notify(error.message)
    else {
      setNewAcctPassword('')
      setConfirmAcctPassword('')
      notify('Your account password has been updated securely.')
    }
  }

  async function handleAddCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!custName.trim()) return
    if (!checkLimitOrWarn('customer')) return

    if (isLiveDb && user) {
      try {
        const created = await dbCreateCustomer(business.id, user.id, {
          name: custName.trim(),
          phone: custPhone.trim() || '+256 700 000000',
          email: custEmail.trim() || undefined,
          location: custLocation.trim() || 'Kampala',
        })
        if (created) setCustomers((prev) => [created, ...prev.filter((c) => c.id !== created.id)])
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save customer.')
        return
      }
    } else {
      setCustomers((prev) => [
        {
          id: `c-${Date.now()}`,
          name: custName.trim(),
          phone: custPhone.trim() || '+256 700 000000',
          email: custEmail.trim() || undefined,
          location: custLocation.trim() || 'Kampala',
          totalSpent: 0,
          ordersCount: 0,
          lastOrder: 'Dec 25, 2026',
        },
        ...prev,
      ])
    }
    setCustName('')
    setCustPhone('')
    setCustEmail('')
    setShowCustomerModal(false)
    notify('Customer saved.')
  }

  function openAddProductModal() {
    if (!checkLimitOrWarn('product')) return
    setEditingProductId(null)
    setProdName('')
    setProdDesc('')
    setProdSku('')
    setProdPrice('')
    setProdStock('50')
    setProdStatus('Active')
    setProdArtwork('shoes')
    setProdImageUrl('')
    setShowProductModal(true)
  }

  function openEditProductModal(product: ProductItem) {
    setEditingProductId(product.id)
    setProdName(product.name)
    setProdDesc(product.description ?? '')
    setProdSku(product.sku ?? '')
    setProdPrice(String(product.price))
    setProdStock(String(product.stock))
    setProdStatus(product.status)
    setProdArtwork(product.artwork)
    setProdImageUrl(product.imageUrl ?? '')
    setShowProductModal(true)
  }

  async function handleSaveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanName = prodName.trim()
    const price = Math.max(0, Number(prodPrice.replace(/,/g, '')) || 0)
    const stock = Math.max(0, Number(prodStock) || 0)
    if (!cleanName) return

    const payload = {
      name: cleanName,
      description: prodDesc.trim() || undefined,
      sku: prodSku.trim() || undefined,
      price,
      stock,
      artwork: prodArtwork,
      imageUrl: prodImageUrl.trim() || undefined,
      status: prodStatus,
    }

    if (editingProductId) {
      if (isLiveDb) {
        try {
          await dbUpdateProduct(editingProductId, payload)
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Could not update product.')
          return
        }
      }
      setProducts((prev) =>
        prev.map((item) => (item.id === editingProductId ? { ...item, ...payload } : item)),
      )
      notify(`Updated ${cleanName}.`)
    } else {
      if (isLiveDb && user) {
        try {
          const created = await dbCreateProduct(business.id, user.id, payload)
          if (created) setProducts((prev) => [created, ...prev])
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Could not add product.')
          return
        }
      } else {
        setProducts((prev) => [{ id: `p-${Date.now()}`, ...payload }, ...prev])
      }
      notify(`Added ${cleanName} to catalogue.`)
    }
    setShowProductModal(false)
  }

  async function handleDeleteProduct(product: ProductItem) {
    if (isLiveDb) {
      try {
        await dbDeleteProduct(product.id)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not delete product.')
        return
      }
    }
    setProducts((prev) => prev.filter((item) => item.id !== product.id))
    notify(`Removed ${product.name}.`)
  }

  async function handleSaveBusinessSettings(event?: FormEvent) {
    event?.preventDefault()
    if (isLiveDb) {
      try {
        await dbUpdateBusinessProfile(business.id, business)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not save settings.')
        return
      }
    }
    notify('Business settings saved.')
  }

  async function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!inviteName.trim() || !inviteEmail.trim()) return
    if (!checkLimitOrWarn('team')) return
    if (isLiveDb && user) {
      try {
        const added = await dbInviteTeamMember(business.id, user.id, {
          fullName: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
        })
        if (added) setTeam((prev) => [...prev, added])
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not invite team member.')
        return
      }
    } else {
      setTeam((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, fullName: inviteName.trim(), email: inviteEmail.trim(), role: inviteRole, status: 'Invited' },
      ])
    }
    setInviteName('')
    setInviteEmail('')
    notify('Team invitation added.')
  }

  async function handleRemoveMember(id: string) {
    if (isLiveDb) {
      try {
        await dbRemoveTeamMember(id)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not remove member.')
        return
      }
    }
    setTeam((prev) => prev.filter((m) => m.id !== id))
    notify('Team member removed.')
  }

  const activeNavKey =
    section === 'new-order' || section === 'order-details'
      ? 'orders'
      : section === 'customer-details'
        ? 'customers'
        : section === 'subscription' || section === 'notifications'
          ? 'settings'
          : section

  const navItems: { key: DashboardSection; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Dashboard', icon: <NavDashboardIcon /> },
    { key: 'orders', label: 'Orders', icon: <NavOrdersIcon /> },
    { key: 'customers', label: 'Customers', icon: <NavCustomersIcon /> },
    { key: 'payments', label: 'Payments', icon: <NavPaymentsIcon /> },
    { key: 'products', label: 'Products', icon: <NavProductsIcon /> },
    { key: 'reports', label: 'Reports', icon: <NavReportsIcon /> },
    { key: 'settings', label: 'Settings', icon: <NavSettingsIcon /> },
  ]

  const activeBars = SALES_BARS_BY_PERIOD[salesPeriod] ?? SALES_BARS_BY_PERIOD['This Month']
  const activeReport = REPORT_POINTS_BY_RANGE[reportRange] ?? REPORT_POINTS_BY_RANGE['Last 30 Days']

  const chartWidth = 420
  const chartHeight = 152
  const maxVal = 1500
  const reportCoords = activeReport.points.map((val, idx) => {
    const x = 14 + (idx / (activeReport.points.length - 1)) * (chartWidth - 28)
    const y = chartHeight - 14 - (val / maxVal) * (chartHeight - 28)
    return { x, y, val }
  })
  const linePath = reportCoords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${reportCoords[reportCoords.length - 1].x.toFixed(1)} ${chartHeight - 12} L ${reportCoords[0].x.toFixed(1)} ${chartHeight - 12} Z`

  const paidPercent = selectedOrder && selectedOrder.amount > 0
    ? Math.min(100, Number(((selectedOrder.paidAmount / selectedOrder.amount) * 100).toFixed(2)))
    : 0

  const mobileHeaderConfig = (() => {
    switch (section) {
      case 'overview':
        return { mode: 'brand' as const, title: 'STRIZH Orders', subtitle: '' }
      case 'orders':
        return { mode: 'title' as const, title: 'Orders', subtitle: 'Manage all customer orders' }
      case 'new-order':
        return { mode: 'back' as const, title: 'Create Order', backTo: 'orders' as DashboardSection }
      case 'order-details':
        return { mode: 'back' as const, title: `Order ${selectedOrder?.id ?? ''}`, backTo: 'orders' as DashboardSection }
      case 'customers':
        return { mode: 'title' as const, title: 'Customers', subtitle: 'Customer directory & history' }
      case 'customer-details':
        return { mode: 'back' as const, title: 'Customer Details', backTo: 'customers' as DashboardSection }
      case 'products':
        return { mode: 'menu' as const, title: 'Products', subtitle: '' }
      case 'payments':
        return { mode: 'menu' as const, title: 'Payments', subtitle: 'Track and record payments' }
      case 'reports':
        return { mode: 'back' as const, title: 'Reports', subtitle: 'Business insights and analytics', backTo: 'overview' as DashboardSection }
      case 'settings':
        return { mode: 'back' as const, title: 'Settings', backTo: 'overview' as DashboardSection }
      case 'subscription':
        return { mode: 'back' as const, title: 'Subscription', backTo: 'settings' as DashboardSection }
      case 'notifications':
        return { mode: 'back' as const, title: 'Notifications', backTo: 'overview' as DashboardSection }
    }
  })()

  if (legalDoc) {
    return <LegalPage doc={legalDoc} onChangeDoc={setLegalDoc} onBack={() => setLegalDoc(null)} embedded />
  }

  return (
    <div className={`dash-shell ${sidebarCollapsed ? 'dash-shell--collapsed' : ''}`}>
      {sidebarOpen && <div className="dash-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}

      {/* ==================== LEFT NAVY SIDEBAR / MOBILE DRAWER ==================== */}
      <aside className={`dash-sidebar ${sidebarOpen ? 'dash-sidebar--open' : ''}`} aria-label="Main navigation">
        <div className="dash-sidebar-brand">
          <StrizhLogoMark className="dash-brand-logo" />
          <div className="dash-brand-text">
            <span className="dash-brand-top">STRIZH</span>
            <span className="dash-brand-bottom">Orders</span>
          </div>
        </div>

        {/* Mobile Drawer Owner Profile Card (matches bottom-left of mobile reference) */}
        <div className="drawer-owner-card">
          <span className="drawer-owner-avatar">{userLetter}</span>
          <div>
            <strong>{business.name}</strong>
            <span>Business Owner</span>
          </div>
        </div>

        <nav className="dash-nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`dash-nav-item ${activeNavKey === item.key ? 'dash-nav-item--active' : ''}`}
              onClick={() => navigateTo(item.key)}
            >
              <span className="dash-nav-icon">{item.icon}</span>
              <span className="dash-nav-label">{item.label}</span>
            </button>
          ))}
          <button
            type="button"
            className={`dash-nav-item dash-nav-item--mobile-only ${section === 'subscription' ? 'dash-nav-item--active' : ''}`}
            onClick={() => navigateTo('subscription')}
          >
            <span className="dash-nav-icon"><CrownIcon /></span>
            <span className="dash-nav-label">Subscription</span>
          </button>
          <button
            type="button"
            className="dash-nav-item dash-nav-item--mobile-only"
            onClick={() => {
              setSidebarOpen(false)
              setLegalDoc('terms')
            }}
          >
            <span className="dash-nav-icon"><InvoiceIcon /></span>
            <span className="dash-nav-label">Terms &amp; Privacy</span>
          </button>
        </nav>

        <div className="dash-sidebar-footer">
          <button type="button" className="dash-upgrade-btn" onClick={() => navigateTo('subscription')}>
            <CrownIcon />
            <span>Upgrade Plan</span>
          </button>
          <button type="button" className="dash-drawer-logout" onClick={onSignOut}>
            Log Out
          </button>
        </div>
      </aside>

      {/* ==================== MAIN WORKSPACE ==================== */}
      <div className="dash-main">
        {/* Desktop White Topbar */}
        <header className="dash-topbar dash-topbar--desktop">
          <div className="dash-topbar-left">
            <button
              type="button"
              className="dash-icon-btn"
              aria-label="Toggle sidebar"
              onClick={() => setSidebarCollapsed((col) => !col)}
            >
              <MenuIcon />
            </button>
          </div>

          <div className="dash-topbar-right">
            {business.isActive && (
              <span className="dash-status-pill">
                <span className="dash-status-dot" />
                {syncing ? 'Syncing…' : isLiveDb ? 'Live • Active' : 'Business Active'}
              </span>
            )}

            <button
              type="button"
              className="dash-icon-btn dash-bell-btn"
              aria-label="Notifications"
              onClick={() => navigateTo('notifications')}
            >
              <BellIcon />
              {unreadNotifCount > 0 && <span className="dash-bell-count">{unreadNotifCount}</span>}
            </button>

            <div className="dash-avatar-wrap">
              <button
                type="button"
                className="dash-avatar-btn"
                aria-label="Account menu"
                onClick={() => setShowProfileMenu((open) => !open)}
              >
                {userLetter}
              </button>

              {showProfileMenu && (
                <div className="dash-profile-dropdown">
                  <div className="dash-profile-meta">
                    <strong>{business.name}</strong>
                    <span>{user?.email ?? business.email}</span>
                  </div>
                  <button type="button" onClick={() => navigateTo('settings')}>
                    Settings &amp; Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false)
                      setLegalDoc('terms')
                    }}
                  >
                    Terms &amp; Privacy Policy
                  </button>
                  <button type="button" className="danger-item" onClick={onSignOut}>
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Deep Navy App Header (Matches Uploaded Mobile UI Sheet) */}
        <header className="mobile-app-header">
          {mobileHeaderConfig.mode === 'brand' ? (
            <div className="mah-row">
              <div className="mah-brand-lockup" onClick={() => setSidebarOpen(true)}>
                <StrizhLogoMark className="mah-logo" />
                <div className="mah-brand-text">
                  <span className="mah-top">STRIZH</span>
                  <span className="mah-bottom">Orders</span>
                </div>
              </div>
              <div className="mah-right-actions">
                <button
                  type="button"
                  className="mah-icon-btn"
                  aria-label="Notifications"
                  onClick={() => navigateTo('notifications')}
                >
                  <BellIcon />
                  {unreadNotifCount > 0 && <span className="mah-dot" />}
                </button>
                <button
                  type="button"
                  className="mah-avatar-btn"
                  aria-label="Open menu"
                  onClick={() => setSidebarOpen(true)}
                >
                  {userLetter}
                </button>
              </div>
            </div>
          ) : (
            <div className="mah-row">
              <div className="mah-left-group">
                {mobileHeaderConfig.mode === 'back' && (
                  <button
                    type="button"
                    className="mah-icon-btn"
                    aria-label="Back"
                    onClick={() => {
                      if (section === 'settings' && mobileSettingsDetail !== 'list') {
                        setMobileSettingsDetail('list')
                      } else {
                        navigateTo(mobileHeaderConfig.backTo ?? 'overview')
                      }
                    }}
                  >
                    <ArrowLeftIcon />
                  </button>
                )}
                {mobileHeaderConfig.mode === 'menu' && (
                  <button
                    type="button"
                    className="mah-icon-btn"
                    aria-label="Open navigation"
                    onClick={() => setSidebarOpen(true)}
                  >
                    <MenuIcon />
                  </button>
                )}
                <div className="mah-title-stack">
                  <h1>{mobileHeaderConfig.title}</h1>
                  {mobileHeaderConfig.subtitle && <p>{mobileHeaderConfig.subtitle}</p>}
                </div>
              </div>

              <div className="mah-right-actions">
                {section === 'orders' && (
                  <button type="button" className="mah-filter-blue-btn" onClick={openNewOrderForm} aria-label="Create New Order" title="Create New Order">
                    <SlidersFilterIcon />
                  </button>
                )}
                {section === 'products' && (
                  <button type="button" className="mah-icon-btn" onClick={openAddProductModal} aria-label="Add Product">
                    <EditIcon />
                  </button>
                )}
                {section === 'customer-details' && (
                  <button type="button" className="mah-icon-btn" onClick={() => setShowCustomerModal(true)} aria-label="Edit Customer">
                    <EditIcon />
                  </button>
                )}
                {section === 'new-order' && (
                  <span className="mah-icon-btn" aria-hidden="true">
                    <CartKpiIcon />
                  </span>
                )}
                {section === 'customers' && (
                  <button type="button" className="mah-pill-btn" onClick={() => setShowCustomerModal(true)}>
                    + Add
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Main Content Viewport */}
        <main className={`dash-content dash-content--${section}`}>
          {toast && (
            <div className="dash-toast" role="status">
              {toast}
            </div>
          )}

          {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
          {section === 'overview' && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              {/* Mobile-Only Business Strip & Dark Total Sales Hero Card */}
              <div className="mobile-only-block mobile-home-stack">
                <div className="mobile-biz-strip">
                  <span className="mobile-biz-avatar">{userLetter}</span>
                  <div>
                    <strong>{business.name}</strong>
                    <span className="dash-status-pill dash-status-pill--sm">Business Active</span>
                  </div>
                </div>

                <div className="mobile-hero-sales-card">
                  <div>
                    <span className="mhs-label">Total Sales</span>
                    <strong className="mhs-value">{formatUGX(isLiveDb && revenueTotal > 0 ? revenueTotal : 2850000)}</strong>
                    <span className="mhs-trend">↑ +20%</span>
                  </div>
                  <div className="mhs-mini-bars" aria-hidden="true">
                    <span style={{ height: '38%' }} />
                    <span style={{ height: '58%' }} />
                    <span style={{ height: '78%' }} />
                    <span style={{ height: '100%' }} />
                  </div>
                </div>

                <div className="mobile-kpi-2x2">
                  <article className="kpi-card kpi-card--compact" onClick={() => navigateTo('orders')}>
                    <span className="kpi-icon kpi-icon--blue"><CartKpiIcon /></span>
                    <span className="kpi-label">Total Orders</span>
                    <strong className="kpi-value">{isLiveDb ? orders.length : 96}</strong>
                    <span className="kpi-trend kpi-trend--up">↑ +15%</span>
                  </article>

                  <article className="kpi-card kpi-card--compact" onClick={() => navigateTo('orders')}>
                    <span className="kpi-icon kpi-icon--amber"><ClockKpiIcon /></span>
                    <span className="kpi-label">Pending</span>
                    <strong className="kpi-value">{pendingOrdersCount}</strong>
                    <span className="kpi-trend kpi-trend--down">↓ -2%</span>
                  </article>

                  <article className="kpi-card kpi-card--compact" onClick={() => navigateTo('customers')}>
                    <span className="kpi-icon kpi-icon--purple"><NavCustomersIcon /></span>
                    <span className="kpi-label">Customers</span>
                    <strong className="kpi-value">{isLiveDb ? customers.length : 42}</strong>
                    <span className="kpi-trend kpi-trend--up">↑ +18%</span>
                  </article>

                  <article className="kpi-card kpi-card--compact" onClick={() => navigateTo('payments')}>
                    <span className="kpi-icon kpi-icon--blue"><NavPaymentsIcon /></span>
                    <span className="kpi-label">Balance</span>
                    <strong className="kpi-value kpi-value--sm">{formatUGX(totalBalanceDue)}</strong>
                  </article>
                </div>

                <div className="mobile-section-head">
                  <h2>Recent Orders</h2>
                  <button type="button" className="dash-link-btn" onClick={() => navigateTo('orders')}>
                    View All →
                  </button>
                </div>

                <div className="mobile-order-cards">
                  {orders.slice(0, 2).map((order) => (
                    <button
                      type="button"
                      key={order.id}
                      className="mobile-order-card"
                      onClick={() => openOrderDetails(order)}
                    >
                      <div className="moc-top">
                        <strong>{order.id}</strong>
                        <span className="moc-date">{order.date}</span>
                        <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
                          {order.status}
                        </span>
                      </div>
                      <div className="moc-bottom">
                        <strong className="moc-price">{formatUGX(order.amount)}</strong>
                        <span className="moc-sub">{order.customerName}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Desktop Overview — Fits 100% inside 100dvh with ZERO Scroll */}
              <div className="desktop-only-flex">
                <div className="dash-page-head">
                  <div>
                    <h1>Dashboard</h1>
                    <p>Here&apos;s what&apos;s happening with your business today.</p>
                  </div>
                  <button type="button" className="dash-blue-btn" onClick={openNewOrderForm}>
                    + New Order
                  </button>
                </div>

                <div className="kpi-grid kpi-grid--4">
                  <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--blue"><CartKpiIcon /></span>
                    <span className="kpi-label">Total Orders</span>
                    <strong className="kpi-value">{totalOrdersCount}</strong>
                    <span className="kpi-trend kpi-trend--up">↑ +12%</span>
                  </article>

                  <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--green"><RevenueKpiIcon /></span>
                    <span className="kpi-label">Revenue</span>
                    <strong className="kpi-value">{formatUGX(revenueTotal)}</strong>
                    <span className="kpi-trend kpi-trend--up">↑ +19%</span>
                  </article>

                  <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--amber"><ClockKpiIcon /></span>
                    <span className="kpi-label">Pending Orders</span>
                    <strong className="kpi-value">{pendingOrdersCount}</strong>
                    <span className="kpi-trend kpi-trend--down">↓ -2%</span>
                  </article>

                  <article className="kpi-card">
                    <span className="kpi-icon kpi-icon--purple"><NavCustomersIcon /></span>
                    <span className="kpi-label">Customers</span>
                    <strong className="kpi-value">{customersTotalCount}</strong>
                    <span className="kpi-trend kpi-trend--up">↑ +10%</span>
                  </article>
                </div>

                <div className="overview-lower-grid">
                  <section className="dash-card dash-card--stretch">
                    <div className="dash-card-head">
                      <h2>Sales Overview</h2>
                      <select
                        className="dash-select-sm"
                        value={salesPeriod}
                        onChange={(event) => setSalesPeriod(event.target.value)}
                        aria-label="Sales overview timeframe"
                      >
                        <option>This Month</option>
                        <option>Last 30 Days</option>
                        <option>This Quarter</option>
                      </select>
                    </div>

                    <div className="bar-chart-wrap">
                      <div className="bar-chart-yaxis">
                        <span>750k</span>
                        <span>500k</span>
                        <span>250k</span>
                        <span>0</span>
                      </div>
                      <div className="bar-chart-plot">
                        <div className="bar-chart-gridlines" aria-hidden="true">
                          <span /><span /><span /><span />
                        </div>
                        <div className="bar-groups">
                          {activeBars.map((week) => (
                            <div className="bar-group" key={week.label}>
                              <div className="bar-pair">
                                {week.secondary > 0 && (
                                  <div
                                    className="bar-col bar-col--secondary"
                                    style={{ height: `${Math.round((week.secondary / 750) * 100)}%` }}
                                    title={`${week.label}: UGX ${week.secondary}k`}
                                  />
                                )}
                                <div
                                  className="bar-col bar-col--primary"
                                  style={{ height: `${Math.round((week.primary / 750) * 100)}%` }}
                                  title={`${week.label}: UGX ${week.primary}k`}
                                />
                              </div>
                              <span className="bar-xlabel">{week.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="dash-card dash-card--stretch">
                    <div className="dash-card-head">
                      <h2>Recent Orders</h2>
                      <button type="button" className="dash-link-btn" onClick={() => navigateTo('orders')}>
                        View All →
                      </button>
                    </div>

                    <div className="recent-orders-list">
                      {orders.slice(0, 4).map((order) => (
                        <button
                          type="button"
                          key={order.id}
                          className="recent-order-row"
                          onClick={() => openOrderDetails(order)}
                        >
                          <span className="ro-id">{order.id}</span>
                          <span className="ro-customer">{order.customerShort}</span>
                          <span className="ro-amount">{formatUGX(order.amount)}</span>
                          <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
                            {order.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. ORDERS ==================== */}
          {section === 'orders' && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              <div className="dash-page-head desktop-only-flex-row">
                <div>
                  <h1>Orders</h1>
                  <p>Manage all customer orders</p>
                </div>
                <button type="button" className="dash-blue-btn" onClick={openNewOrderForm}>
                  + New Order
                </button>
              </div>

              {/* Mobile Orders UI (Search + Filter Pills + Cards) */}
              <div className="mobile-only-block mobile-list-stack">
                <label className="dash-search-wrap mobile-search-box">
                  <SearchIcon />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(event) => setOrderSearch(event.target.value)}
                    placeholder="Search orders..."
                  />
                </label>

                <div className="mobile-chip-row">
                  {(['All', 'Pending', 'Confirmed', 'Processing', 'Delivered'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={`mobile-chip ${orderStatusFilter === status ? 'mobile-chip--active' : ''}`}
                      onClick={() => setOrderStatusFilter(status)}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <div className="mobile-order-cards">
                  {filteredOrders.map((order) => (
                    <button
                      type="button"
                      key={order.id}
                      className="mobile-order-card"
                      onClick={() => openOrderDetails(order)}
                    >
                      <div className="moc-row-split">
                        <div className="moc-left">
                          <strong>{order.id}</strong>
                          <span className="moc-sub">{order.customerName}</span>
                          <strong className="moc-price">{formatUGX(order.amount)}</strong>
                        </div>
                        <div className="moc-right">
                          <div className="moc-badge-chevron">
                            <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
                              {order.status}
                            </span>
                            <span className="moc-chev">›</span>
                          </div>
                          <span className="moc-date">{order.date}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Desktop Orders Table */}
              <div className="dash-card dash-table-card desktop-only-block">
                <div className="dash-filter-bar">
                  <label className="dash-search-wrap">
                    <SearchIcon />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(event) => setOrderSearch(event.target.value)}
                      placeholder="Search orders..."
                      aria-label="Search orders"
                    />
                  </label>

                  <select
                    className="dash-select"
                    value={orderStatusFilter}
                    onChange={(event) => setOrderStatusFilter(event.target.value as 'All' | OrderStatus)}
                    aria-label="Filter by status"
                  >
                    <option value="All">All Statuses</option>
                    {ALL_ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

                <div className="dash-table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Customer</th>
                        <th>Product</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th className="th-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.id} onClick={() => openOrderDetails(order)}>
                          <td className="td-strong">{order.id}</td>
                          <td>{order.customerShort}</td>
                          <td>{order.product}</td>
                          <td className="td-strong">{formatUGX(order.amount)}</td>
                          <td>
                            <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
                              {order.status}
                            </span>
                          </td>
                          <td className="td-muted">{order.date}</td>
                          <td className="td-right" onClick={(event) => event.stopPropagation()}>
                            <button
                              type="button"
                              className="icon-act-btn icon-act-btn--edit"
                              title="View & manage order"
                              onClick={() => openOrderDetails(order)}
                            >
                              <EditIcon />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="dash-table-footer">
                  <span>Showing 1–{filteredOrders.length} of {totalOrdersCount} orders</span>
                  <div className="dash-pagination">
                    {[1, 2, 3].map((num) => (
                      <button
                        key={num}
                        type="button"
                        className={`page-btn ${ordersPage === num ? 'page-btn--active' : ''}`}
                        onClick={() => setOrdersPage(num)}
                      >
                        {num}
                      </button>
                    ))}
                    <button type="button" className="page-btn" onClick={() => setOrdersPage((p) => (p < 3 ? p + 1 : 1))}>
                      →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. CREATE ORDER ==================== */}
          {section === 'new-order' && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              {/* Mobile Create Order (Matches Screen 3 of Mobile Sheet!) */}
              <form
                className="mobile-only-block mobile-create-order"
                onSubmit={(e) => {
                  e.preventDefault()
                  createOrderRecord(true)
                }}
              >
                <div className="mco-section">
                  <span className="mco-label">Customer</span>
                  {orderCustomerMode === 'existing' && customers.length > 0 ? (
                    <div className="mco-customer-card">
                      <span className="customer-circle-avatar">
                        {getInitials((customers.find((c) => c.id === selectedCustomerId) ?? customers[0]).name)}
                      </span>
                      <div className="mco-customer-info">
                        <strong>{(customers.find((c) => c.id === selectedCustomerId) ?? customers[0]).name}</strong>
                        <span>{(customers.find((c) => c.id === selectedCustomerId) ?? customers[0]).phone}</span>
                      </div>
                      <button
                        type="button"
                        className="mco-clear-btn"
                        aria-label="Switch or add customer"
                        onClick={() => setOrderCustomerMode('new')}
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div className="mco-new-cust-box">
                      <input
                        type="text"
                        required
                        placeholder="Customer full name"
                        value={newCustomerName}
                        onChange={(e) => setNewCustomerName(e.target.value)}
                      />
                      <input
                        type="tel"
                        required
                        placeholder="+256 700 123456"
                        value={newCustomerPhone}
                        onChange={(e) => setNewCustomerPhone(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                <div className="mco-section">
                  <div className="mco-row-head">
                    <span className="mco-label">Products</span>
                    <button type="button" className="dash-link-btn" onClick={addProductToMobileCart}>
                      + Add Product
                    </button>
                  </div>

                  <div className="mco-cart-list">
                    {cartLines.map((line) => (
                      <div className="mco-cart-row" key={line.productId}>
                        <div className="table-product-thumb">
                          <ProductArtwork kind={line.artwork} />
                        </div>
                        <div className="mco-cart-meta">
                          <strong>{line.name}</strong>
                          <span>{formatUGX(line.price)}</span>
                        </div>
                        <div className="mco-stepper">
                          <button type="button" onClick={() => adjustMobileCartQty(line.productId, -1)}>−</button>
                          <span>{line.quantity}</span>
                          <button type="button" onClick={() => adjustMobileCartQty(line.productId, 1)}>+</button>
                        </div>
                        <button
                          type="button"
                          className="mco-trash-btn"
                          aria-label={`Remove ${line.name}`}
                          onClick={() => adjustMobileCartQty(line.productId, -line.quantity)}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mco-section">
                  <span className="mco-label">Order Source</span>
                  <div className="mco-source-circles">
                    {(['WhatsApp', 'Instagram', 'TikTok', 'Other'] as OrderSource[]).map((src) => (
                      <button
                        key={src}
                        type="button"
                        className={`mco-src-btn mco-src-btn--${src.toLowerCase()} ${newSource === src ? 'mco-src-btn--active' : ''}`}
                        onClick={() => setNewSource(src)}
                        title={src}
                        aria-label={src}
                      >
                        {src === 'WhatsApp' ? (
                          <WhatsAppCircleIcon />
                        ) : src === 'Instagram' ? (
                          <InstagramCircleIcon />
                        ) : src === 'TikTok' ? (
                          <TikTokCircleIcon />
                        ) : (
                          <span>Other</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mco-section">
                  <span className="mco-label">Delivery</span>
                  <div className="mco-delivery-pills">
                    <button
                      type="button"
                      className={`mco-pill ${deliveryMethod === 'Delivery' ? 'mco-pill--active' : ''}`}
                      onClick={() => setDeliveryMethod('Delivery')}
                    >
                      Delivery
                    </button>
                    <button
                      type="button"
                      className={`mco-pill ${deliveryMethod === 'Pickup' ? 'mco-pill--active' : ''}`}
                      onClick={() => setDeliveryMethod('Pickup')}
                    >
                      Pickup
                    </button>
                  </div>
                  {deliveryMethod === 'Delivery' && (
                    <div className="mco-addr-group">
                      <label className="mco-addr-label" htmlFor="mco-address-field">Delivery Address</label>
                      <div className="mco-address-wrap">
                        <input
                          id="mco-address-field"
                          className="mco-address-input"
                          type="text"
                          value={newLocation}
                          onChange={(e) => setNewLocation(e.target.value)}
                          placeholder="Kampala, Uganda"
                        />
                        <span className="moc-chev">›</span>
                      </div>
                    </div>
                  )}
                </div>

                <button type="submit" className="mobile-green-cta">
                  Create Order →
                </button>
              </form>

              {/* Desktop Create Order */}
              <div className="desktop-only-flex">
                <button type="button" className="dash-back-link" onClick={() => navigateTo('orders')}>
                  <ArrowLeftIcon />
                  <span>Back to Orders</span>
                </button>

                <div className="dash-page-head">
                  <div>
                    <h1>New Order</h1>
                    <p>Add a new customer order</p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    createOrderRecord(false)
                  }}
                  className="dash-card new-order-panel"
                >
                  <div className="new-order-grid">
                    <div className="new-order-col">
                      <div className="dash-field">
                        <div className="field-label-row">
                          <label htmlFor="ord-customer-select">Customer</label>
                          <button
                            type="button"
                            className="dash-link-btn"
                            onClick={() => setOrderCustomerMode((m) => (m === 'existing' ? 'new' : 'existing'))}
                          >
                            {orderCustomerMode === 'existing' ? '+ New Customer' : 'Select Existing'}
                          </button>
                        </div>

                        {orderCustomerMode === 'existing' && customers.length > 0 ? (
                          <select
                            id="ord-customer-select"
                            value={selectedCustomerId}
                            onChange={(event) => setSelectedCustomerId(event.target.value)}
                          >
                            {customers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.phone})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="inline-two-inputs">
                            <input
                              type="text"
                              required
                              placeholder="Customer Full Name"
                              value={newCustomerName}
                              onChange={(event) => setNewCustomerName(event.target.value)}
                            />
                            <input
                              type="tel"
                              required
                              placeholder="+256 700 123456"
                              value={newCustomerPhone}
                              onChange={(event) => setNewCustomerPhone(event.target.value)}
                            />
                          </div>
                        )}
                      </div>

                      <div className="dash-field">
                        <label htmlFor="ord-product-select">Product</label>
                        {products.length > 0 ? (
                          <select
                            id="ord-product-select"
                            value={selectedProductId}
                            onChange={(event) => handleSelectProductForOrder(event.target.value)}
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} — {formatUGX(p.price)} ({p.stock} in stock)
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id="ord-product-select"
                            type="text"
                            required
                            placeholder="Product name"
                            value={customProductName}
                            onChange={(event) => setCustomProductName(event.target.value)}
                          />
                        )}
                      </div>

                      <div className="inline-two-inputs">
                        <div className="dash-field">
                          <label htmlFor="ord-qty">Quantity</label>
                          <input
                            id="ord-qty"
                            type="number"
                            min={1}
                            required
                            value={newQty}
                            onChange={(event) => setNewQty(event.target.value)}
                          />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="ord-price">Unit Price (UGX)</label>
                          <input
                            id="ord-price"
                            type="text"
                            inputMode="numeric"
                            required
                            value={newUnitPrice}
                            onChange={(event) => setNewUnitPrice(event.target.value)}
                          />
                        </div>
                      </div>

                      <div className="inline-two-inputs">
                        <div className="dash-field">
                          <label htmlFor="ord-discount">Discount (UGX)</label>
                          <input
                            id="ord-discount"
                            type="text"
                            inputMode="numeric"
                            value={newDiscount}
                            onChange={(event) => setNewDiscount(event.target.value)}
                          />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="ord-deliv-fee">Delivery Fee (UGX)</label>
                          <input
                            id="ord-deliv-fee"
                            type="text"
                            inputMode="numeric"
                            disabled={deliveryMethod === 'Pickup'}
                            value={deliveryMethod === 'Pickup' ? '0' : newDeliveryFee}
                            onChange={(event) => setNewDeliveryFee(event.target.value)}
                          />
                        </div>
                      </div>

                      <div className="dash-field">
                        <label>Total Amount (Subtotal {formatUGX(desktopOrderSubtotal)})</label>
                        <div className="total-readonly-box">{formatUGX(desktopOrderTotal)}</div>
                      </div>
                    </div>

                    <div className="new-order-col">
                      <div className="dash-field">
                        <label>Order Source</label>
                        <div className="source-radio-grid" role="radiogroup" aria-label="Order Source">
                          {ALL_ORDER_SOURCES.map((src) => (
                            <label
                              key={src}
                              className={`source-radio-item ${newSource === src ? 'source-radio-item--active' : ''}`}
                            >
                              <input
                                type="radio"
                                name="order-source"
                                value={src}
                                checked={newSource === src}
                                onChange={() => setNewSource(src)}
                              />
                              <span className="radio-dot" aria-hidden="true" />
                              <span>{src}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="dash-field">
                        <label>Fulfillment Type</label>
                        <div className="inline-two-inputs">
                          <button
                            type="button"
                            className={`mco-pill ${deliveryMethod === 'Delivery' ? 'mco-pill--active' : ''}`}
                            onClick={() => setDeliveryMethod('Delivery')}
                          >
                            Delivery
                          </button>
                          <button
                            type="button"
                            className={`mco-pill ${deliveryMethod === 'Pickup' ? 'mco-pill--active' : ''}`}
                            onClick={() => setDeliveryMethod('Pickup')}
                          >
                            Pickup
                          </button>
                        </div>
                      </div>

                      <div className="dash-field">
                        <label htmlFor="ord-location">Delivery Location</label>
                        <input
                          id="ord-location"
                          type="text"
                          value={newLocation}
                          onChange={(event) => setNewLocation(event.target.value)}
                        />
                      </div>

                      <div className="dash-field">
                        <label htmlFor="ord-notes">Notes (Optional)</label>
                        <input
                          id="ord-notes"
                          type="text"
                          placeholder="Delivery instructions or landmark"
                          value={newNotes}
                          onChange={(event) => setNewNotes(event.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="form-footer-actions form-footer-actions--bordered">
                    <button type="button" className="dash-outline-btn" onClick={() => navigateTo('orders')}>
                      Cancel
                    </button>
                    <button type="submit" className="dash-navy-btn">
                      Create Order
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ==================== 4. ORDER DETAILS ==================== */}
          {section === 'order-details' && selectedOrder && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              <button type="button" className="dash-back-link desktop-only-inline" onClick={() => navigateTo('orders')}>
                <ArrowLeftIcon />
                <span>Back to Orders</span>
              </button>

              <div className="dash-page-head desktop-only-flex-row">
                <div className="order-head-inline">
                  <h1>Order {selectedOrder.id}</h1>
                  <span className={`status-badge status-badge--${selectedOrder.status.toLowerCase()}`}>
                    <span className="badge-dot" />
                    {selectedOrder.status}
                  </span>
                </div>
              </div>

              <div className="order-details-grid">
                <section className="dash-card order-summary-card">
                  <div className="detail-block">
                    <span className="detail-section-label">Customer</span>
                    <div className="order-customer-block">
                      <span className="customer-circle-avatar">{getInitials(selectedOrder.customerName)}</span>
                      <div>
                        <strong>{selectedOrder.customerName}</strong>
                        <span>{selectedOrder.phone} • {selectedOrder.location}</span>
                      </div>
                    </div>
                  </div>

                  <div className="detail-block">
                    <span className="detail-section-label">Order Items</span>
                    <div className="order-item-preview">
                      <div className="table-product-thumb table-product-thumb--lg">
                        <ProductArtwork kind={selectedOrder.productArtwork ?? 'shoes'} />
                      </div>
                      <div className="order-item-info">
                        <strong>{selectedOrder.product}</strong>
                        <span>{selectedOrder.quantity} × {formatUGX(selectedOrder.unitPrice)}</span>
                      </div>
                      <strong className="order-item-price">{formatUGX(selectedOrder.amount)}</strong>
                    </div>
                  </div>

                  <div className="detail-block detail-payment-box">
                    <div className="field-label-row">
                      <span className="detail-section-label">Payment Status</span>
                      <span
                        className={`status-badge ${
                          (selectedOrder.paymentStatus ?? computePaymentStatus(selectedOrder.amount, selectedOrder.paidAmount)) === 'Paid'
                            ? 'status-badge--delivered'
                            : (selectedOrder.paymentStatus ?? computePaymentStatus(selectedOrder.amount, selectedOrder.paidAmount)) === 'Partially Paid'
                              ? 'status-badge--pending'
                              : 'status-badge--cancelled'
                        }`}
                      >
                        {selectedOrder.paymentStatus ?? computePaymentStatus(selectedOrder.amount, selectedOrder.paidAmount)}
                      </span>
                    </div>
                    <div className="payment-status-line">
                      <span>Paid: <strong>{formatUGX(selectedOrder.paidAmount)}</strong></span>
                      <span className="sep">|</span>
                      <span>
                        Balance:{' '}
                        <strong className={selectedOrder.amount - selectedOrder.paidAmount > 0 ? 'balance-due' : 'balance-paid'}>
                          {formatUGX(Math.max(0, selectedOrder.amount - selectedOrder.paidAmount))}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
                    <div className="detail-block detail-payment-box">
                      <span className="detail-section-label">Status History</span>
                      <ul className="status-history-list">
                        {selectedOrder.statusHistory.slice(0, 4).map((log) => (
                          <li key={log.id}>
                            <strong>{log.newStatus}</strong>
                            <span>{log.note || 'Updated'} · {log.createdAt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedOrder.notes && (
                    <div className="order-saved-note">
                      <span>Note:</span> {selectedOrder.notes}
                    </div>
                  )}

                  {selectedOrder.amount - selectedOrder.paidAmount > 0 && (
                    <button
                      type="button"
                      className="dash-outline-btn full-width-btn"
                      onClick={() => openRecordPayment(selectedOrder)}
                    >
                      Record Payment for {selectedOrder.id}
                    </button>
                  )}
                </section>

                <div className="order-details-side">
                  <section className="dash-card">
                    <h3 className="card-subheading">Order &amp; Delivery Status</h3>
                    <div className="dash-field">
                      <label htmlFor="od-status">Order Lifecycle Status</label>
                      <select
                        id="od-status"
                        className="dash-select full-width-select"
                        value={draftStatus}
                        onChange={(event) => setDraftStatus(event.target.value as OrderStatus)}
                      >
                        {ALL_ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                    </div>
                    <div className="dash-field">
                      <label htmlFor="od-rider">Assigned Delivery Person</label>
                      <input
                        id="od-rider"
                        type="text"
                        placeholder="e.g. Denis (Boda) — +256 772..."
                        value={draftDeliveryPerson}
                        onChange={(e) => setDraftDeliveryPerson(e.target.value)}
                      />
                    </div>
                    <div className="dash-field">
                      <label htmlFor="od-dstatus">Delivery Fulfillment Status</label>
                      <select
                        id="od-dstatus"
                        className="dash-select full-width-select"
                        value={draftDeliveryStatus}
                        onChange={(e) => setDraftDeliveryStatus(e.target.value as DeliveryStatus)}
                      >
                        <option value="Awaiting Dispatch">Awaiting Dispatch</option>
                        <option value="Dispatched">Dispatched</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Failed">Failed</option>
                        <option value="Returned">Returned</option>
                      </select>
                    </div>
                    <button type="button" className="dash-navy-btn full-width-btn" onClick={handleUpdateOrderStatus}>
                      Update Status &amp; Delivery
                    </button>
                  </section>

                  <section className="dash-card">
                    <h3 className="card-subheading">Quick Actions</h3>
                    <div className="quick-actions-stack">
                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() => {
                          setReceiptPayment(null)
                          setShowInvoiceModal(true)
                        }}
                      >
                        <InvoiceIcon />
                        <span>Print Invoice</span>
                      </button>

                      <button type="button" className="quick-action-btn" onClick={() => handleShareWhatsApp()}>
                        <WhatsAppLogo className="wa-share-svg" />
                        <span>Share on WhatsApp</span>
                      </button>

                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() =>
                          setReminderTarget({
                            name: selectedOrder.customerName,
                            phone: selectedOrder.phone,
                            order: selectedOrder,
                          })
                        }
                      >
                        <BellIcon />
                        <span>Send Reminder</span>
                      </button>

                      <button
                        type="button"
                        className="quick-action-btn"
                        onClick={() => setShowNoteEditor((shown) => !shown)}
                      >
                        <NoteIcon />
                        <span>Add Note</span>
                      </button>
                    </div>

                    {showNoteEditor && (
                      <div className="inline-note-box">
                        <textarea
                          rows={2}
                          value={orderNoteDraft}
                          onChange={(event) => setOrderNoteDraft(event.target.value)}
                          placeholder="Add an internal note for this order..."
                        />
                        <button type="button" className="dash-navy-btn btn-sm" onClick={handleSaveOrderNote}>
                          Save Note
                        </button>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5. CUSTOMERS & CUSTOMER DETAILS ==================== */}
          {section === 'customers' && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              <div className="dash-page-head desktop-only-flex-row">
                <div>
                  <h1>Customers</h1>
                  <p>Your customers and their order history</p>
                </div>
                <button type="button" className="dash-blue-btn" onClick={() => setShowCustomerModal(true)}>
                  + Add Customer
                </button>
              </div>

              <div className="mobile-only-block mobile-list-stack">
                <label className="dash-search-wrap mobile-search-box">
                  <SearchIcon />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customers..."
                  />
                </label>

                <div className="mobile-order-cards">
                  {filteredCustomers.map((customer) => (
                    <button
                      type="button"
                      key={customer.id}
                      className="mobile-order-card"
                      onClick={() => openCustomerDetails(customer)}
                    >
                      <div className="moc-row-split">
                        <div className="moc-cust-left">
                          <span className="customer-circle-avatar">{getInitials(customer.name)}</span>
                          <div>
                            <strong>{customer.name}</strong>
                            <span className="moc-sub">{customer.phone}</span>
                          </div>
                        </div>
                        <div className="moc-right">
                          <strong className="moc-price">{formatUGX(customer.totalSpent)}</strong>
                          <span className="moc-date">{customer.ordersCount} orders ›</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="dash-card dash-table-card desktop-only-block">
                <div className="dash-filter-bar">
                  <label className="dash-search-wrap">
                    <SearchIcon />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(event) => setCustomerSearch(event.target.value)}
                      placeholder="Search customers..."
                      aria-label="Search customers"
                    />
                  </label>
                </div>

                <div className="dash-table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Total Spent</th>
                        <th>Orders</th>
                        <th>Last Order</th>
                        <th className="th-right" />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCustomers.map((customer) => (
                        <tr key={customer.id} onClick={() => openCustomerDetails(customer)}>
                          <td className="td-strong">{customer.name}</td>
                          <td className="td-muted">{customer.phone}</td>
                          <td className="td-strong">{formatUGX(customer.totalSpent)}</td>
                          <td>{customer.ordersCount}</td>
                          <td className="td-muted">{customer.lastOrder}</td>
                          <td className="td-right">
                            <button
                              type="button"
                              className="row-action-btn"
                              aria-label={`View ${customer.name}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                openCustomerDetails(customer)
                              }}
                            >
                              <DotsVerticalIcon />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'customer-details' && selectedCustomerDetail && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              <button type="button" className="dash-back-link desktop-only-inline" onClick={() => navigateTo('customers')}>
                <ArrowLeftIcon />
                <span>Back to Customers</span>
              </button>

              <div className="dash-card customer-detail-card">
                <div className="cd-header-row">
                  <span className="customer-circle-avatar customer-circle-avatar--lg">
                    {getInitials(selectedCustomerDetail.name)[0]}
                  </span>
                  <div className="cd-header-meta">
                    <div className="cd-name-row">
                      <h2>{selectedCustomerDetail.name}</h2>
                      <span className="status-badge status-badge--delivered">VIP</span>
                    </div>
                    <p>{selectedCustomerDetail.phone}</p>
                  </div>
                </div>

                <div className="settings-tabs">
                  <button
                    type="button"
                    className={`settings-tab-btn ${customerDetailTab === 'overview' ? 'settings-tab-btn--active' : ''}`}
                    onClick={() => setCustomerDetailTab('overview')}
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    className={`settings-tab-btn ${customerDetailTab === 'history' ? 'settings-tab-btn--active' : ''}`}
                    onClick={() => setCustomerDetailTab('history')}
                  >
                    Order History
                  </button>
                </div>

                <div className="cd-stats-pair">
                  <div>
                    <span>Total Orders</span>
                    <strong>{selectedCustomerDetail.ordersCount || customerOrders.length}</strong>
                  </div>
                  <div>
                    <span>Total Spent</span>
                    <strong>{formatUGX(selectedCustomerDetail.totalSpent)}</strong>
                  </div>
                </div>

                <div className="mobile-section-head">
                  <h3>{customerDetailTab === 'overview' ? 'Recent Orders' : 'All Orders'}</h3>
                  <button type="button" className="dash-link-btn" onClick={() => navigateTo('orders')}>
                    View All →
                  </button>
                </div>

                <div className="mobile-order-cards">
                  {(customerOrders.length > 0 ? customerOrders : orders.slice(0, 2)).map((order) => (
                    <button
                      type="button"
                      key={order.id}
                      className="mobile-order-card"
                      onClick={() => openOrderDetails(order)}
                    >
                      <div className="moc-row-split">
                        <div className="moc-left">
                          <strong>{order.id}</strong>
                          <strong className="moc-price">{formatUGX(order.amount)}</strong>
                          <span className="moc-date">{order.date}</span>
                        </div>
                        <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
                          {order.status}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="cd-action-buttons cd-action-buttons--3">
                  <a className="quick-action-btn" href={`tel:${selectedCustomerDetail.phone.replace(/\s+/g, '')}`}>
                    <PhoneIcon />
                    <span>Call Customer</span>
                  </a>
                  <a
                    className="quick-action-btn"
                    href={`https://wa.me/${selectedCustomerDetail.phone.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppLogo className="wa-share-svg" />
                    <span>WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    className="quick-action-btn"
                    onClick={() =>
                      setReminderTarget({
                        name: selectedCustomerDetail.name,
                        phone: selectedCustomerDetail.phone,
                        order: customerOrders[0] ?? null,
                      })
                    }
                  >
                    <BellIcon />
                    <span>Send Reminder</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. PRODUCTS (CARD VIEW & TABLE VIEW) ==================== */}
          {section === 'products' && (
            <div className="dash-view anim-dash-enter">
              <div className="dash-page-head desktop-only-flex-row">
                <div>
                  <h1>Products</h1>
                  <p>
                    Manage your product catalogue
                    {activePlan.maxProducts !== null ? ` (${activeProductsCount}/${activePlan.maxProducts} on Free Plan)` : ''}
                  </p>
                </div>
                <div className="report-head-actions">
                  <div className="view-mode-toggle" role="group" aria-label="Product display mode">
                    <button
                      type="button"
                      className={`vmt-btn ${productViewMode === 'cards' ? 'vmt-btn--active' : ''}`}
                      onClick={() => setProductViewMode('cards')}
                    >
                      Card View
                    </button>
                    <button
                      type="button"
                      className={`vmt-btn ${productViewMode === 'table' ? 'vmt-btn--active' : ''}`}
                      onClick={() => setProductViewMode('table')}
                    >
                      Table View
                    </button>
                  </div>
                  <button type="button" className="dash-blue-btn" onClick={openAddProductModal}>
                    + Add Product
                  </button>
                </div>
              </div>

              {/* Unified Toolbar for Mobile + Desktop */}
              <div className="products-controls-bar">
                <label className="dash-search-wrap mobile-search-box">
                  <SearchIcon />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search products..."
                  />
                </label>

                <div className="products-controls-right">
                  <div className="mobile-chip-row">
                    {(['All', 'Active', 'Inactive'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        className={`mobile-chip ${productStatusFilter === status ? 'mobile-chip--active' : ''}`}
                        onClick={() => setProductStatusFilter(status)}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  <div className="view-mode-toggle mobile-only-flex" role="group" aria-label="Mobile product view">
                    <button
                      type="button"
                      className={`vmt-btn ${productViewMode === 'cards' ? 'vmt-btn--active' : ''}`}
                      onClick={() => setProductViewMode('cards')}
                    >
                      Cards
                    </button>
                    <button
                      type="button"
                      className={`vmt-btn ${productViewMode === 'table' ? 'vmt-btn--active' : ''}`}
                      onClick={() => setProductViewMode('table')}
                    >
                      Table
                    </button>
                  </div>
                </div>
              </div>

              {/* CARD VIEW (Compact 2x2 Reference Cards on Mobile + Full Cards on Desktop) */}
              {productViewMode === 'cards' ? (
                <div className="products-card-grid">
                  {filteredProducts.map((product) => (
                    <article
                      key={product.id}
                      className="product-card"
                      onClick={() => {
                        if (window.innerWidth <= 900) openEditProductModal(product)
                      }}
                    >
                      <div className="product-thumb">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="product-photo-img" />
                        ) : (
                          <ProductArtwork kind={product.artwork} />
                        )}
                      </div>
                      <div className="product-card-top-row">
                        <h3>{product.name}</h3>
                        <span
                          className={`desktop-only-inline status-badge ${
                            product.status === 'Active'
                              ? 'status-badge--delivered'
                              : product.status === 'Low Stock'
                                ? 'status-badge--pending'
                                : 'status-badge--cancelled'
                          }`}
                        >
                          {product.status}
                        </span>
                      </div>
                      <p className="product-card-price">{formatUGX(product.price)}</p>
                      <span className="mobile-only-block mp-status mp-status--active">
                        ✓ {product.status}
                      </span>
                      <span className="desktop-only-block product-card-stock">
                        Stock: {product.stock} {product.sku ? `• SKU ${product.sku}` : ''}
                      </span>
                      <div className="product-actions desktop-only-grid">
                        <button
                          type="button"
                          className="product-btn product-btn--edit"
                          onClick={() => openEditProductModal(product)}
                        >
                          <EditIcon />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="product-btn product-btn--delete"
                          onClick={() => handleDeleteProduct(product)}
                        >
                          <TrashIcon />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  ))}
                  {filteredProducts.length === 0 && (
                    <div className="dash-card">
                      <p className="empty-inline-note">No products match your search. Click + Add Product to create one.</p>
                    </div>
                  )}
                </div>
              ) : (
                /* TABLE VIEW */
                <div className="dash-card dash-table-card">
                  <div className="dash-table-scroll">
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th>Image</th>
                          <th>Name</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Status</th>
                          <th className="th-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map((product) => (
                          <tr key={product.id}>
                            <td>
                              <div className="table-product-thumb">
                                {product.imageUrl ? (
                                  <img src={product.imageUrl} alt={product.name} className="table-photo-img" />
                                ) : (
                                  <ProductArtwork kind={product.artwork} />
                                )}
                              </div>
                            </td>
                            <td className="td-strong">
                              {product.name}
                              {product.sku && <div className="td-sub-sku">{product.sku}</div>}
                            </td>
                            <td className="td-strong">{formatUGX(product.price)}</td>
                            <td>{product.stock}</td>
                            <td>
                              <span
                                className={`status-badge ${
                                  product.status === 'Active'
                                    ? 'status-badge--delivered'
                                    : product.status === 'Low Stock'
                                      ? 'status-badge--pending'
                                      : 'status-badge--cancelled'
                                }`}
                              >
                                {product.status}
                              </span>
                            </td>
                            <td className="td-right">
                              <div className="table-icon-actions">
                                <button
                                  type="button"
                                  className="icon-act-btn icon-act-btn--edit"
                                  title="Edit product"
                                  onClick={() => openEditProductModal(product)}
                                >
                                  <EditIcon />
                                </button>
                                <button
                                  type="button"
                                  className="icon-act-btn icon-act-btn--delete"
                                  title="Delete product"
                                  onClick={() => handleDeleteProduct(product)}
                                >
                                  <TrashIcon />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredProducts.length === 0 && (
                          <tr>
                            <td colSpan={6} className="td-empty">
                              No products match your search.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="dash-table-footer">
                    <span>Showing 1–{filteredProducts.length} of {products.length} products</span>
                    <div className="dash-pagination">
                      <button type="button" className="page-btn page-btn--active">1</button>
                    </div>
                  </div>
                </div>
              )}

              <button type="button" className="dash-blue-btn full-width-btn mobile-only-flex" onClick={openAddProductModal}>
                + Add Product
              </button>
            </div>
          )}

          {/* ==================== 7. PAYMENTS ==================== */}
          {section === 'payments' && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              {/* Mobile Payments UI (Matches Screen 6 of Mobile UI Sheet!) */}
              <div className="mobile-only-block mobile-list-stack">
                {selectedOrder && (
                  <div className="dash-card mobile-pay-summary">
                    <div className="mps-head">
                      <div>
                        <span className="mps-order-id">Order {selectedOrder.id}</span>
                        <strong className="mps-total">{formatUGX(selectedOrder.amount)}</strong>
                      </div>
                      <span className={`status-badge status-badge--${selectedOrder.status.toLowerCase()}`}>
                        {selectedOrder.status}
                      </span>
                    </div>

                    <div className="mps-pair">
                      <div>
                        <span>Amount Paid</span>
                        <strong>{formatUGX(selectedOrder.paidAmount)}</strong>
                      </div>
                      <div>
                        <span>Balance</span>
                        <strong>{formatUGX(Math.max(0, selectedOrder.amount - selectedOrder.paidAmount))}</strong>
                      </div>
                    </div>

                    <div className="mps-progress-track">
                      <div className="mps-progress-fill" style={{ width: `${paidPercent}%` }} />
                    </div>
                    <div className="mps-paid-pill">{paidPercent}% Paid</div>
                  </div>
                )}

                {showMobilePaymentForm ? (
                  <form className="dash-card form-section-card" onSubmit={handleRecordPayment}>
                    <div className="dash-field">
                      <label htmlFor="m-pay-amt">Amount Paid (UGX)</label>
                      <input id="m-pay-amt" type="text" inputMode="numeric" required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                    </div>
                    <div className="dash-field">
                      <label htmlFor="m-pay-method">Payment Method</label>
                      <select id="m-pay-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                        {ALL_PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div className="dash-field">
                      <label htmlFor="m-pay-ref">Transaction Reference (Optional)</label>
                      <input id="m-pay-ref" type="text" placeholder="e.g. MTN-981244" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
                    </div>
                    <div className="form-footer-actions">
                      <button type="button" className="dash-outline-btn" onClick={() => setShowMobilePaymentForm(false)}>Cancel</button>
                      <button type="submit" className="dash-navy-btn">Save Payment</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="mobile-section-head">
                      <h3>Payment History</h3>
                      <span className="dash-link-btn">View All →</span>
                    </div>

                    <div className="mobile-order-cards">
                      {payments.slice(0, 5).map((entry) => (
                        <button
                          type="button"
                          key={entry.id}
                          className="mobile-pay-entry mobile-pay-entry--clickable"
                          onClick={() => openPaymentReceipt(entry)}
                        >
                          <span className="mpe-check">✓</span>
                          <div className="mpe-body">
                            <strong>{formatUGX(entry.amount)}</strong>
                            <span>{entry.method} • {entry.date}</span>
                          </div>
                          <span className="mpe-receipt-tag">Receipt</span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="dash-navy-btn full-width-btn"
                      onClick={() => setShowMobilePaymentForm(true)}
                    >
                      Record Payment
                    </button>
                  </>
                )}
              </div>

              {/* Desktop Record Payment */}
              <div className="desktop-only-flex">
                <div className="dash-page-head">
                  <div>
                    <h1>Record Payment</h1>
                    <p>Update payment for customer orders</p>
                  </div>

                  {orders.length > 0 && selectedOrder && (
                    <select
                      className="dash-select"
                      value={selectedOrder.id}
                      onChange={(event) => {
                        const target = orders.find((o) => o.id === event.target.value)
                        if (target) openRecordPayment(target)
                      }}
                      aria-label="Select order for payment"
                    >
                      {orders.map((order) => (
                        <option key={order.id} value={order.id}>
                          {order.id} — {order.customerName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedOrder && (
                  <>
                    <div className="payment-order-banner">
                      <span className="payment-info-dot" aria-hidden="true">i</span>
                      <div className="payment-banner-copy">
                        <div className="payment-banner-top">
                          <strong>Order {selectedOrder.id} — {selectedOrder.customerName}</strong>
                        </div>
                        <div className="payment-banner-totals">
                          <span>Total: {formatUGX(selectedOrder.amount)}</span>
                          <span className="sep">|</span>
                          <span>Paid: {formatUGX(selectedOrder.paidAmount)}</span>
                          <span className="sep">|</span>
                          <strong>Balance: {formatUGX(Math.max(0, selectedOrder.amount - selectedOrder.paidAmount))}</strong>
                        </div>
                      </div>
                    </div>

                    <form className="dash-card form-section-card" onSubmit={handleRecordPayment}>
                      <h2 className="section-title-icon">
                        <NavPaymentsIcon />
                        <span>Payment Details</span>
                      </h2>

                      <div className="payment-form-grid">
                        <div className="dash-field">
                          <label htmlFor="pay-amount">Amount Paid (UGX)</label>
                          <input
                            id="pay-amount"
                            type="text"
                            inputMode="numeric"
                            required
                            value={payAmount}
                            onChange={(event) => setPayAmount(event.target.value)}
                          />
                        </div>

                        <div className="dash-field">
                          <label htmlFor="pay-method">Payment Method</label>
                          <select
                            id="pay-method"
                            value={payMethod}
                            onChange={(event) => setPayMethod(event.target.value as PaymentMethod)}
                          >
                            {ALL_PAYMENT_METHODS.map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </div>

                        <div className="dash-field">
                          <label htmlFor="pay-ref">Transaction Reference (Optional)</label>
                          <input
                            id="pay-ref"
                            type="text"
                            placeholder="e.g. MTN-984412"
                            value={payRef}
                            onChange={(event) => setPayRef(event.target.value)}
                          />
                        </div>

                        <div className="dash-field">
                          <label htmlFor="pay-date">Payment Date</label>
                          <input
                            id="pay-date"
                            type="date"
                            required
                            value={payDate}
                            onChange={(event) => setPayDate(event.target.value)}
                          />
                        </div>

                        <div className="dash-field">
                          <label htmlFor="pay-notes">Notes (Optional)</label>
                          <input
                            id="pay-notes"
                            type="text"
                            placeholder="Deposit from MTN"
                            value={payNotes}
                            onChange={(event) => setPayNotes(event.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-footer-actions">
                        <button type="button" className="dash-outline-btn" onClick={() => navigateTo('order-details')}>
                          Cancel
                        </button>
                        <button type="submit" className="dash-navy-btn">
                          Record Payment &amp; Issue Receipt
                        </button>
                      </div>
                    </form>

                    {payments.length > 0 && (
                      <section className="dash-card dash-table-card">
                        <div className="dash-card-head">
                          <h2>Payment History &amp; Receipts</h2>
                        </div>
                        <div className="dash-table-scroll">
                          <table className="dash-table">
                            <thead>
                              <tr>
                                <th>Order</th>
                                <th>Customer</th>
                                <th>Method</th>
                                <th>Reference</th>
                                <th>Date</th>
                                <th>Amount</th>
                                <th className="th-right">Receipt</th>
                              </tr>
                            </thead>
                            <tbody>
                              {payments.map((entry) => (
                                <tr key={entry.id}>
                                  <td className="td-strong">{entry.orderId}</td>
                                  <td>{entry.customerName}</td>
                                  <td>{entry.method}</td>
                                  <td className="td-muted">{entry.transactionReference || '—'}</td>
                                  <td className="td-muted">{entry.date}</td>
                                  <td className="td-strong">{formatUGX(entry.amount)}</td>
                                  <td className="td-right">
                                    <button
                                      type="button"
                                      className="dash-outline-btn btn-sm"
                                      onClick={() => openPaymentReceipt(entry)}
                                    >
                                      <InvoiceIcon />
                                      <span>Receipt</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ==================== 8. REPORTS ==================== */}
          {section === 'reports' && (
            <div className="dash-view dash-view--fit anim-dash-enter">
              <div className="dash-page-head desktop-only-flex-row">
                <div>
                  <h1>Reports</h1>
                  <p>Order values vs payments received &amp; business analytics</p>
                </div>
                <div className="report-head-actions">
                  <button type="button" className="dash-outline-btn btn-sm" onClick={handleExportCsv}>
                    {activePlan.canExport ? 'Export CSV' : '🔒 Export CSV'}
                  </button>
                  <button
                    type="button"
                    className="dash-outline-btn btn-sm"
                    onClick={() => {
                      if (!checkLimitOrWarn('export')) return
                      window.print()
                    }}
                  >
                    {activePlan.canExport ? 'Export PDF' : '🔒 Export PDF'}
                  </button>
                  <select
                    className="dash-select"
                    value={reportRange}
                    onChange={(event) => setReportRange(event.target.value)}
                    aria-label="Report period"
                  >
                    <option>Last 30 Days</option>
                    <option>Last 7 Days</option>
                    <option>Last 90 Days</option>
                  </select>
                </div>
              </div>

              {/* Mobile Reports Timeframe Pills (Matches Screen 7 of Mobile Sheet!) */}
              <div className="mobile-only-flex mobile-chip-row mobile-reports-pills">
                {[
                  ['Last 7 Days', '7D'],
                  ['Last 30 Days', '30D'],
                  ['Last 90 Days', '3M'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`mobile-chip ${reportRange === val ? 'mobile-chip--blue' : ''}`}
                    onClick={() => setReportRange(val)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  className="mobile-chip"
                  onClick={() => notify('Showing sales & payment analytics for selected window.')}
                >
                  Custom ▾
                </button>
              </div>

              <div className="kpi-grid kpi-grid--3 desktop-only-grid">
                <article className="kpi-card kpi-card--horizontal">
                  <span className="kpi-icon kpi-icon--green"><NavReportsIcon /></span>
                  <div className="kpi-h-body">
                    <span className="kpi-label">Total Sales</span>
                    <strong className="kpi-value">
                      {formatUGX(isLiveDb && revenueTotal > 0 ? revenueTotal : activeReport.sales)}
                    </strong>
                    <span className="kpi-trend kpi-trend--up">↑ +20%</span>
                  </div>
                </article>

                <article className="kpi-card kpi-card--horizontal">
                  <span className="kpi-icon kpi-icon--blue"><CartKpiIcon /></span>
                  <div className="kpi-h-body">
                    <span className="kpi-label">Total Orders</span>
                    <strong className="kpi-value">
                      {isLiveDb && orders.length > 0 ? orders.length : activeReport.orders}
                    </strong>
                    <span className="kpi-trend kpi-trend--up">↑ +15%</span>
                  </div>
                </article>

                <article className="kpi-card kpi-card--horizontal">
                  <span className="kpi-icon kpi-icon--purple"><NavCustomersIcon /></span>
                  <div className="kpi-h-body">
                    <span className="kpi-label">New Customers</span>
                    <strong className="kpi-value">
                      {isLiveDb && customers.length > 0 ? customers.length : activeReport.customers}
                    </strong>
                    <span className="kpi-trend kpi-trend--up">↑ +18%</span>
                  </div>
                </article>
              </div>

              <div className="reports-lower-grid">
                <section className="dash-card">
                  <div className="dash-card-head">
                    <div>
                      <h2>Sales Overview</h2>
                      <div className="mobile-only-block mro-total">
                        <strong>{formatUGX(activeReport.sales)}</strong>
                        <span className="kpi-trend kpi-trend--up">↑ +20%</span>
                      </div>
                    </div>
                  </div>

                  <div className="line-chart-wrap">
                    <div className="line-chart-yaxis">
                      <span>1.5M</span>
                      <span>1M</span>
                      <span>500k</span>
                      <span>0</span>
                    </div>
                    <div className="line-chart-main">
                      <svg className="line-chart-svg" viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="report-area-grad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#1ed988" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#1ed988" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>
                        {[20, 58, 96, 136].map((y) => (
                          <line key={y} x1="0" y1={y} x2={chartWidth} y2={y} stroke="#edf1f8" strokeWidth="1" />
                        ))}
                        <path d={areaPath} fill="url(#report-area-grad)" />
                        <path d={linePath} fill="none" stroke="#18c97a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                        {reportCoords.map((point, idx) => (
                          <circle key={idx} cx={point.x} cy={point.y} r="4" fill="#ffffff" stroke="#18c97a" strokeWidth="2.4" />
                        ))}
                      </svg>
                      <div className="line-chart-xaxis">
                        <span>Dec 1</span>
                        <span>Dec 8</span>
                        <span>Dec 15</span>
                        <span>Dec 22</span>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="dash-card">
                  <div className="dash-card-head">
                    <h2>Top Products</h2>
                  </div>
                  <div className="top-products-list">
                    {topProducts.map((row) => (
                      <div className="top-product-row" key={row.rank}>
                        <span className="tp-name">{row.rank}</span>
                        <div className="tp-bar-track">
                          <div className="tp-bar-fill" style={{ width: `${Math.min(100, row.pct * 2.2)}%` }} />
                        </div>
                        <span className="tp-pct">{row.pct}%</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {activePlan.hasAdvancedReports && (
                <div className="reports-lower-grid">
                  <section className="dash-card">
                    <div className="dash-card-head">
                      <h2>Orders by Social Source</h2>
                    </div>
                    <div className="order-summary-lines">
                      {salesBySource.map(([source, stat]) => (
                        <div className="summary-line" key={source}>
                          <span>{source} ({stat.count} orders)</span>
                          <strong>{formatUGX(stat.total)}</strong>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="dash-card">
                    <div className="dash-card-head">
                      <h2>Payment Method Breakdown</h2>
                    </div>
                    <div className="order-summary-lines">
                      {paymentsByMethod.map(([method, total]) => (
                        <div className="summary-line" key={method}>
                          <span>{method}</span>
                          <strong>{formatUGX(total)}</strong>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {/* ==================== 9. COMPLETE SETTINGS (ALL 8 MODULES) ==================== */}
          {section === 'settings' && (
            <div className="dash-view anim-dash-enter">
              {/* Mobile Settings Grouped List (All 8 Real Sections!) */}
              {mobileSettingsDetail === 'list' && (
                <div className="mobile-only-block mobile-settings-list">
                  {[
                    { icon: <StoreIcon />, tone: 'teal', title: 'Business Profile', sub: 'Business name, logo, contact & status', onClick: () => { setSettingsTab('profile'); setMobileSettingsDetail('profile') } },
                    { icon: <UserIcon />, tone: 'blue', title: 'Account & Security', sub: 'Email, password & active session', onClick: () => { setSettingsTab('account'); setMobileSettingsDetail('account') } },
                    { icon: <BellIcon />, tone: 'amber', title: 'Notifications', sub: 'Email, SMS & order alert settings', onClick: () => { setSettingsTab('notifications'); setMobileSettingsDetail('notifications') } },
                    { icon: <TruckIcon />, tone: 'cyan', title: 'Delivery Settings', sub: 'Pickup, delivery options & default fee', onClick: () => { setSettingsTab('delivery'); setMobileSettingsDetail('delivery') } },
                    { icon: <NavPaymentsIcon />, tone: 'gold', title: 'Payment Settings', sub: 'Accepted methods, currency & date format', onClick: () => { setSettingsTab('payments'); setMobileSettingsDetail('payments') } },
                    { icon: <CrownIcon />, tone: 'navy', title: 'Subscription', sub: `${activePlan.name} • ${activePlan.priceLabel} ${activePlan.periodLabel}`, onClick: () => navigateTo('subscription') },
                    { icon: <NavCustomersIcon />, tone: 'green', title: 'Team Management', sub: `${team.length} / ${activePlan.maxTeamMembers} staff seats`, onClick: () => { setSettingsTab('team'); setMobileSettingsDetail('team') } },
                    { icon: <InvoiceIcon />, tone: 'purple', title: 'Help, Terms & Privacy', sub: 'Legal policies & STRIZH support', onClick: () => { setSettingsTab('legal'); setMobileSettingsDetail('legal') } },
                  ].map((item) => (
                    <button key={item.title} type="button" className="msl-row" onClick={item.onClick}>
                      <span className={`msl-icon msl-icon--${item.tone}`}>{item.icon}</span>
                      <div className="msl-text">
                        <strong>{item.title}</strong>
                        <span>{item.sub}</span>
                      </div>
                      <span className="msl-chevron">›</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Desktop Settings Tabs + Mobile Selected Setting Detail */}
              <div className={`settings-detail-wrapper ${mobileSettingsDetail === 'list' ? 'desktop-only-flex' : ''}`}>
                <div className="dash-page-head desktop-only-flex-row">
                  <div>
                    <h1>Settings</h1>
                    <p>Manage your business profile, security, notifications, delivery, payments, subscription, and team</p>
                  </div>
                </div>

                <div className="settings-tabs desktop-only-flex-row" role="tablist">
                  {(
                    [
                      ['profile', 'Business Profile'],
                      ['account', 'Account & Security'],
                      ['notifications', 'Notifications'],
                      ['delivery', 'Delivery'],
                      ['payments', 'Payments'],
                      ['subscription', 'Subscription'],
                      ['team', 'Team'],
                      ['legal', 'Help & Legal'],
                    ] as [SettingsTab, string][]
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

                {settingsTab === 'account' && (
                  <div className="spacious-settings-stack">
                    <section className="dash-card spacious-card">
                      <h2 className="section-title-icon">
                        <UserIcon />
                        <span>Account &amp; Security</span>
                      </h2>
                      <div className="settings-integration-row">
                        <div>
                          <strong>Signed-In Account</strong>
                          <span>{user?.email ?? business.email}</span>
                        </div>
                        <span className="status-badge status-badge--delivered">Verified</span>
                      </div>
                      <div className="settings-integration-row">
                        <div>
                          <strong>Session Protection</strong>
                          <span>Row-Level Security isolated to your business workspace</span>
                        </div>
                        <button type="button" className="dash-outline-btn btn-sm" onClick={onSignOut}>
                          Sign Out
                        </button>
                      </div>
                    </section>

                    <form className="dash-card spacious-card" onSubmit={handleChangeAccountPassword}>
                      <h2 className="section-title-icon">
                        <NavSettingsIcon />
                        <span>Change Password</span>
                      </h2>
                      <div className="profile-fields-grid">
                        <div className="dash-field">
                          <label htmlFor="acct-new-pw">New Password</label>
                          <input
                            id="acct-new-pw"
                            type="password"
                            minLength={8}
                            required
                            placeholder="At least 8 characters"
                            value={newAcctPassword}
                            onChange={(e) => setNewAcctPassword(e.target.value)}
                          />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="acct-conf-pw">Confirm New Password</label>
                          <input
                            id="acct-conf-pw"
                            type="password"
                            minLength={8}
                            required
                            placeholder="Repeat new password"
                            value={confirmAcctPassword}
                            onChange={(e) => setConfirmAcctPassword(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="form-footer-actions form-footer-actions--bordered">
                        <button type="submit" className="dash-navy-btn" disabled={updatingPassword}>
                          {updatingPassword ? 'Updating…' : 'Update Password'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {settingsTab === 'delivery' && (
                  <form className="dash-card spacious-card" onSubmit={handleSaveBusinessSettings}>
                    <h2 className="section-title-icon">
                      <TruckIcon />
                      <span>Delivery &amp; Pickup Configuration</span>
                    </h2>
                    <div className="settings-integration-row">
                      <div>
                        <strong>Enable Customer Pickup</strong>
                        <span>Allow buyers to collect orders directly from your store</span>
                      </div>
                      <label className="toggle-pill">
                        <input
                          type="checkbox"
                          checked={business.pickupEnabled}
                          onChange={(e) => setBusiness((b) => ({ ...b, pickupEnabled: e.target.checked }))}
                        />
                        <span>{business.pickupEnabled ? 'Enabled' : 'Off'}</span>
                      </label>
                    </div>

                    <div className="settings-integration-row">
                      <div>
                        <strong>Enable Boda / Courier Delivery</strong>
                        <span>Dispatch orders to customer addresses with delivery tracking</span>
                      </div>
                      <label className="toggle-pill">
                        <input
                          type="checkbox"
                          checked={business.deliveryEnabled}
                          onChange={(e) => setBusiness((b) => ({ ...b, deliveryEnabled: e.target.checked }))}
                        />
                        <span>{business.deliveryEnabled ? 'Enabled' : 'Off'}</span>
                      </label>
                    </div>

                    <div className="profile-fields-grid">
                      <div className="dash-field">
                        <label htmlFor="deliv-fee-set">Default Delivery Fee ({business.currency})</label>
                        <input
                          id="deliv-fee-set"
                          type="number"
                          min={0}
                          value={business.defaultDeliveryFee}
                          onChange={(e) => setBusiness((b) => ({ ...b, defaultDeliveryFee: Number(e.target.value) || 0 }))}
                        />
                      </div>
                      <div className="dash-field">
                        <label htmlFor="deliv-city-set">City / District</label>
                        <input
                          id="deliv-city-set"
                          type="text"
                          value={business.city}
                          onChange={(e) => setBusiness((b) => ({ ...b, city: e.target.value }))}
                        />
                      </div>
                      <div className="dash-field">
                        <label htmlFor="deliv-country-set">Country</label>
                        <input
                          id="deliv-country-set"
                          type="text"
                          value={business.country}
                          onChange={(e) => setBusiness((b) => ({ ...b, country: e.target.value }))}
                        />
                      </div>
                      <div className="dash-field">
                        <label htmlFor="deliv-addr-set">Store / Dispatch Address</label>
                        <input
                          id="deliv-addr-set"
                          type="text"
                          value={business.location}
                          onChange={(e) => setBusiness((b) => ({ ...b, location: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="form-footer-actions form-footer-actions--bordered">
                      <button type="submit" className="dash-navy-btn">Save Delivery Settings</button>
                    </div>
                  </form>
                )}

                {settingsTab === 'payments' && (
                  <form className="dash-card spacious-card" onSubmit={handleSaveBusinessSettings}>
                    <h2 className="section-title-icon">
                      <NavPaymentsIcon />
                      <span>Payment Methods &amp; Regional Preferences</span>
                    </h2>

                    <div className="dash-field">
                      <label>Accepted Customer Payment Methods</label>
                      <div className="payment-methods-checklist">
                        {ALL_PAYMENT_METHODS.map((method) => {
                          const checked = business.acceptedPaymentMethods.includes(method)
                          return (
                            <label key={method} className={`source-radio-item ${checked ? 'source-radio-item--active' : ''}`}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAcceptedPaymentMethod(method)}
                              />
                              <span>{method}</span>
                            </label>
                          )
                        })}
                      </div>
                    </div>

                    <div className="profile-fields-grid">
                      <div className="dash-field">
                        <label htmlFor="pay-curr-set">Default Currency</label>
                        <select id="pay-curr-set" value={business.currency} onChange={(e) => setBusiness((b) => ({ ...b, currency: e.target.value }))}>
                          <option value="UGX">UGX — Ugandan Shilling</option>
                          <option value="KES">KES — Kenyan Shilling</option>
                          <option value="TZS">TZS — Tanzanian Shilling</option>
                          <option value="USD">USD — US Dollar</option>
                        </select>
                      </div>
                      <div className="dash-field">
                        <label htmlFor="pay-df-set">Date Format</label>
                        <select id="pay-df-set" value={business.dateFormat} onChange={(e) => setBusiness((b) => ({ ...b, dateFormat: e.target.value }))}>
                          <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                          <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                          <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        </select>
                      </div>
                      <div className="dash-field">
                        <label htmlFor="pay-tz-set">Time Zone</label>
                        <select id="pay-tz-set" value={business.timezone} onChange={(e) => setBusiness((b) => ({ ...b, timezone: e.target.value }))}>
                          <option value="Africa/Kampala">Africa/Kampala (EAT, UTC+3)</option>
                          <option value="Africa/Nairobi">Africa/Nairobi (EAT, UTC+3)</option>
                          <option value="UTC">UTC</option>
                        </select>
                      </div>
                    </div>

                    <div className="form-footer-actions form-footer-actions--bordered">
                      <button type="submit" className="dash-navy-btn">Save Payment Settings</button>
                    </div>
                  </form>
                )}

                {settingsTab === 'subscription' && (
                  <CustomerBillingPanel
                    businessId={business.id}
                    isLiveDb={isLiveDb}
                    monthlyOrdersUsed={monthlyOrdersUsed}
                    activeProductsCount={activeProductsCount}
                    customersCount={customers.length}
                    teamCount={team.length}
                    onEntitlementsChanged={(planCode, planName) => {
                      const typedCode = (planCode === 'starter' || planCode === 'business' ? planCode : 'free') as PlanCode
                      setSubscription((prev) => ({ ...prev, planCode: typedCode, planName }))
                    }}
                    onNotify={notify}
                  />
                )}

                {settingsTab === 'profile' && (
                  <form className="spacious-settings-stack" onSubmit={handleSaveBusinessSettings}>
                    <section className="dash-card spacious-card">
                      <div className="profile-hero-header">
                        <span className="profile-hero-avatar">{userLetter}</span>
                        <div>
                          <h2>{business.name}</h2>
                          <p>
                            {business.category} • {business.city}, {business.country} •{' '}
                            <strong>{activePlan.name}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="profile-fields-grid">
                        <div className="dash-field">
                          <label htmlFor="set-biz">Business Name</label>
                          <input id="set-biz" type="text" value={business.name} onChange={(e) => setBusiness((b) => ({ ...b, name: e.target.value }))} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-owner">Owner Full Name</label>
                          <input id="set-owner" type="text" value={business.ownerFullName} onChange={(e) => setBusiness((b) => ({ ...b, ownerFullName: e.target.value }))} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-cat">Business Category</label>
                          <select id="set-cat" value={business.category} onChange={(e) => setBusiness((b) => ({ ...b, category: e.target.value }))}>
                            <option>Fashion &amp; Apparel</option>
                            <option>Shoes &amp; Accessories</option>
                            <option>Beauty &amp; Cosmetics</option>
                            <option>Electronics &amp; Gadgets</option>
                            <option>Food &amp; Catering</option>
                            <option>Other Retail</option>
                          </select>
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-email">Business Email</label>
                          <input id="set-email" type="email" value={business.email} onChange={(e) => setBusiness((b) => ({ ...b, email: e.target.value }))} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-phone">Phone Number</label>
                          <input id="set-phone" type="tel" value={business.phone} onChange={(e) => setBusiness((b) => ({ ...b, phone: e.target.value }))} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-wa">WhatsApp Number</label>
                          <input id="set-wa" type="tel" value={business.whatsappNumber} onChange={(e) => setBusiness((b) => ({ ...b, whatsappNumber: e.target.value }))} />
                        </div>
                      </div>
                    </section>

                    <section className="dash-card spacious-card">
                      <h2 className="section-title-icon">
                        <TruckIcon />
                        <span>Location, Preferences &amp; Delivery</span>
                      </h2>
                      <div className="profile-fields-grid">
                        <div className="dash-field">
                          <label htmlFor="set-loc">Physical Address</label>
                          <input id="set-loc" type="text" value={business.location} onChange={(e) => setBusiness((b) => ({ ...b, location: e.target.value }))} />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-curr">Default Currency</label>
                          <select id="set-curr" value={business.currency} onChange={(e) => setBusiness((b) => ({ ...b, currency: e.target.value }))}>
                            <option value="UGX">UGX — Ugandan Shilling</option>
                            <option value="KES">KES — Kenyan Shilling</option>
                            <option value="TZS">TZS — Tanzanian Shilling</option>
                            <option value="USD">USD — US Dollar</option>
                          </select>
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-dfee">Default Delivery Fee ({business.currency})</label>
                          <input
                            id="set-dfee"
                            type="number"
                            min={0}
                            value={business.defaultDeliveryFee}
                            onChange={(e) => setBusiness((b) => ({ ...b, defaultDeliveryFee: Number(e.target.value) || 0 }))}
                          />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="set-desc">Business Description</label>
                          <input
                            id="set-desc"
                            type="text"
                            placeholder="Short description printed on receipts & profile"
                            value={business.description}
                            onChange={(e) => setBusiness((b) => ({ ...b, description: e.target.value }))}
                          />
                        </div>
                      </div>

                      <div className="form-footer-actions form-footer-actions--bordered">
                        <button type="button" className="dash-outline-btn" onClick={onSignOut}>Log Out</button>
                        <button type="submit" className="dash-navy-btn">Save Profile Changes</button>
                      </div>
                    </section>
                  </form>
                )}

                {settingsTab === 'notifications' && (
                  <section className="dash-card spacious-card">
                    <h2 className="section-title-icon">
                      <BellIcon />
                      <span>Notification Channels &amp; Alerts</span>
                    </h2>
                    <div className="settings-integration-row">
                      <div>
                        <strong>Email Delivery (Brevo SMTP)</strong>
                        <span>smtp-relay.brevo.com • Port 587 • caabff001@smtp-brevo.com</span>
                      </div>
                      <label className="toggle-pill">
                        <input type="checkbox" checked={business.notifyEmail} onChange={(e) => setBusiness((b) => ({ ...b, notifyEmail: e.target.checked }))} />
                        <span>{business.notifyEmail ? 'Enabled' : 'Off'}</span>
                      </label>
                    </div>
                    <div className="settings-integration-row">
                      <div>
                        <strong>SMS Verification &amp; Reminders (Yoola SMS)</strong>
                        <span>Instant OTP &amp; payment reminder dispatch</span>
                      </div>
                      <label className="toggle-pill">
                        <input type="checkbox" checked={business.notifySms} onChange={(e) => setBusiness((b) => ({ ...b, notifySms: e.target.checked }))} />
                        <span>{business.notifySms ? 'Enabled' : 'Off'}</span>
                      </label>
                    </div>
                    <div className="settings-integration-row">
                      <div>
                        <strong>New Order Alerts</strong>
                        <span>Notify immediately when a new customer order is registered</span>
                      </div>
                      <label className="toggle-pill">
                        <input type="checkbox" checked={business.notifyOrderAlerts} onChange={(e) => setBusiness((b) => ({ ...b, notifyOrderAlerts: e.target.checked }))} />
                        <span>{business.notifyOrderAlerts ? 'Enabled' : 'Off'}</span>
                      </label>
                    </div>
                    <div className="settings-integration-row">
                      <div>
                        <strong>Payment Reminder Alerts</strong>
                        <span>Flag partially paid &amp; overdue customer balances</span>
                      </div>
                      <label className="toggle-pill">
                        <input type="checkbox" checked={business.notifyPaymentReminders} onChange={(e) => setBusiness((b) => ({ ...b, notifyPaymentReminders: e.target.checked }))} />
                        <span>{business.notifyPaymentReminders ? 'Enabled' : 'Off'}</span>
                      </label>
                    </div>
                    <div className="form-footer-actions form-footer-actions--bordered">
                      <button type="button" className="dash-navy-btn" onClick={() => handleSaveBusinessSettings()}>
                        Save Notification Preferences
                      </button>
                    </div>
                  </section>
                )}

                {settingsTab === 'team' && (
                  <section className="dash-card form-section-card">
                    <h2 className="section-title-icon">
                      <NavCustomersIcon />
                      <span>Team Members</span>
                    </h2>
                    <form className="team-invite-bar" onSubmit={handleInviteMember}>
                      <input type="text" required placeholder="Full name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
                      <input type="email" required placeholder="staff@yourstore.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                      <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}>
                        <option value="Manager">Manager</option>
                        <option value="Salesperson">Salesperson</option>
                        <option value="Accountant">Accountant</option>
                      </select>
                      <button type="submit" className="dash-blue-btn">+ Invite</button>
                    </form>
                    <div className="dash-table-scroll">
                      <table className="dash-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th className="th-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {team.map((member) => (
                            <tr key={member.id}>
                              <td className="td-strong">{member.fullName}</td>
                              <td className="td-muted">{member.email}</td>
                              <td>{member.role}</td>
                              <td><span className="status-badge status-badge--delivered">{member.status}</span></td>
                              <td className="td-right">
                                {member.role !== 'Owner' && (
                                  <button type="button" className="icon-act-btn icon-act-btn--delete" onClick={() => handleRemoveMember(member.id)}>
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
                )}

                {settingsTab === 'legal' && (
                  <div className="spacious-settings-stack">
                    <form className="dash-card spacious-card" onSubmit={handleSubmitSupportTicket}>
                      <h2 className="section-title-icon">
                        <BellIcon />
                        <span>Contact STRIZH Support</span>
                      </h2>
                      <div className="profile-fields-grid">
                        <div className="dash-field">
                          <label htmlFor="sup-subj">Subject</label>
                          <input
                            id="sup-subj"
                            type="text"
                            required
                            placeholder="e.g. Subscription payment verification help"
                            value={supportSubject}
                            onChange={(e) => setSupportSubject(e.target.value)}
                          />
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sup-cat">Category</label>
                          <select id="sup-cat" value={supportCategory} onChange={(e) => setSupportCategory(e.target.value)}>
                            <option value="Billing">Billing &amp; Verification</option>
                            <option value="Technical">Technical Support</option>
                            <option value="Account">Account &amp; Security</option>
                            <option value="General">General Question</option>
                          </select>
                        </div>
                        <div className="dash-field">
                          <label htmlFor="sup-prio">Priority</label>
                          <select id="sup-prio" value={supportPriority} onChange={(e) => setSupportPriority(e.target.value)}>
                            <option value="low">Low</option>
                            <option value="normal">Normal</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                        </div>
                      </div>
                      <div className="dash-field">
                        <label htmlFor="sup-body">Message</label>
                        <textarea
                          id="sup-body"
                          rows={3}
                          required
                          style={{ padding: 12, borderRadius: 9, border: '1.25px solid #d5deec' }}
                          placeholder="Describe your issue or share your payment reference..."
                          value={supportBody}
                          onChange={(e) => setSupportBody(e.target.value)}
                        />
                      </div>
                      <div className="form-footer-actions">
                        <button type="submit" className="dash-navy-btn" disabled={sendingSupport}>
                          {sendingSupport ? 'Sending…' : 'Submit Support Request'}
                        </button>
                      </div>
                    </form>

                    <section className="dash-card form-section-card">
                      <h2 className="section-title-icon">
                        <InvoiceIcon />
                        <span>Legal Protection, Terms &amp; Privacy Policy</span>
                      </h2>
                      <p className="empty-inline-note">
                        Review STRIZH Orders&apos; company-protective Terms of Service (liability caps, indemnification,
                        non-intermediary disclaimers, arbitration &amp; class-action waiver) and Privacy Policy.
                      </p>
                      <div className="legal-quick-cards">
                        <button type="button" className="quick-action-btn" onClick={() => setLegalDoc('terms')}>
                          <InvoiceIcon />
                          <span>Read Terms of Service</span>
                        </button>
                        <button type="button" className="quick-action-btn" onClick={() => setLegalDoc('privacy')}>
                          <InvoiceIcon />
                          <span>Read Privacy &amp; Data Protection Policy</span>
                        </button>
                      </div>
                    </section>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 10. SUBSCRIPTION PLANS (Mobile Screen 9 + Desktop 3-Tier) ==================== */}
          {section === 'subscription' && (
            <div className="dash-view anim-dash-enter">
              {/* Mobile Exact Screen 9 Layout (Featured Dark Business Plan Card + Current Plan Card) */}
              <div className="mobile-only-block mobile-list-stack">
                <div className="sub-featured-dark-card">
                  <div className="sfdc-top">
                    <CrownIcon />
                    <div>
                      <h2>Business Plan</h2>
                      <p>UGX 25,000 / month</p>
                    </div>
                  </div>
                  <ul className="plan-perks plan-perks--dark">
                    <li>Unlimited orders</li>
                    <li>Advanced reports</li>
                    <li>Priority support</li>
                  </ul>
                  <button
                    type="button"
                    className="mobile-green-cta"
                    onClick={() => handleSwitchPlan('business')}
                  >
                    {subscription.planCode === 'business' ? 'Active Plan ✓' : 'Upgrade Plan'}
                  </button>
                </div>

                <div className="dash-card current-plan-mini">
                  <div className="cpm-header">
                    <strong>Current Plan</strong>
                    <span className="status-badge status-badge--delivered">{activePlan.shortName}</span>
                  </div>
                  <p className="cpm-plan-title">{activePlan.name}</p>
                  <p className="cpm-plan-sub">
                    {activePlan.maxMonthlyOrders ? `${activePlan.maxMonthlyOrders} orders per month` : 'Unlimited orders per month'}
                    {' '}({monthlyOrdersUsed} used)
                  </p>
                  <button
                    type="button"
                    className="cpm-note cpm-note-btn"
                    onClick={() => setShowUpgradeModal(true)}
                  >
                    <InfoCircleIcon />
                    <span>Upgrade Anytime — Compare All 3 Plans</span>
                  </button>
                </div>
              </div>

              {/* Desktop Full 48-Hour Verification Billing & Plans */}
              <div className="desktop-only-flex">
                <div className="dash-page-head">
                  <div>
                    <h1>Subscription &amp; Billing</h1>
                    <p>
                      Submit Mobile Money or Bank payments for manual verification and receive eligible 48-hour temporary paid access.
                    </p>
                  </div>
                </div>
                <CustomerBillingPanel
                  businessId={business.id}
                  isLiveDb={isLiveDb}
                  monthlyOrdersUsed={monthlyOrdersUsed}
                  activeProductsCount={activeProductsCount}
                  customersCount={customers.length}
                  teamCount={team.length}
                  onEntitlementsChanged={(planCode, planName) => {
                    const typedCode = (planCode === 'starter' || planCode === 'business' ? planCode : 'free') as PlanCode
                    setSubscription((prev) => ({ ...prev, planCode: typedCode, planName }))
                  }}
                  onNotify={notify}
                />
              </div>
            </div>
          )}

          {/* ==================== 11. REAL DELETABLE NOTIFICATIONS FEED (Screen 10) ==================== */}
          {section === 'notifications' && (
            <div className="dash-view anim-dash-enter">
              <div className="dash-page-head">
                <div className="desktop-only-block">
                  <h1>Notifications</h1>
                  <p>{unreadNotifCount} unread alerts • Click any item to mark read or delete</p>
                </div>
                <div className="notif-toolbar-actions">
                  <button type="button" className="dash-outline-btn btn-sm" onClick={handleMarkAllNotifsRead}>
                    Mark All Read
                  </button>
                  <button type="button" className="dash-outline-btn btn-sm" onClick={handleClearReadNotifs}>
                    Clear Read
                  </button>
                </div>
              </div>

              <div className="settings-tabs notif-underline-tabs" role="tablist">
                {(['All', 'Orders', 'Payments'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={notifFilter === tab}
                    className={`settings-tab-btn ${notifFilter === tab ? 'settings-tab-btn--active' : ''}`}
                    onClick={() => setNotifFilter(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="dash-card notif-feed-card">
                {notificationsFeed.map((item) => (
                  <div
                    className={`notif-row ${!item.isRead ? 'notif-row--unread' : ''}`}
                    key={item.id}
                    onClick={() => !item.isRead && handleMarkNotifRead(item.id)}
                  >
                    <span
                      className={`msl-icon msl-icon--${
                        item.category === 'Payments'
                          ? 'blue'
                          : item.category === 'Delivery'
                            ? 'amber'
                            : item.category === 'Subscription'
                              ? 'cyan'
                              : 'green'
                      }`}
                    >
                      {item.category === 'Payments' ? (
                        <NavPaymentsIcon />
                      ) : item.category === 'Delivery' ? (
                        <TruckIcon />
                      ) : item.category === 'Subscription' ? (
                        <InfoCircleIcon />
                      ) : item.title.toLowerCase().includes('delivered') ? (
                        <CheckCircleSolidIcon />
                      ) : (
                        <CartKpiIcon />
                      )}
                    </span>
                    <div className="notif-copy">
                      <div className="notif-title-line">
                        <strong>{item.title}</strong>
                        {!item.isRead && <span className="notif-unread-dot" aria-label="Unread" />}
                      </div>
                      <span>{item.message}</span>
                      <small>{item.createdAtLabel}</small>
                    </div>
                    <button
                      type="button"
                      className="icon-act-btn icon-act-btn--delete"
                      title="Delete notification"
                      aria-label={`Delete notification ${item.title}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        handleDeleteNotif(item.id)
                      }}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
                {notificationsFeed.length === 0 && (
                  <p className="td-empty">You&apos;re all caught up — no notifications here.</p>
                )}
              </div>
            </div>
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar (Matches Uploaded Mobile UI Sheet!) */}
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          <button
            type="button"
            className={`mbn-item ${section === 'overview' ? 'mbn-item--active' : ''}`}
            onClick={() => navigateTo('overview')}
          >
            <NavDashboardIcon />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`mbn-item ${activeNavKey === 'orders' ? 'mbn-item--active' : ''}`}
            onClick={() => navigateTo('orders')}
          >
            <NavOrdersIcon />
            <span>Orders</span>
          </button>
          <button
            type="button"
            className={`mbn-item ${activeNavKey === 'customers' ? 'mbn-item--active' : ''}`}
            onClick={() => navigateTo('customers')}
          >
            <NavCustomersIcon />
            <span>Customers</span>
          </button>
          <button
            type="button"
            className={`mbn-item ${['products', 'payments', 'reports', 'settings', 'subscription', 'notifications'].includes(section) ? 'mbn-item--active' : ''}`}
            onClick={() => setSidebarOpen(true)}
          >
            <MenuIcon />
            <span>More</span>
          </button>
        </nav>
      </div>

      {/* ==================== POS INVOICE / PAYMENT RECEIPT, REMINDER & PLAN LIMIT MODALS ==================== */}
      <PosInvoiceModal
        order={showInvoiceModal ? selectedOrder ?? null : null}
        payment={receiptPayment}
        business={business}
        onClose={() => {
          setShowInvoiceModal(false)
          setReceiptPayment(null)
        }}
        onShareWhatsApp={() => handleShareWhatsApp(selectedOrder, receiptPayment)}
      />

      <ReminderModal
        open={Boolean(reminderTarget)}
        recipientName={reminderTarget?.name ?? ''}
        recipientPhone={reminderTarget?.phone ?? ''}
        businessName={business.name}
        order={reminderTarget?.order}
        onClose={() => setReminderTarget(null)}
        onResult={notify}
      />

      {limitModal && (
        <div className="dash-modal-backdrop" onClick={() => setLimitModal(null)}>
          <div className="dash-modal limit-upgrade-modal" onClick={(event) => event.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{limitModal.title}</h3>
              <button type="button" className="modal-close-btn" onClick={() => setLimitModal(null)}>×</button>
            </div>
            <div className="limit-usage-badge">{limitModal.usageLabel}</div>
            <p className="upgrade-copy">{limitModal.message}</p>

            <div className="limit-plan-highlight">
              <div className="ptc-title-row">
                <strong>{PLANS[limitModal.recommended].shortName}</strong>
                <span className="ptc-badge">{PLANS[limitModal.recommended].priceLabel}{PLANS[limitModal.recommended].periodLabel}</span>
              </div>
              <ul className="ptc-features">
                {PLANS[limitModal.recommended].highlights.slice(0, 4).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="form-footer-actions">
              <button type="button" className="dash-outline-btn" onClick={() => setLimitModal(null)}>
                Not Now
              </button>
              <button
                type="button"
                className="dash-blue-btn"
                onClick={() => {
                  const next = limitModal.recommended
                  setLimitModal(null)
                  handleSwitchPlan(next)
                }}
              >
                Upgrade to {PLANS[limitModal.recommended].shortName}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCustomerModal && (
        <div className="dash-modal-backdrop" onClick={() => setShowCustomerModal(false)}>
          <form className="dash-modal" onSubmit={handleAddCustomer} onClick={(event) => event.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>Add Customer</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowCustomerModal(false)}>×</button>
            </div>
            <div className="dash-field">
              <label htmlFor="modal-cust-name">Full Name</label>
              <input id="modal-cust-name" type="text" required placeholder="e.g. Sarah Kate" value={custName} onChange={(e) => setCustName(e.target.value)} />
            </div>
            <div className="dash-field">
              <label htmlFor="modal-cust-phone">Phone Number</label>
              <input id="modal-cust-phone" type="tel" required placeholder="+256 700 123456" value={custPhone} onChange={(e) => setCustPhone(e.target.value)} />
            </div>
            <div className="dash-field">
              <label htmlFor="modal-cust-email">Email Address (Optional)</label>
              <input id="modal-cust-email" type="email" placeholder="sarah@example.com" value={custEmail} onChange={(e) => setCustEmail(e.target.value)} />
            </div>
            <div className="dash-field">
              <label htmlFor="modal-cust-loc">Delivery Address</label>
              <input id="modal-cust-loc" type="text" placeholder="Kampala" value={custLocation} onChange={(e) => setCustLocation(e.target.value)} />
            </div>
            <div className="form-footer-actions">
              <button type="button" className="dash-outline-btn" onClick={() => setShowCustomerModal(false)}>Cancel</button>
              <button type="submit" className="dash-navy-btn">Save Customer</button>
            </div>
          </form>
        </div>
      )}

      {showProductModal && (
        <div className="dash-modal-backdrop" onClick={() => setShowProductModal(false)}>
          <form className="dash-modal" onSubmit={handleSaveProduct} onClick={(event) => event.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{editingProductId ? 'Edit Product' : 'Add Product'}</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowProductModal(false)}>×</button>
            </div>
            <div className="payment-form-grid">
              <div className="dash-field">
                <label htmlFor="modal-prod-name">Product Name</label>
                <input id="modal-prod-name" type="text" required placeholder="e.g. Sports Shoes" value={prodName} onChange={(e) => setProdName(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="modal-prod-sku">SKU (Optional)</label>
                <input id="modal-prod-sku" type="text" placeholder="e.g. SH-001" value={prodSku} onChange={(e) => setProdSku(e.target.value)} />
              </div>
            </div>
            <div className="dash-field">
              <label htmlFor="modal-prod-desc">Description (Optional)</label>
              <input id="modal-prod-desc" type="text" placeholder="Short product details" value={prodDesc} onChange={(e) => setProdDesc(e.target.value)} />
            </div>
            <div className="dash-field">
              <label htmlFor="modal-prod-img">Product Image (Cloudflare R2)</label>
              <input
                id="modal-prod-img"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingImage}
                onChange={(e) => handleUploadProductImage(e.target.files?.[0] ?? null)}
              />
              {prodImageUrl && <small className="upload-url-hint">Uploaded: {prodImageUrl}</small>}
            </div>
            <div className="payment-form-grid">
              <div className="dash-field">
                <label htmlFor="modal-prod-price">Price (UGX)</label>
                <input id="modal-prod-price" type="text" inputMode="numeric" required placeholder="60000" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} />
              </div>
              <div className="dash-field">
                <label htmlFor="modal-prod-stock">Stock</label>
                <input id="modal-prod-stock" type="number" min={0} required value={prodStock} onChange={(e) => setProdStock(e.target.value)} />
              </div>
            </div>
            <div className="payment-form-grid">
              <div className="dash-field">
                <label htmlFor="modal-prod-art">Category</label>
                <select id="modal-prod-art" value={prodArtwork} onChange={(e) => setProdArtwork(e.target.value as ProductItem['artwork'])}>
                  <option value="shoes">Sports Shoes</option>
                  <option value="tshirt">T-Shirt</option>
                  <option value="hoodie">Hoodie</option>
                  <option value="bag">Handbag</option>
                  <option value="phone">Phone Case</option>
                  <option value="cap">Cap</option>
                </select>
              </div>
              <div className="dash-field">
                <label htmlFor="modal-prod-status">Status</label>
                <select id="modal-prod-status" value={prodStatus} onChange={(e) => setProdStatus(e.target.value as ProductStatus)}>
                  <option value="Active">Active</option>
                  <option value="Low Stock">Low Stock</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="form-footer-actions">
              <button type="button" className="dash-outline-btn" onClick={() => setShowProductModal(false)}>Cancel</button>
              <button type="submit" className="dash-navy-btn">{editingProductId ? 'Save Changes' : 'Add Product'}</button>
            </div>
          </form>
        </div>
      )}

      {showUpgradeModal && (
        <div className="dash-modal-backdrop" onClick={() => setShowUpgradeModal(false)}>
          <div className="dash-modal" onClick={(event) => event.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>Choose Your Plan</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowUpgradeModal(false)}>×</button>
            </div>
            <div className="modal-plan-list">
              {PLAN_LIST.map((plan) => {
                const isCurrent = subscription.planCode === plan.code
                return (
                  <div key={plan.code} className={`modal-plan-row ${isCurrent ? 'modal-plan-row--active' : ''}`}>
                    <div>
                      <strong>{plan.name} — {plan.priceLabel} {plan.periodLabel}</strong>
                      <span>{plan.tagline}</span>
                    </div>
                    <button
                      type="button"
                      disabled={isCurrent}
                      className={isCurrent ? 'dash-outline-btn btn-sm' : 'dash-blue-btn btn-sm'}
                      onClick={() => handleSwitchPlan(plan.code)}
                    >
                      {isCurrent ? 'Active' : 'Select'}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {showBillingModal && (
        <div className="dash-modal-backdrop" onClick={() => setShowBillingModal(false)}>
          <div className="dash-modal" onClick={(event) => event.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>Billing History</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowBillingModal(false)}>×</button>
            </div>
            <div className="order-summary-lines">
              <div className="summary-line">
                <span>Dec 23, 2026 — Business Plan</span>
                <strong>UGX 25,000</strong>
              </div>
              <div className="summary-line">
                <span>Nov 23, 2026 — Business Plan</span>
                <strong>UGX 25,000</strong>
              </div>
            </div>
            <div className="form-footer-actions">
              <button type="button" className="dash-navy-btn" onClick={() => setShowBillingModal(false)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
