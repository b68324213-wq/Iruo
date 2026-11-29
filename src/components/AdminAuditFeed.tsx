import React from 'react';
import { formatPHP, formatTimestamp } from '../lib/catalog';
import { WalletTransactionDoc } from '../types/wallet';

export const AdminAuditFeed: React.FC<{ transactions: WalletTransactionDoc[] }> = React.memo(({ transactions }) => (
  <section className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
    <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Recent transactions overview</h2>
    {transactions.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">No transactions recorded.</p> : (
      <>
        <div className="space-y-3 md:hidden">
          {transactions.map((tx) => <article key={tx.id} className="min-w-0 rounded-xl border border-slate-100 dark:border-slate-800 p-3">
            <div className="flex justify-between gap-3"><span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{tx.category}</span><span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{formatPHP(tx.amount)}</span></div>
            <div className="mt-1 text-sm text-slate-900 dark:text-white break-words">{tx.senderName} <span className="text-slate-400">→</span> {tx.recipientName}</div>
            <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-slate-500 dark:text-slate-400"><span className="font-mono break-all">{tx.referenceNo}</span><time>{formatTimestamp(tx.createdAt)}</time></div>
          </article>)}
        </div>
        <div className="hidden md:block overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400"><th className="py-2.5 pr-4">Reference</th><th className="py-2.5 pr-4">Type</th><th className="py-2.5 pr-4">From</th><th className="py-2.5 pr-4">To</th><th className="py-2.5 pr-4 text-right">Amount</th><th className="py-2.5 text-right">Timestamp</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{transactions.map((tx) => <tr key={tx.id}><td className="py-3 pr-4 font-mono text-xs break-all">{tx.referenceNo}</td><td className="py-3 pr-4 text-xs">{tx.category}</td><td className="py-3 pr-4">{tx.senderName}</td><td className="py-3 pr-4">{tx.recipientName}</td><td className="py-3 pr-4 text-right font-bold tabular-nums">{formatPHP(tx.amount)}</td><td className="py-3 text-right text-xs whitespace-nowrap">{formatTimestamp(tx.createdAt)}</td></tr>)}</tbody>
          </table>
        </div>
      </>
    )}
  </section>
));
