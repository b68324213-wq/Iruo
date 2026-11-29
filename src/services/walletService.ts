import { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AVATAR_COLORS,
  DEMO_PEERS,
  generateId,
  generateReferenceNo,
  roundCurrency,
} from '../lib/catalog';
import { db, handleFirestoreError } from '../lib/firebase';
import {
  BillerCatalogItem,
  CashInChannel,
  DirectoryProfileDoc,
  KycTier,
  OperationType,
  WalletDoc,
  WalletTransactionDoc,
} from '../types/wallet';

function makeWalletTag(user: User): string {
  const emailPart = (user.email || 'gcash').split('@')[0].replace(/[^a-zA-Z0-9._]/g, '');
  const base = emailPart.slice(0, 24) || 'member';
  return `@${base.toLowerCase()}`;
}

export async function ensureUserProvisioned(user: User): Promise<void> {
  const uid = user.uid;
  const walletPath = `wallets/${uid}`;
  const walletRef = doc(db, 'wallets', uid);
  const privateRef = doc(db, 'usersPrivate', uid);
  const dirRef = doc(db, 'directory', uid);

  try {
    const walletSnap = await getDoc(walletRef);
    if (!walletSnap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'GCash Member').slice(0, 80);
      const walletTag = makeWalletTag(user);
      const avatarColor = AVATAR_COLORS[uid.charCodeAt(0) % AVATAR_COLORS.length];

      const batch = writeBatch(db);
      batch.set(walletRef, {
        ownerUid: uid,
        displayName,
        walletTag,
        avatarColor,
        balance: 12500,
        currency: 'PHP',
        kycTier: 'Verified',
        isDemoPeer: false,
        lastTxId: 'init',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(privateRef, {
        uid,
        email: (user.email || 'member@gcash.local').slice(0, 180),
        mobileNumber: '0917 880 4210',
        mpinHash: '',
        requireMpin: false,
        requireBiometric: true,
        biometricThreshold: 2000,
        updatedAt: serverTimestamp(),
      });

      batch.set(dirRef, {
        uid,
        displayName,
        walletTag,
        avatarColor,
        isDiscoverable: true,
        isDemoPeer: false,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } else {
      // Ensure private and directory docs also exist
      const [privSnap, dirSnap] = await Promise.all([getDoc(privateRef), getDoc(dirRef)]);
      const wData = walletSnap.data() as Omit<WalletDoc, 'id'>;
      const batch = writeBatch(db);
      let needsCommit = false;

      if (!privSnap.exists()) {
        batch.set(privateRef, {
          uid,
          email: (user.email || 'member@gcash.local').slice(0, 180),
          mobileNumber: '0917 880 4210',
          mpinHash: '',
          requireMpin: false,
          requireBiometric: true,
          biometricThreshold: 2000,
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      }

      if (!dirSnap.exists()) {
        batch.set(dirRef, {
          uid,
          displayName: wData.displayName,
          walletTag: wData.walletTag,
          avatarColor: wData.avatarColor,
          isDiscoverable: true,
          isDemoPeer: false,
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      }

      if (needsCommit) {
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, walletPath);
  }

  // Seed starter peer contacts into directory & wallets if missing
  for (const peer of DEMO_PEERS) {
    try {
      const peerDirRef = doc(db, 'directory', peer.uid);
      const peerDirSnap = await getDoc(peerDirRef);
      if (!peerDirSnap.exists()) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'wallets', peer.uid), {
          ownerUid: 'demo',
          displayName: peer.displayName,
          walletTag: peer.walletTag,
          avatarColor: peer.avatarColor,
          balance: peer.initialBalance,
          currency: 'PHP',
          kycTier: 'Verified',
          isDemoPeer: true,
          lastTxId: 'seed',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(peerDirRef, {
          uid: peer.uid,
          displayName: peer.displayName,
          walletTag: peer.walletTag,
          avatarColor: peer.avatarColor,
          isDiscoverable: true,
          isDemoPeer: true,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch {
      // Ignore if concurrently seeded by another session
    }
  }
}

export async function executeP2PTransfer(params: {
  senderWallet: WalletDoc;
  recipient: DirectoryProfileDoc;
  amount: number;
  note: string;
}): Promise<WalletTransactionDoc> {
  const { senderWallet, recipient, amount, note } = params;
  const cleanAmount = roundCurrency(amount);
  if (cleanAmount <= 0 || cleanAmount > 500000) {
    throw new Error('Transfer amount must be between ₱ 1.00 and ₱ 500,000.00.');
  }
  if (recipient.uid === senderWallet.id) {
    throw new Error('You cannot transfer funds to your own wallet.');
  }

  const txId = generateId('p2p');
  const referenceNo = generateReferenceNo();
  const txRef = doc(db, 'transactions', txId);
  const senderRef = doc(db, 'wallets', senderWallet.id);
  const recipientRef = doc(db, 'wallets', recipient.uid);

  const txPayload: Omit<WalletTransactionDoc, 'createdAt'> & { createdAt: ReturnType<typeof serverTimestamp> } = {
    id: txId,
    type: 'p2p',
    senderUid: senderWallet.ownerUid,
    senderName: senderWallet.displayName,
    senderTag: senderWallet.walletTag,
    recipientUid: recipient.uid,
    recipientName: recipient.displayName,
    recipientTag: recipient.walletTag,
    participantUids: [senderWallet.ownerUid, recipient.uid],
    amount: cleanAmount,
    fee: 0,
    cashbackAmount: 0,
    note: note.trim().slice(0, 140),
    category: 'Express Send',
    billerId: '',
    accountNumber: '',
    channel: 'GCash Express Send',
    referenceNo,
    status: 'completed',
    createdAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (transaction) => {
      const senderSnap = await transaction.get(senderRef);
      if (!senderSnap.exists()) {
        throw new Error('Your wallet could not be found.');
      }
      const currentBalance = Number(senderSnap.data().balance || 0);
      if (currentBalance < cleanAmount) {
        throw new Error('Insufficient wallet balance for this transfer.');
      }

      transaction.set(txRef, txPayload);
      transaction.update(senderRef, {
        balance: roundCurrency(currentBalance - cleanAmount),
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
      transaction.update(recipientRef, {
        balance: increment(cleanAmount),
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });

    return {
      ...txPayload,
      createdAt: new Date(),
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Insufficient') || error.message.includes('wallet'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function executeBillPayment(params: {
  wallet: WalletDoc;
  biller: BillerCatalogItem;
  accountNumber: string;
  amount: number;
  saveBiller: boolean;
  nickname: string;
}): Promise<WalletTransactionDoc> {
  const { wallet, biller, accountNumber, amount, saveBiller, nickname } = params;
  const cleanAmount = roundCurrency(amount);
  const cleanAcct = accountNumber.trim().slice(0, 40);

  if (cleanAcct.length < 4) {
    throw new Error('Please enter a valid account or subscriber number (min 4 characters).');
  }
  if (cleanAmount <= 0 || cleanAmount > 500000) {
    throw new Error('Bill amount must be between ₱ 1.00 and ₱ 500,000.00.');
  }

  const cashback = roundCurrency(Math.min(50, cleanAmount * biller.cashbackRate));
  const netDebit = roundCurrency(cleanAmount - cashback);
  const txId = generateId('bill');
  const referenceNo = generateReferenceNo();
  const txRef = doc(db, 'transactions', txId);
  const walletRef = doc(db, 'wallets', wallet.id);

  const txPayload: Omit<WalletTransactionDoc, 'createdAt'> & { createdAt: ReturnType<typeof serverTimestamp> } = {
    id: txId,
    type: 'bill_payment',
    senderUid: wallet.ownerUid,
    senderName: wallet.displayName,
    senderTag: wallet.walletTag,
    recipientUid: `biller:${biller.id}`,
    recipientName: biller.name,
    recipientTag: cleanAcct,
    participantUids: [wallet.ownerUid],
    amount: cleanAmount,
    fee: 0,
    cashbackAmount: cashback,
    note: `${biller.category} bill · ${cleanAcct}`,
    category: biller.category,
    billerId: biller.id,
    accountNumber: cleanAcct,
    channel: 'GCash Bills Pay',
    referenceNo,
    status: 'completed',
    createdAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (transaction) => {
      const walletSnap = await transaction.get(walletRef);
      if (!walletSnap.exists()) {
        throw new Error('Wallet document not found.');
      }
      const currentBalance = Number(walletSnap.data().balance || 0);
      if (currentBalance < netDebit) {
        throw new Error('Insufficient balance to settle this bill.');
      }

      transaction.set(txRef, txPayload);
      transaction.update(walletRef, {
        balance: roundCurrency(currentBalance - netDebit),
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });

    if (saveBiller) {
      const billerDocId = `${biller.id}_${cleanAcct.replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 64);
      const savedRef = doc(db, 'wallets', wallet.id, 'savedBillers', billerDocId);
      await setDoc(savedRef, {
        id: billerDocId,
        ownerUid: wallet.ownerUid,
        billerId: biller.id,
        billerName: biller.name,
        category: biller.category,
        accountNumber: cleanAcct,
        nickname: (nickname.trim() || `${biller.name} (${cleanAcct.slice(-4)})`).slice(0, 50),
        createdAt: serverTimestamp(),
      });
    }

    return {
      ...txPayload,
      createdAt: new Date(),
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Insufficient') || error.message.includes('valid'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function executeCashIn(params: {
  wallet: WalletDoc;
  channel: CashInChannel;
  amount: number;
}): Promise<WalletTransactionDoc> {
  const { wallet, channel, amount } = params;
  const cleanAmount = roundCurrency(amount);
  if (cleanAmount <= 0 || cleanAmount > 50000) {
    throw new Error('Cash-in amount must be between ₱ 1.00 and ₱ 50,000.00 per transaction.');
  }

  const txId = generateId('cashin');
  const referenceNo = generateReferenceNo();
  const txRef = doc(db, 'transactions', txId);
  const walletRef = doc(db, 'wallets', wallet.id);

  const txPayload: Omit<WalletTransactionDoc, 'createdAt'> & { createdAt: ReturnType<typeof serverTimestamp> } = {
    id: txId,
    type: 'cash_in',
    senderUid: wallet.ownerUid,
    senderName: channel.name,
    senderTag: channel.subtitle,
    recipientUid: wallet.ownerUid,
    recipientName: wallet.displayName,
    recipientTag: wallet.walletTag,
    participantUids: [wallet.ownerUid],
    amount: cleanAmount,
    fee: channel.fee,
    cashbackAmount: 0,
    note: `Cash-in via ${channel.name}`,
    category: 'Cash In',
    billerId: '',
    accountNumber: '',
    channel: channel.name,
    referenceNo,
    status: 'completed',
    createdAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (transaction) => {
      const walletSnap = await transaction.get(walletRef);
      if (!walletSnap.exists()) {
        throw new Error('Wallet document not found.');
      }
      const currentBalance = Number(walletSnap.data().balance || 0);
      transaction.set(txRef, txPayload);
      transaction.update(walletRef, {
        balance: roundCurrency(currentBalance + cleanAmount),
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });

    return {
      ...txPayload,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function updateProfileSettings(params: {
  uid: string;
  displayName: string;
  walletTag: string;
  avatarColor: string;
  mobileNumber: string;
  isDiscoverable: boolean;
}): Promise<void> {
  const { uid, displayName, walletTag, avatarColor, mobileNumber, isDiscoverable } = params;
  const cleanName = displayName.trim().slice(0, 80);
  const cleanTag = (walletTag.trim().startsWith('@') ? walletTag.trim() : `@${walletTag.trim()}`).slice(0, 40);
  const cleanMobile = mobileNumber.trim().slice(0, 24);

  if (!cleanName || cleanTag.length < 2) {
    throw new Error('Display name and wallet tag are required.');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'wallets', uid), {
      displayName: cleanName,
      walletTag: cleanTag,
      avatarColor,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'directory', uid), {
      displayName: cleanName,
      walletTag: cleanTag,
      avatarColor,
      isDiscoverable,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'usersPrivate', uid), {
      mobileNumber: cleanMobile,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `wallets/${uid}`);
  }
}

export async function updateMpinSettings(params: {
  uid: string;
  mpinHash: string;
  requireMpin: boolean;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'usersPrivate', params.uid), {
      mpinHash: params.mpinHash,
      requireMpin: params.requireMpin,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `usersPrivate/${params.uid}`);
  }
}

export async function updateBiometricSettings(params: {
  uid: string;
  requireBiometric: boolean;
  biometricThreshold: number;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'usersPrivate', params.uid), {
      requireBiometric: params.requireBiometric,
      biometricThreshold: roundCurrency(Math.max(0, Math.min(500000, params.biometricThreshold))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `usersPrivate/${params.uid}`);
  }
}

export async function removeSavedBiller(walletId: string, billerDocId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'wallets', walletId, 'savedBillers', billerDocId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `wallets/${walletId}/savedBillers/${billerDocId}`);
  }
}

export async function adminAdjustBalance(params: {
  adminUid: string;
  adminName: string;
  adminTag: string;
  targetWallet: WalletDoc;
  mode: 'credit' | 'debit' | 'set';
  amount: number;
}): Promise<void> {
  const { adminUid, adminName, adminTag, targetWallet, mode, amount } = params;
  const cleanAmt = roundCurrency(amount);
  if (cleanAmt < 0 || (mode !== 'set' && cleanAmt <= 0)) {
    throw new Error('Enter a valid amount.');
  }

  const txId = generateId('adm');
  const referenceNo = generateReferenceNo();
  const targetRef = doc(db, 'wallets', targetWallet.id);
  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(targetRef);
      if (!snap.exists()) throw new Error('Target wallet not found.');
      const cur = Number(snap.data().balance || 0);
      let nextBal = cur;
      if (mode === 'credit') nextBal = roundCurrency(cur + cleanAmt);
      if (mode === 'debit') nextBal = roundCurrency(Math.max(0, cur - cleanAmt));
      if (mode === 'set') nextBal = cleanAmt;

      const delta = roundCurrency(Math.abs(nextBal - cur));
      if (delta === 0) return;

      transaction.set(txRef, {
        id: txId,
        type: 'admin_adjustment',
        senderUid: adminUid,
        senderName: adminName,
        senderTag: adminTag,
        recipientUid: targetWallet.id,
        recipientName: targetWallet.displayName,
        recipientTag: targetWallet.walletTag,
        participantUids: targetWallet.ownerUid === 'demo' ? [adminUid] : [targetWallet.ownerUid],
        amount: Math.min(500000, delta),
        fee: 0,
        cashbackAmount: 0,
        note: `Admin ${mode} adjustment (${cur.toFixed(2)} → ${nextBal.toFixed(2)})`,
        category: 'Admin Adjustment',
        billerId: '',
        accountNumber: '',
        channel: 'Admin Console',
        referenceNo,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      transaction.update(targetRef, {
        balance: nextBal,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `wallets/${targetWallet.id}`);
  }
}

export async function adminUpdateKycTier(walletId: string, kycTier: KycTier): Promise<void> {
  try {
    await updateDoc(doc(db, 'wallets', walletId), {
      kycTier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `wallets/${walletId}`);
  }
}
