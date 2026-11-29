import React, { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { Shield, SlidersHorizontal } from 'lucide-react';
import { formatPHP, formatTimestamp, getInitials } from '../lib/catalog';
import { db, handleFirestoreError } from '../lib/firebase';
import { adminAdjustBalance, adminUpdateKycTier } from '../services/walletService';
import { KycTier, OperationType, WalletDoc, WalletTransactionDoc } from '../types/wallet';

interface AdminViewProps {
  currentWallet: WalletDoc;
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  currentWallet,
  onToast,
  onError,
}) => {
  const [wallets, setWallets] = useState<WalletDoc[]>([]);
  const [globalTx, setGlobalTx] = useState<WalletTransactionDoc[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adjInput, setAdjInput] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsubWallets = onSnapshot(
      collection(db, 'wallets'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WalletDoc, 'id'>),
        }));
        list.sort((a, b) => b.balance - a.balance);
        setWallets(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wallets')
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'transactions'), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WalletTransactionDoc);
        list.sort((a, b) => {
          const da = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? (a.createdAt as { toMillis: () => number }).toMillis() : 0;
          const dbMs = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? (b.createdAt as { toMillis: () => number }).toMillis() : 0;
          return dbMs - da;
        });
        setGlobalTx(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );

    return () => {
      unsubWallets();
      unsubTx();
    };
  }, []);

  const totalLiquidity = wallets.reduce((acc, w) => acc + (Number(w.balance) || 0), 0);

  const handleAdjust = async (target: WalletDoc, mode: 'credit' | 'debit' | 'set') => {
    const raw = parseFloat(adjInput[target.id] || '');
    if (Number.isNaN(raw) || raw < 0 || (mode !== 'set' && raw <= 0)) {
      onError('Enter a valid amount.');
      return;
    }
    setBusyId(target.id);
    try {
      await adminAdjustBalance({
        adminUid: currentWallet.ownerUid,
        adminName: currentWallet.displayName,
        adminTag: currentWallet.walletTag,
        targetWallet: target,
        mode,
        amount: raw,
      });
      setAdjInput((prev) => ({ ...prev, [target.id]: '' }));
      onToast(`Updated ${target.displayName}'s wallet balance`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Adjustment failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleKycChange = async (target: WalletDoc, kycTier: KycTier) => {
    setBusyId(target.id);
    try {
      await adminUpdateKycTier(target.id, kycTier);
      onToast(`${target.displayName} set to ${kycTier} tier`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update KYC tier.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Platform Liquidity
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
            {formatPHP(totalLiquidity)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Provisioned Wallets
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#007DFE] dark:text-sky-400 font-mono-nums">
            {wallets.length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Recorded Ledger Entries
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono-nums">
            {globalTx.length}
          </div>
        </div>
      </div>

      {/* Wallets Management */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-4 h-4 text-[#007DFE]" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Wallet Accounts &amp; Treasury Controls
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {wallets.map((w) => {
            const expanded = expandedId === w.id;
            return (
              <div key={w.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <div
                      className="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: w.avatarColor }}
                    >
                      {getInitials(w.displayName)}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {w.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                        {w.walletTag} · {w.kycTier} · {w.isDemoPeer ? 'Seed Peer' : 'Google Auth'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 ml-auto">
                    <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono-nums">
                      {formatPHP(w.balance)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : w.id)}
                      className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {expanded ? 'Close' : 'Manage'}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={adjInput[w.id] || ''}
                        onChange={(e) =>
                          setAdjInput((prev) => ({ ...prev, [w.id]: e.target.value }))
                        }
                        placeholder="Amount (PHP)"
                        className="w-36 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono-nums text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => void handleAdjust(w, 'credit')}
                        className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Credit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => void handleAdjust(w, 'debit')}
                        className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Debit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => void handleAdjust(w, 'set')}
                        className="min-h-[38px] px-3 rounded-xl bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                      >
                        Set Exact
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">KYC Tier:</span>
                      {(['Basic', 'Verified', 'Plus'] as KycTier[]).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          disabled={busyId === w.id}
                          onClick={() => void handleKycChange(w, tier)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            w.kycTier === tier
                              ? 'bg-[#007DFE] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tier}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Global Audit Feed */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Global Transaction Audit Feed
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Reference</th>
                <th className="py-2.5 pr-4 font-semibold">Type</th>
                <th className="py-2.5 pr-4 font-semibold">From</th>
                <th className="py-2.5 pr-4 font-semibold">To</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Amount</th>
                <th className="py-2.5 font-semibold text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {globalTx.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-mono-nums text-xs text-slate-700 dark:text-slate-300">
                    {tx.referenceNo}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                    {tx.category}
                  </td>
                  <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                    {tx.senderName}
                  </td>
                  <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                    {tx.recipientName}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono-nums font-bold text-slate-900 dark:text-white">
                    {formatPHP(tx.amount)}
                  </td>
                  <td className="py-3 text-right text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatTimestamp(tx.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
