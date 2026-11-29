import React, { useMemo, useState } from 'react';
import { Check, Search, Send, ShieldCheck } from 'lucide-react';
import { formatPHP, getInitials } from '../lib/catalog';
import { executeP2PTransfer } from '../services/walletService';
import { DirectoryProfileDoc, WalletDoc, WalletTransactionDoc } from '../types/wallet';

interface SendMoneyViewProps {
  wallet: WalletDoc;
  peers: DirectoryProfileDoc[];
  selectedPeerUid: string | null;
  onSelectPeer: (uid: string | null) => void;
  requireSecurityCheck: (summary: string, amount: number, action: () => Promise<void>) => void;
  onSuccess: (tx: WalletTransactionDoc) => void;
  onError: (msg: string) => void;
}

export const SendMoneyView: React.FC<SendMoneyViewProps> = ({
  wallet,
  peers,
  selectedPeerUid,
  onSelectPeer,
  requireSecurityCheck,
  onSuccess,
  onError,
}) => {
  const [search, setSearch] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredPeers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return peers;
    return peers.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.walletTag.toLowerCase().includes(q)
    );
  }, [peers, search]);

  const selectedPeer = useMemo(
    () => peers.find((p) => p.uid === selectedPeerUid) || null,
    [peers, selectedPeerUid]
  );

  const amount = parseFloat(amountStr) || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer) {
      onError('Select a recipient from the directory first.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onError('Enter a valid amount greater than ₱ 0.00.');
      return;
    }
    if (amount > wallet.balance) {
      onError('Insufficient wallet balance.');
      return;
    }

    const summary = `Send ${formatPHP(amount)} to ${selectedPeer.displayName} (${selectedPeer.walletTag})`;
    requireSecurityCheck(summary, amount, async () => {
      setSubmitting(true);
      try {
        const tx = await executeP2PTransfer({
          senderWallet: wallet,
          recipient: selectedPeer,
          amount,
          note,
        });
        setAmountStr('');
        setNote('');
        onSuccess(tx);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Transfer failed.');
      } finally {
        setSubmitting(false);
      }
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Recipient Directory */}
      <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Select Recipient
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Instant peer-to-peer transfer · Zero fees
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            {filteredPeers.length} contacts
          </span>
        </div>

        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or @wallet.tag"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
          />
        </div>

        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
          {filteredPeers.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching contacts found.
            </div>
          ) : (
            filteredPeers.map((peer) => {
              const isSelected = peer.uid === selectedPeerUid;
              return (
                <button
                  key={peer.uid}
                  type="button"
                  onClick={() => onSelectPeer(peer.uid)}
                  className={`w-full min-h-[56px] flex items-center gap-3.5 p-3 rounded-xl border transition-colors text-left cursor-pointer ${
                    isSelected
                      ? 'border-[#007DFE] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: peer.avatarColor }}
                  >
                    {getInitials(peer.displayName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {peer.displayName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {peer.walletTag} · {peer.isDemoPeer ? 'Express Contact' : 'Verified Member'}
                    </div>
                  </div>
                  {isSelected && (
                    <span className="w-6 h-6 rounded-full bg-[#007DFE] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Transfer Form */}
      <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Transfer Details
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Sending to</span>
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {selectedPeer ? `${selectedPeer.displayName} (${selectedPeer.walletTag})` : 'Choose a contact'}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="p2p-amt" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Amount (PHP)
              </label>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                Available: {formatPHP(wallet.balance)}
              </span>
            </div>
            <input
              id="p2p-amt"
              type="number"
              step="0.01"
              min="1"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0.00"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white font-mono-nums text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
            />
            <div className="flex flex-wrap gap-2 mt-2.5">
              {[100, 500, 1000, 2500, 5000].map((v) => (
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

          <div>
            <label htmlFor="p2p-note" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Message (Optional)
            </label>
            <input
              id="p2p-note"
              type="text"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Dinner split, rent share"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Transfer Fee</span>
              <span className="font-mono-nums font-medium text-emerald-600 dark:text-emerald-400">
                ₱ 0.00 (Free)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">Total Debit</span>
              <span className="font-mono-nums font-bold text-slate-900 dark:text-white">
                {formatPHP(amount)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedPeer || amount <= 0 || amount > wallet.balance}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Processing atomic transfer...' : 'Send Money Now'}
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#007DFE]" />
            <span>Atomic Firestore transaction · Instant recipient credit</span>
          </div>
        </form>
      </section>
    </div>
  );
};
