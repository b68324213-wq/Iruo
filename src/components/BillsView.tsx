import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Droplets,
  Landmark,
  ReceiptText,
  Smartphone,
  Trash2,
  Tv,
  Zap,
} from 'lucide-react';
import { BILLERS, formatPHP, roundCurrency } from '../lib/catalog';
import { executeBillPayment, removeSavedBiller } from '../services/walletService';
import {
  BillerCatalogItem,
  SavedBillerDoc,
  WalletDoc,
  WalletTransactionDoc,
} from '../types/wallet';

interface BillsViewProps {
  wallet: WalletDoc;
  savedBillers: SavedBillerDoc[];
  initialCategory?: (typeof CATEGORIES)[number];
  requireSecurityCheck: (summary: string, amount: number, action: () => Promise<void>) => void;
  onSuccess: (tx: WalletTransactionDoc) => void;
  onError: (msg: string) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES = ['All', 'Electricity', 'Water', 'Telco & Fiber', 'Government', 'Cable & TV'] as const;

function BillerIcon({ category }: { category: BillerCatalogItem['category'] }) {
  switch (category) {
    case 'Electricity':
      return <Zap className="w-5 h-5" />;
    case 'Water':
      return <Droplets className="w-5 h-5" />;
    case 'Telco & Fiber':
      return <Smartphone className="w-5 h-5" />;
    case 'Government':
      return <Landmark className="w-5 h-5" />;
    case 'Cable & TV':
      return <Tv className="w-5 h-5" />;
  }
}

export const BillsView: React.FC<BillsViewProps> = ({
  wallet,
  savedBillers,
  initialCategory = 'All',
  requireSecurityCheck,
  onSuccess,
  onError,
  onToast,
}) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(initialCategory);
  const [selectedBiller, setSelectedBiller] = useState<BillerCatalogItem>(BILLERS[0]);
  const [accountNumber, setAccountNumber] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [saveBiller, setSaveBiller] = useState(false);
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredBillers = useMemo(() => {
    if (category === 'All') return BILLERS;
    return BILLERS.filter((b) => b.category === category);
  }, [category]);

  const amount = parseFloat(amountStr) || 0;
  const cashback = amount > 0 ? roundCurrency(Math.min(50, amount * selectedBiller.cashbackRate)) : 0;
  const netDebit = amount > 0 ? roundCurrency(amount - cashback) : 0;

  const handleUseSaved = (saved: SavedBillerDoc) => {
    const match = BILLERS.find((b) => b.id === saved.billerId);
    if (match) {
      setSelectedBiller(match);
    }
    setAccountNumber(saved.accountNumber);
    setSaveBiller(false);
    onToast(`Loaded ${saved.nickname}`);
  };

  const handleDeleteSaved = async (saved: SavedBillerDoc) => {
    try {
      await removeSavedBiller(wallet.id, saved.id);
      onToast(`Removed ${saved.nickname}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove saved biller.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (accountNumber.trim().length < 4) {
      onError('Enter a valid account or subscriber number (minimum 4 characters).');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onError('Enter a valid bill amount greater than ₱ 0.00.');
      return;
    }
    if (netDebit > wallet.balance) {
      onError('Insufficient wallet balance to pay this bill.');
      return;
    }

    const summary = `Pay ${selectedBiller.name} (${formatPHP(amount)}) · Net debit ${formatPHP(netDebit)}`;
    requireSecurityCheck(summary, netDebit, async () => {
      setSubmitting(true);
      try {
        const tx = await executeBillPayment({
          wallet,
          biller: selectedBiller,
          accountNumber,
          amount,
          saveBiller,
          nickname,
        });
        setAmountStr('');
        setNickname('');
        setSaveBiller(false);
        onSuccess(tx);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Bill payment failed.');
      } finally {
        setSubmitting(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Saved Billers */}
      {savedBillers.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Bookmark className="w-4 h-4 text-[#007DFE]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Saved Billers
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedBillers.map((sb) => (
              <div
                key={sb.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleUseSaved(sb)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {sb.nickname}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums truncate">
                    {sb.billerName} · {sb.accountNumber}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSaved(sb)}
                  aria-label={`Delete ${sb.nickname}`}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Biller Directory */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Integrated Billers
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Instant posting with automatic GCash cashback up to ₱ 50.00
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-4">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filteredBillers.map((biller) => {
              const active = biller.id === selectedBiller.id;
              return (
                <button
                  key={biller.id}
                  type="button"
                  onClick={() => setSelectedBiller(biller)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#007DFE] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${biller.accentBg} ${biller.accentText}`}
                  >
                    <BillerIcon category={biller.category} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {biller.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {biller.category} · {Math.round(biller.cashbackRate * 100)}% cashback
                    </div>
                  </div>
                  {active && (
                    <span className="w-5 h-5 rounded-full bg-[#007DFE] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Payment Form */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${selectedBiller.accentBg} ${selectedBiller.accentText}`}
            >
              <BillerIcon category={selectedBiller.category} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {selectedBiller.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedBiller.category} · {Math.round(selectedBiller.cashbackRate * 100)}% cashback
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="bill-acct" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                {selectedBiller.accountLabel}
              </label>
              <input
                id="bill-acct"
                type="text"
                maxLength={40}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={selectedBiller.accountPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="bill-amt" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Amount Due (PHP)
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                  Balance: {formatPHP(wallet.balance)}
                </span>
              </div>
              <input
                id="bill-amt"
                type="number"
                step="0.01"
                min="1"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white font-mono-nums text-xl font-bold focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              />
              <div className="flex flex-wrap gap-2 mt-2.5">
                {[500, 1200, 2500, 4800].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmountStr(String(v))}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono-nums cursor-pointer whitespace-nowrap"
                  >
                    ₱{v.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveBiller}
                  onChange={(e) => setSaveBiller(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#007DFE]"
                />
                <span>Save this biller account for 1-tap payments</span>
              </label>
              {saveBiller && (
                <input
                  type="text"
                  maxLength={50}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Account nickname (e.g. Home Electric)"
                  className="mt-2.5 w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
                />
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Bill Amount</span>
                <span className="font-mono-nums text-slate-900 dark:text-white">
                  {formatPHP(amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Instant Cashback</span>
                <span className="font-mono-nums font-medium text-emerald-600 dark:text-emerald-400">
                  −{formatPHP(cashback)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">Net Wallet Debit</span>
                <span className="font-mono-nums font-bold text-slate-900 dark:text-white">
                  {formatPHP(netDebit)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || amount <= 0 || netDebit > wallet.balance}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <ReceiptText className="w-4 h-4" />
              {submitting ? 'Settling bill...' : 'Pay Bill Now'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
