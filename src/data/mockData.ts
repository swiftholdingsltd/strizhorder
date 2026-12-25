export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Ready'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'

export type DeliveryStatus = 'Awaiting Dispatch' | 'Dispatched' | 'Delivered' | 'Failed' | 'Returned'
export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid'
export type OrderSource = 'WhatsApp' | 'Instagram' | 'TikTok' | 'Facebook' | 'Walk-in' | 'Other'
export type PaymentMethod = 'MTN Mobile Money' | 'Airtel Money' | 'Bank Transfer' | 'Cash' | 'Other'
export type ProductStatus = 'Active' | 'Low Stock' | 'Inactive' | 'Archived'
export type NotificationCategory = 'Orders' | 'Payments' | 'Delivery' | 'Subscription' | 'Security'

export type OrderStatusLog = {
  id: string
  previousStatus: string | null
  newStatus: string
  note?: string
  createdAt: string
}

export type OrderItem = {
  id: string
  dbId?: string
  customerId?: string
  customerName: string
  customerShort: string
  phone: string
  source: OrderSource
  deliveryType?: 'delivery' | 'pickup'
  deliveryPerson?: string
  deliveryStatus?: DeliveryStatus
  product: string
  productArtwork?: ProductItem['artwork']
  quantity: number
  unitPrice: number
  subtotal?: number
  discount?: number
  deliveryFee?: number
  amount: number
  paidAmount: number
  paymentStatus?: PaymentStatus
  status: OrderStatus
  date: string
  orderedAtIso?: string
  location: string
  notes?: string
  statusHistory?: OrderStatusLog[]
}

export type CustomerItem = {
  id: string
  name: string
  phone: string
  email?: string
  location?: string
  notes?: string
  totalSpent: number
  ordersCount: number
  lastOrder: string
}

export type ProductItem = {
  id: string
  name: string
  description?: string
  sku?: string
  price: number
  artwork: 'shoes' | 'tshirt' | 'hoodie' | 'cap' | 'bag' | 'phone'
  imageUrl?: string
  stock: number
  status: ProductStatus
}

export type PaymentRecord = {
  id: string
  orderId: string
  orderDbId?: string
  customerName: string
  amount: number
  method: PaymentMethod
  transactionReference?: string
  date: string
  notes?: string
}

export type AppNotification = {
  id: string
  category: NotificationCategory
  title: string
  message: string
  isRead: boolean
  relatedOrderId?: string
  createdAtLabel: string
}

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
]

export const ALL_ORDER_SOURCES: OrderSource[] = [
  'WhatsApp',
  'Instagram',
  'TikTok',
  'Facebook',
  'Walk-in',
  'Other',
]

export const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'MTN Mobile Money',
  'Airtel Money',
  'Bank Transfer',
  'Cash',
  'Other',
]

export const INITIAL_ORDERS: OrderItem[] = [
  {
    id: '#ORD-0024',
    customerName: 'Sarah Kate',
    customerShort: 'Sarah K.',
    phone: '+256 700 123456',
    source: 'WhatsApp',
    deliveryType: 'delivery',
    deliveryPerson: 'Denis (Boda)',
    deliveryStatus: 'Awaiting Dispatch',
    product: '2 × Sports Shoes',
    productArtwork: 'shoes',
    quantity: 2,
    unitPrice: 60000,
    subtotal: 120000,
    discount: 0,
    deliveryFee: 0,
    amount: 120000,
    paidAmount: 50000,
    paymentStatus: 'Partially Paid',
    status: 'Pending',
    date: 'Dec 23, 2026',
    location: 'Kampala, Uganda',
    notes: 'Deposit from MTN Mobile Money',
    statusHistory: [
      { id: 'h1', previousStatus: null, newStatus: 'Pending', note: 'Order created via WhatsApp', createdAt: 'Dec 23, 2026 · 09:10 AM' },
    ],
  },
  {
    id: '#ORD-0023',
    customerName: 'John Doe',
    customerShort: 'John D.',
    phone: '+256 782 987654',
    source: 'Instagram',
    deliveryType: 'delivery',
    deliveryStatus: 'Delivered',
    product: '2 × T-Shirt',
    productArtwork: 'tshirt',
    quantity: 2,
    unitPrice: 40000,
    subtotal: 80000,
    amount: 80000,
    paidAmount: 80000,
    paymentStatus: 'Paid',
    status: 'Delivered',
    date: 'Dec 23, 2026',
    location: 'Ntinda, Kampala',
  },
  {
    id: '#ORD-0022',
    customerName: 'Peter Muwanguzi',
    customerShort: 'Peter M.',
    phone: '+256 710 555666',
    source: 'TikTok',
    deliveryType: 'delivery',
    deliveryStatus: 'Awaiting Dispatch',
    product: '2 × Hoodie',
    productArtwork: 'hoodie',
    quantity: 2,
    unitPrice: 100000,
    subtotal: 200000,
    amount: 200000,
    paidAmount: 150000,
    paymentStatus: 'Partially Paid',
    status: 'Processing',
    date: 'Dec 23, 2026',
    location: 'Entebbe',
  },
  {
    id: '#ORD-0021',
    customerName: 'Aisha Namirembe',
    customerShort: 'Aisha N.',
    phone: '+256 703 888999',
    source: 'WhatsApp',
    deliveryType: 'pickup',
    deliveryStatus: 'Delivered',
    product: 'Cap',
    productArtwork: 'cap',
    quantity: 1,
    unitPrice: 50000,
    subtotal: 50000,
    amount: 50000,
    paidAmount: 50000,
    paymentStatus: 'Paid',
    status: 'Delivered',
    date: 'Dec 22, 2026',
    location: 'Kololo, Kampala',
  },
  {
    id: '#ORD-0020',
    customerName: 'David Kiggundu',
    customerShort: 'David K.',
    phone: '+256 772 441122',
    source: 'Facebook',
    deliveryType: 'delivery',
    deliveryStatus: 'Delivered',
    product: 'Handbag',
    productArtwork: 'bag',
    quantity: 1,
    unitPrice: 120000,
    subtotal: 120000,
    amount: 120000,
    paidAmount: 120000,
    paymentStatus: 'Paid',
    status: 'Delivered',
    date: 'Dec 22, 2026',
    location: 'Bugolobi',
  },
]

