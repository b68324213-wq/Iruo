import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Search } from 'lucide-react';
import { formatPHP, formatTimestamp } from '../lib/catalog';
import { WalletDoc, WalletTransactionDoc } from '../types/wallet';

interface ActivityViewProps {
  wallet: WalletDoc;
  transactions: WalletTransactionDoc[];
  onSelectTransaction: (tx: WalletTransactionDoc) => void;
}

type FilterMode = 'all' | 'in' | 'out' | 'p2p' | 'bill_payment' | 'cash_in';

export const ActivityView: React.FC<ActivityViewProps> = ({
  wallet,
  transactions,
  onSelectTransaction,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');

  const { totalIn, totalOut, filtered } = useMemo(() => {
    let tIn = 0;
    let tOut = 0;

    const list = transactions.filter((tx) => {
      const isIncoming =
        tx.type === 'cash_in' ||
        (tx.type === 'p2p' && tx.recipientUid === wallet.ownerUid) ||
        (tx.type === 'admin_adjustment' && tx.note.includes('credit'));

      if (isIncoming) tIn += tx.amount;
      else tOut += tx.amount;

      if (filter === 'in' && !isIncoming) return false;
      if (filter === 'out' && isIncoming) return false;
      if (filter === 'p2p' && tx.type !== 'p2p') return false;
      if (filter === 'bill_payment' && tx.type !== 'bill_payment') return false;
      if (filter === 'cash_in' && tx.type !== 'cash_in') return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        tx.senderName.toLowerCase().includes(q) ||
        tx.recipientName.toLowerCase().includes(q) ||
        tx.referenceNo.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q)
      );
    });

    return { totalIn: tIn, totalOut: tOut, filtered: list };
  }, [transactions, wallet.ownerUid, filter, search]);

  const filterTabs: { id: FilterMode; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'in', label: 'Money In' },
    { id: 'out', label: 'Money Out' },
    { id: 'p2p', label: 'Transfers' },
    { id: 'bill_payment', label: 'Bills' },
    { id: 'cash_in', label: 'Cash In' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Money In
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono-nums">
            +{formatPHP(totalIn)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Money Out
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
            −{formatPHP(totalOut)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Current Wallet Balance
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#007DFE] dark:text-sky-400 font-mono-nums">
            {formatPHP(wallet.balance)}
          </div>
        </div>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {filterTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contact, biller, ref no."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No transactions match the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((tx) => {
              const isIncoming =
                tx.type === 'cash_in' ||
                (tx.type === 'p2p' && tx.recipientUid === wallet.ownerUid) ||
                (tx.type === 'admin_adjustment' && tx.note.includes('credit'));

              const title =
                tx.type === 'p2p'
                  ? isIncoming
                    ? `Received from ${tx.senderName}`
                    : `Sent to ${tx.recipientName}`
                  : tx.type === 'bill_payment'
                  ? `Bill Paid · ${tx.recipientName}`
                  : tx.type === 'cash_in'
                  ? `Cash In · ${tx.channel}`
                  : `Admin Adjustment`;

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full py-3.5 px-2 -mx-2 flex items-center gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-colors text-left cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isIncoming
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                        : 'bg-blue-50 dark:bg-blue-950/60 text-[#007DFE] dark:text-sky-400'
                    }`}
                  >
                    {isIncoming ? (
                      <ArrowDownLeft className="w-5 h-5" />
                    ) : (
                      <ArrowUpRight className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {tx.category} · {tx.referenceNo} · {formatTimestamp(tx.createdAt)}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-bold font-mono-nums ${
                        isIncoming
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isIncoming ? '+' : '−'}
                      {formatPHP(tx.amount)}
                    </div>
                    {tx.cashbackAmount > 0 && (
                      <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 font-mono-nums">
                        +{formatPHP(tx.cashbackAmount)} cashback
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
