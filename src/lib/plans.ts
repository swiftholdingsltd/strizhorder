export type PlanCode = 'free' | 'starter' | 'business'

export type PlanDefinition = {
  code: PlanCode
  name: string
  shortName: string
  badge?: string
  priceUgx: number
  priceLabel: string
  periodLabel: string
  tagline: string
  target: string
  maxProducts: number | null
  maxCustomers: number | null
  maxMonthlyOrders: number | null
  maxTeamMembers: number
  canExport: boolean
  hasAdvancedReports: boolean
  hasStaffRoles: boolean
  hasAuditLogs: boolean
  hasPrioritySupport: boolean
  highlights: string[]
}

export const PLANS: Record<PlanCode, PlanDefinition> = {
  free: {
    code: 'free',
    name: 'Free Plan',
    shortName: 'Free',
    priceUgx: 0,
    priceLabel: 'UGX 0',
    periodLabel: 'Forever free',
    tagline: 'For beginners testing the platform.',
    target: 'New sellers, small WhatsApp businesses & testing STRIZH Orders',
    maxProducts: 10,
    maxCustomers: 30,
    maxMonthlyOrders: 20,
    maxTeamMembers: 1,
    canExport: false,
    hasAdvancedReports: false,
    hasStaffRoles: false,
    hasAuditLogs: false,
    hasPrioritySupport: false,
    highlights: [
      'Up to 10 products',
      'Up to 30 customers',
      '20 orders / month',
      'Record payments & track deliveries',
      'WhatsApp order & invoice sharing',
      'Basic sales & order summaries',
      'Owner account only',
    ],
  },
  starter: {
    code: 'starter',
    name: 'Starter Plan',
    shortName: 'Starter',
    badge: 'Popular for Sellers',
    priceUgx: 10000,
    priceLabel: 'UGX 10,000',
    periodLabel: '/ month',
    tagline: 'For individual sellers managing regular orders.',
    target: 'Growing sellers needing higher capacity & advanced reporting',
    maxProducts: null,
    maxCustomers: null,
    maxMonthlyOrders: 200,
    maxTeamMembers: 1,
    canExport: true,
    hasAdvancedReports: true,
    hasStaffRoles: false,
    hasAuditLogs: false,
    hasPrioritySupport: false,
    highlights: [
      'Unlimited products',
      'Unlimited customers',
      '200 orders / month',
      'PDF & CSV report exports',
      'Sales by source & payment breakdown',
      'Outstanding balances & top products',
      'Full searchable order history',
    ],
  },
  business: {
    code: 'business',
    name: 'Business Plan',
    shortName: 'Business',
    badge: 'Recommended',
    priceUgx: 25000,
    priceLabel: 'UGX 25,000',
    periodLabel: '/ month',
    tagline: 'For established sellers with higher order volumes and staff.',
    target: 'Established boutiques, retailers & teams with multiple staff',
    maxProducts: null,
    maxCustomers: null,
    maxMonthlyOrders: null,
    maxTeamMembers: 5,
    canExport: true,
    hasAdvancedReports: true,
    hasStaffRoles: true,
    hasAuditLogs: true,
    hasPrioritySupport: true,
    highlights: [
      'Unlimited orders, products & customers',
      'Up to 5 staff accounts (Owner, Manager, Salesperson, Accountant)',
      'Staff accountability & audit logs',
      'Full analytics, PDF & CSV exports',
      'Advanced delivery assignment & tracking',
      'Priority support',
    ],
  },
}

export const PLAN_LIST: PlanDefinition[] = [PLANS.free, PLANS.starter, PLANS.business]

export const PLAN_COMPARISON_ROWS: { capability: string; free: string; starter: string; business: string }[] = [
  { capability: 'Price / month', free: 'UGX 0', starter: 'UGX 10,000', business: 'UGX 25,000' },
  { capability: 'Businesses', free: '1', starter: '1', business: '1' },
  { capability: 'Products', free: '10', starter: 'Unlimited', business: 'Unlimited' },
  { capability: 'Customers', free: '30', starter: 'Unlimited', business: 'Unlimited' },
  { capability: 'Orders / month', free: '20', starter: '200', business: 'Unlimited' },
  { capability: 'Payment recording', free: 'Yes', starter: 'Yes', business: 'Yes' },
  { capability: 'Order tracking', free: 'Yes', starter: 'Yes', business: 'Yes' },
  { capability: 'Delivery tracking', free: 'Basic', starter: 'Full', business: 'Advanced' },
  { capability: 'Dashboard', free: 'Basic', starter: 'Advanced', business: 'Customizable' },
  { capability: 'Reports', free: 'Basic', starter: 'Advanced', business: 'Full' },
  { capability: 'PDF / CSV export', free: 'No', starter: 'Yes', business: 'Yes' },
  { capability: 'WhatsApp sharing', free: 'Yes', starter: 'Yes', business: 'Yes' },
  { capability: 'Team members', free: '1', starter: '1', business: 'Up to 5' },
  { capability: 'Staff permissions', free: 'No', starter: 'No', business: 'Yes' },
  { capability: 'Audit logs', free: 'Basic', starter: 'Basic', business: 'Advanced' },
  { capability: 'Priority support', free: 'No', starter: 'No', business: 'Yes' },
]
