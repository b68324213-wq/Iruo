export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type AppRoute = 'home' | 'send' | 'bills' | 'activity' | 'profile' | 'admin';

export type KycTier = 'Basic' | 'Verified' | 'Plus';

export type TransactionType = 'p2p' | 'bill_payment' | 'cash_in' | 'admin_adjustment';

export interface WalletDoc {
  id: string;
  ownerUid: string;
  displayName: string;
  walletTag: string;
  avatarColor: string;
  balance: number;
  currency: 'PHP';
  kycTier: KycTier;
  isDemoPeer: boolean;
  lastTxId: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserPrivateDoc {
  uid: string;
  email: string;
  mobileNumber: string;
  mpinHash: string;
  requireMpin: boolean;
  requireBiometric?: boolean;
  biometricThreshold?: number;
  updatedAt: unknown;
}

export interface DirectoryProfileDoc {
  uid: string;
  displayName: string;
  walletTag: string;
  avatarColor: string;
  isDiscoverable: boolean;
  isDemoPeer: boolean;
  updatedAt: unknown;
}

export interface WalletTransactionDoc {
  id: string;
  type: TransactionType;
  senderUid: string;
  senderName: string;
  senderTag: string;
  recipientUid: string;
  recipientName: string;
  recipientTag: string;
  participantUids: string[];
  amount: number;
  fee: number;
  cashbackAmount: number;
  note: string;
  category: string;
  billerId: string;
  accountNumber: string;
  channel: string;
  referenceNo: string;
  status: 'completed';
  createdAt: unknown;
}

export interface SavedBillerDoc {
  id: string;
  ownerUid: string;
  billerId: string;
  billerName: string;
  category: string;
  accountNumber: string;
  nickname: string;
  createdAt: unknown;
}

export interface BillerCatalogItem {
  id: string;
  name: string;
  category: 'Electricity' | 'Water' | 'Telco & Fiber' | 'Government' | 'Cable & TV';
  accountLabel: string;
  accountPlaceholder: string;
  cashbackRate: number;
  accentBg: string;
  accentText: string;
}

export interface CashInChannel {
  id: string;
  name: string;
  subtitle: string;
  fee: number;
}
