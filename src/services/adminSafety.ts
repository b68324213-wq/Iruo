import { KycTier, WalletDoc } from '../types/wallet';
import { adminAdjustBalance as writeAdminAdjustment, adminUpdateKycTier as writeKycTier } from './walletService';

/** UI-side defense in depth; Firestore rules remain the authorization boundary. */
export async function adminAdjustOtherWallet(params: {
  adminUid: string;
  adminName: string;
  adminTag: string;
  targetWallet: WalletDoc;
  mode: 'credit' | 'debit' | 'set';
  amount: number;
}): Promise<void> {
  if (!params.adminUid || params.targetWallet.ownerUid === params.adminUid) {
    throw new Error('Admin adjustments cannot be applied to your own wallet.');
  }
  if (!Number.isFinite(params.amount) || params.amount < 0 || params.amount > 500000 || (params.mode !== 'set' && params.amount === 0)) {
    throw new Error('Enter an amount between ₱1.00 and ₱500,000.00.');
  }
  if (params.mode === 'set' && params.amount > 100000000) {
    throw new Error('Wallet balance exceeds the supported limit.');
  }
  await writeAdminAdjustment(params);
}

export async function reviewWalletKyc(walletId: string, tier: Exclude<KycTier, 'Basic'>): Promise<void> {
  if (tier !== 'Verified' && tier !== 'Plus') {
    throw new Error('KYC review supports Verified or Plus tiers only.');
  }
  await writeKycTier(walletId, tier);
}