export const INITIAL_CUSTOMERS: CustomerItem[] = [
  { id: 'c1', name: 'Sarah Kate', phone: '+256 700 123456', email: 'sarah@example.com', location: 'Kampala, Uganda', totalSpent: 320000, ordersCount: 4, lastOrder: 'Dec 23, 2026' },
  { id: 'c2', name: 'John Doe', phone: '+256 782 987654', email: 'john@example.com', location: 'Ntinda, Kampala', totalSpent: 280000, ordersCount: 3, lastOrder: 'Dec 22, 2026' },
  { id: 'c3', name: 'Peter Muwanguzi', phone: '+256 710 555666', location: 'Entebbe', totalSpent: 240000, ordersCount: 3, lastOrder: 'Dec 20, 2026' },
  { id: 'c4', name: 'Aisha Namirembe', phone: '+256 703 888999', location: 'Kololo, Kampala', totalSpent: 200000, ordersCount: 2, lastOrder: 'Dec 19, 2026' },
]

export const INITIAL_PRODUCTS: ProductItem[] = [
  { id: 'p1', name: 'Sports Shoes', sku: 'SH-001', description: 'Lightweight breathable sneakers', price: 60000, artwork: 'shoes', stock: 50, status: 'Active' },
  { id: 'p2', name: 'T-Shirt', sku: 'TS-002', description: '100% cotton crew neck tee', price: 40000, artwork: 'tshirt', stock: 100, status: 'Active' },
  { id: 'p3', name: 'Hoodie', sku: 'HD-003', description: 'Heavyweight fleece pullover hoodie', price: 80000, artwork: 'hoodie', stock: 75, status: 'Active' },
  { id: 'p4', name: 'Handbag', sku: 'HB-004', description: 'Structured everyday leatherette tote', price: 120000, artwork: 'bag', stock: 30, status: 'Active' },
  { id: 'p5', name: 'Phone Case', sku: 'PC-005', description: 'Shock-absorbing matte case', price: 20000, artwork: 'phone', stock: 200, status: 'Active' },
]

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  { id: 'pay1', orderId: '#ORD-0024', customerName: 'Sarah Kate', amount: 50000, method: 'MTN Mobile Money', transactionReference: 'MTN-882410', date: '2026-12-23', notes: 'Deposit from MTN' },
  { id: 'pay2', orderId: '#ORD-0023', customerName: 'John Doe', amount: 80000, method: 'Airtel Money', transactionReference: 'AIR-441209', date: '2026-12-23', notes: 'Full payment on delivery' },
  { id: 'pay3', orderId: '#ORD-0022', customerName: 'Peter Muwanguzi', amount: 150000, method: 'Bank Transfer', transactionReference: 'BNK-77102', date: '2026-12-23', notes: 'Partial advance' },
]

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: 'n1', category: 'Orders', title: 'New Order Created', message: '#ORD-0024 • Sarah Kate (UGX 120,000)', isRead: false, createdAtLabel: '2m ago' },
  { id: 'n2', category: 'Payments', title: 'Payment Received', message: 'UGX 50,000 via MTN Mobile Money for #ORD-0024', isRead: false, createdAtLabel: '5m ago' },
  { id: 'n3', category: 'Delivery', title: 'Order Dispatched', message: '#ORD-0023 handed to rider for delivery', isRead: true, createdAtLabel: '1h ago' },
  { id: 'n4', category: 'Subscription', title: 'Subscription Reminder', message: 'Your Business Plan renews on Jan 23, 2027', isRead: true, createdAtLabel: '2h ago' },
  { id: 'n5', category: 'Orders', title: 'Order Delivered', message: '#ORD-0021 marked as Delivered', isRead: true, createdAtLabel: '3h ago' },
]

export function computePaymentStatus(total: number, paid: number): PaymentStatus {
  if (paid <= 0) return 'Unpaid'
  if (paid >= total) return 'Paid'
  return 'Partially Paid'
}

export function formatUGX(amount: number): string {
  return `UGX ${Math.max(0, Math.round(amount)).toLocaleString('en-US')}`
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return 'S'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}
