import { BillerCatalogItem, CashInChannel } from '../types/wallet';

export const ADMIN_EMAIL = 'bir.bsp.gov.ph@gmail.com';

export const AVATAR_COLORS = [
  '#007DFE',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
];

export const BILLERS: BillerCatalogItem[] = [
  {
    id: 'meralco',
    name: 'Meralco',
    category: 'Electricity',
    accountLabel: 'Customer Account Number (CAN)',
    accountPlaceholder: '10-digit CAN (e.g. 1234567890)',
    cashbackRate: 0.03,
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentText: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'veco',
    name: 'Visayan Electric (VECO)',
    category: 'Electricity',
    accountLabel: 'Account ID',
    accountPlaceholder: 'e.g. 4029184712',
    cashbackRate: 0.03,
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentText: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'maynilad',
    name: 'Maynilad Water',
    category: 'Water',
    accountLabel: 'Contract Account Number',
    accountPlaceholder: '8-digit Contract No.',
    cashbackRate: 0.02,
    accentBg: 'bg-sky-50 dark:bg-sky-950/50',
    accentText: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'manila_water',
    name: 'Manila Water',
    category: 'Water',
    accountLabel: 'Contract Account Number',
    accountPlaceholder: '8-digit Contract No.',
    cashbackRate: 0.02,
    accentBg: 'bg-sky-50 dark:bg-sky-950/50',
    accentText: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'globe_postpaid',
    name: 'Globe Postpaid',
    category: 'Telco & Fiber',
    accountLabel: 'Mobile or Account Number',
    accountPlaceholder: '0917 XXX XXXX',
    cashbackRate: 0.05,
    accentBg: 'bg-blue-50 dark:bg-blue-950/50',
    accentText: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'pldt_home',
    name: 'PLDT Home Fiber',
    category: 'Telco & Fiber',
    accountLabel: 'PLDT Account Number',
    accountPlaceholder: '10-digit Account No.',
    cashbackRate: 0.04,
    accentBg: 'bg-rose-50 dark:bg-rose-950/50',
    accentText: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'converge_ict',
    name: 'Converge ICT',
    category: 'Telco & Fiber',
    accountLabel: 'Subscriber Account Number',
    accountPlaceholder: '13-digit Account No.',
    cashbackRate: 0.04,
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'smart_postpaid',
    name: 'Smart Postpaid',
    category: 'Telco & Fiber',
    accountLabel: 'Account or Mobile Number',
    accountPlaceholder: '0918 XXX XXXX',
    cashbackRate: 0.05,
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'sss_contrib',
    name: 'SSS Contribution',
    category: 'Government',
    accountLabel: 'PRN / SS Number',
    accountPlaceholder: '10-digit SS Number',
    cashbackRate: 0.01,
    accentBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    accentText: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'cignal_tv',
    name: 'Cignal TV',
    category: 'Cable & TV',
    accountLabel: 'Cignal Account Number',
    accountPlaceholder: '9-digit Account No.',
    cashbackRate: 0.03,
    accentBg: 'bg-violet-50 dark:bg-violet-950/50',
    accentText: 'text-violet-600 dark:text-violet-400',
  },
];

export const CASH_IN_CHANNELS: CashInChannel[] = [
  { id: 'bpi_online', name: 'BPI Online', subtitle: 'Linked bank · Instant credit', fee: 0 },
  { id: 'unionbank', name: 'UnionBank Direct', subtitle: 'Linked bank · Instant credit', fee: 0 },
  { id: 'bdo_unibank', name: 'BDO Unibank', subtitle: 'InstaPay transfer · Instant', fee: 0 },
  { id: 'cliqq_711', name: '7-Eleven CliQQ', subtitle: 'Over-the-counter barcode', fee: 0 },
  { id: 'debit_card', name: 'Visa / Mastercard Debit', subtitle: 'Local debit card cash-in', fee: 0 },
];

export const DEMO_PEERS = [
  {
    uid: 'demo_maria',
    displayName: 'Maria Santos',
    walletTag: '@maria.santos',
    avatarColor: '#007DFE',
    initialBalance: 18450.5,
  },
  {
    uid: 'demo_juan',
    displayName: 'Juan Dela Cruz',
    walletTag: '@juan.dc',
    avatarColor: '#059669',
    initialBalance: 9320.0,
  },
  {
    uid: 'demo_carlo',
    displayName: 'Carlo Mendoza',
    walletTag: '@carlo.m',
    avatarColor: '#D97706',
    initialBalance: 24100.75,
  },
  {
    uid: 'demo_sofia',
    displayName: 'Sofia Reyes',
    walletTag: '@sofia.reyes',
    avatarColor: '#7C3AED',
    initialBalance: 6780.25,
  },
];

export function formatPHP(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return (
    '₱ ' +
    safe.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function generateReferenceNo(): string {
  const digits = Math.floor(100000000 + Math.random() * 900000000);
  return `GC${digits}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function hashMpin(pin: string, uid: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`gcash_mpin:${uid}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function toDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (ts instanceof Date) return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  return new Date();
}

export function formatTimestamp(ts: unknown): string {
  const d = toDate(ts);
  return d.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
