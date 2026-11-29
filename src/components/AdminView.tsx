import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { Search, Shield, SlidersHorizontal } from 'lucide-react';
import { formatPHP, getInitials } from '../lib/catalog';
import { db, handleFirestoreError } from '../lib/firebase';
import { adminUpdateKycTier } from '../services/walletService';
import { adminAdjustOtherWallet } from '../services/adminSafety';
import { KycTier, OperationType, WalletDoc, WalletTransactionDoc } from '../types/wallet';
import { AdminAuditFeed } from './AdminAuditFeed';

interface AdminViewProps {
  currentWallet: WalletDoc;
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ currentWallet, onToast, onError }) => {
  const [wallets, setWallets] = useState<WalletDoc[]>([]);
  const [globalTx, setGlobalTx] = useState<WalletTransactionDoc[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adjInput, setAdjInput] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsubWallets = onSnapshot(collection(db, 'wallets'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WalletDoc, 'id'>) }));
      list.sort((a, b) => b.balance - a.balance);
      setWallets(list);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'wallets'));

    const unsubTx = onSnapshot(query(collection(db, 'transactions'), limit(60)), (snap) => {
      const list = snap.docs.map((d) => d.data() as WalletTransactionDoc);
      list.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
      setGlobalTx(list);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'));

    return () => { unsubWallets(); unsubTx(); };
  }, []);

  const visibleWallets = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return wallets;
    return wallets.filter((w) => `${w.displayName} ${w.walletTag} ${w.id} ${w.kycTier}`.toLocaleLowerCase().includes(term));
  }, [wallets, search]);

  const totalLiquidity = useMemo(
    () => wallets.reduce((acc, wallet) => acc + (Number(wallet.balance) || 0), 0),
    [wallets]
  );

  const handleAdjust = async (target: WalletDoc, mode: 'credit' | 'debit' | 'set') => {
    const raw = Number(adjInput[target.id]);
    if (!Number.isFinite(raw) || raw < 0 || (mode !== 'set' && raw <= 0) || raw > 500000) {
      onError('Enter an amount between ₱1.00 and ₱500,000.00.');
      return;
    }

    setBusyId(target.id);
    try {
      await adminAdjustOtherWallet({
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

  const handleKycChange = async (target: WalletDoc, kycTier: Exclude<KycTier, 'Basic'>) => {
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
    <div className="space-y-5 sm:space-y-6 min-w-0">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Metric label="Total Platform Liquidity" value={formatPHP(totalLiquidity)} />
        <Metric label="Provisioned Wallets" value={String(wallets.length)} />
        <Metric label="Recent Ledger Entries" value={String(globalTx.length)} />
      </div>

      <section className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <Shield aria-hidden="true" className="w-4 h-4 text-[#007DFE] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Users &amp; KYC review</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Review accounts and set Verified or Plus status.</p>
            </div>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <span className="sr-only">Search users</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, tag, or ID"
              className="w-full min-h-11 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {visibleWallets.map((wallet) => {
            const expanded = expandedId === wallet.id;
            const isSelf = wallet.ownerUid === currentWallet.ownerUid;
            return (
              <article key={wallet.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0" style={{ backgroundColor: wallet.avatarColor }} aria-hidden="true">
                      {getInitials(wallet.displayName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{wallet.displayName}{isSelf ? ' (you)' : ''}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{wallet.walletTag} · {wallet.kycTier} · {wallet.isDemoPeer ? 'Demo peer' : 'Verified account'}</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tabular-nums">{formatPHP(wallet.balance)}</div>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setExpandedId(expanded ? null : wallet.id)}
                      className="min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <SlidersHorizontal aria-hidden="true" className="w-4 h-4" />
                      {expanded ? 'Close' : 'Manage'}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-4">
                    <div>
                      <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">KYC tier</h3>
                      <div className="grid grid-cols-2 gap-2 max-w-sm">
                        {(['Verified', 'Plus'] as const).map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            disabled={busyId === wallet.id || wallet.kycTier === tier}
                            onClick={() => void handleKycChange(wallet, tier)}
                            aria-pressed={wallet.kycTier === tier}
                            className={`min-h-11 px-3 rounded-lg text-sm font-semibold disabled:opacity-60 ${wallet.kycTier === tier ? 'bg-[#007DFE] text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
                          >
                            {tier}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                        Treasury adjustment {isSelf && <span className="font-normal">(disabled for your own wallet)</span>}
                      </h3>
                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                        <label className="col-span-2 sm:col-span-1">
                          <span className="sr-only">Adjustment amount in PHP</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            max="500000"
                            value={adjInput[wallet.id] || ''}
                            onChange={(event) => setAdjInput((prev) => ({ ...prev, [wallet.id]: event.target.value }))}
                            placeholder="Amount (PHP)"
                            className="w-full sm:w-40 min-h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                          />
                        </label>
                        {(['credit', 'debit', 'set'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            disabled={busyId === wallet.id || isSelf}
                            onClick={() => void handleAdjust(wallet, mode)}
                            className={`min-h-11 px-3 rounded-xl text-xs font-semibold text-white disabled:opacity-50 ${mode === 'credit' ? 'bg-emerald-600' : mode === 'debit' ? 'bg-rose-600' : 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900'}`}
                          >
                            {mode === 'set' ? 'Set exact' : mode[0].toUpperCase() + mode.slice(1)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
          {visibleWallets.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">No users match that search.</p>
          )}
        </div>
      </section>

      <AdminAuditFeed transactions={globalTx} />
    </div>
  );
};

const Metric: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
    <div className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums break-words">{value}</div>
  </div>
);

function timestampMillis(value: unknown): number {
  return value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function'
    ? value.toMillis()
    : 0;
}
