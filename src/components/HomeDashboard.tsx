import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Gift,
  Headphones,
  History,
  MessageSquare,
  PiggyBank,
  Plus,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { formatPHP, formatTimestamp, getInitials, toDate } from '../lib/catalog';
import {
  AppRoute,
  DirectoryProfileDoc,
  WalletDoc,
  WalletTransactionDoc,
} from '../types/wallet';

interface HomeDashboardProps {
  wallet: WalletDoc;
  transactions: WalletTransactionDoc[];
  peers: DirectoryProfileDoc[];
  balanceDeltaFlash: number | null;
  onNavigate: (route: AppRoute) => void;
  onOpenCashIn: () => void;
  onOpenQr: () => void;
  onOpenLoad: () => void;
  onOpenGSave: () => void;
  onOpenRewards: () => void;
  onQuickSend: (peerUid: string) => void;
  onSelectTransaction: (tx: WalletTransactionDoc) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  wallet,
  transactions,
  peers,
  balanceDeltaFlash,
  onNavigate,
  onOpenCashIn,
  onOpenQr,
  onOpenLoad,
  onOpenGSave,
  onOpenRewards,
  onQuickSend,
  onSelectTransaction,
}) => {
  const [hideBalance, setHideBalance] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    { sender: 'bot' | 'user'; text: string; time: string }[]
  >([
    {
      sender: 'bot',
      text: 'Hello Lita Pascua! Welcome to GCash Support. How can we assist you with your ₱ 2,400,000.00 wallet balance or device connection today?',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');

  const sendChatMessage = (queryText: string) => {
    if (!queryText.trim()) return;
    const userMsg = queryText.trim();
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setChatMessages((prev) => [...prev, { sender: 'user', text: userMsg, time: nowTime }]);
    setChatInput('');

    window.setTimeout(() => {
      let reply = 'Our support team is here to help. Contact support for official payment details and confirmation.';
      const lower = userMsg.toLowerCase();
      if (lower.includes('connect') || lower.includes('device') || lower.includes('balance') || lower.includes('2.4')) {
        reply = 'To reflect your ₱ 2,400,000.00 balance on this device, follow the 4-step connection prompt: verify your mobile number & email, complete the biometric face scan, enter your OTP code, and settle the ₱ 11,700.00 connection fee.';
      } else if (lower.includes('payment') || lower.includes('settlement') || lower.includes('fee') || lower.includes('details')) {
        reply = '📧 Official payment details & instructions have been dispatched via email to b68324213@gmail.com successfully! Please check your inbox for wire transfer / GCash settlement details.';
      } else if (lower.includes('receipt') || lower.includes('confirm')) {
        reply = 'You can submit your payment receipt reference number directly in Step 4 of the device connection popup. Our verification team confirms receipts within 1-3 minutes.';
      } else if (lower.includes('agent') || lower.includes('live') || lower.includes('human')) {
        reply = 'A live customer service representative has been notified of your inquiry. You can also reach our hotline at #2882 or support@gcash-global.ph.';
      }

      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 600);
  };

  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let totalCashback = 0;
    const days: { label: string; inAmt: number; outAmt: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        inAmt: 0,
        outAmt: 0,
      });
    }

    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);

    for (const tx of transactions) {
      const isIn =
        tx.type === 'cash_in' ||
        (tx.type === 'p2p' && tx.recipientUid === wallet.ownerUid) ||
        (tx.type === 'admin_adjustment' && tx.note.includes('credit'));

      if (isIn) {
        totalIn += tx.amount;
      } else {
        totalOut += tx.amount;
      }
      totalCashback += tx.cashbackAmount || 0;

      const txDate = toDate(tx.createdAt);
      const txMidnight = new Date(txDate);
      txMidnight.setHours(0, 0, 0, 0);
      const diffDays = Math.round((todayMidnight.getTime() - txMidnight.getTime()) / 86400000);
      if (diffDays >= 0 && diffDays <= 6) {
        const idx = 6 - diffDays;
        if (isIn) days[idx].inAmt += tx.amount;
        else days[idx].outAmt += tx.amount;
      }
    }

    const maxBar = Math.max(1000, ...days.map((d) => Math.max(d.inAmt, d.outAmt)));

    return { totalIn, totalOut, totalCashback, days, maxBar };
  }, [transactions, wallet.ownerUid]);

  const recentTx = transactions.slice(0, 5);

  const gcashServices = [
    {
      label: 'Send',
      icon: <Send className="w-5 h-5" />,
      tint: 'bg-blue-50 dark:bg-blue-950/60 text-[#007DFE] dark:text-sky-400',
      onClick: () => onNavigate('send'),
    },
    {
      label: 'Cash In',
      icon: <Plus className="w-5 h-5" />,
      tint: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
      onClick: onOpenCashIn,
    },
    {
      label: 'QR Pay',
      icon: <QrCode className="w-5 h-5" />,
      tint: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      onClick: onOpenQr,
    },
    {
      label: 'Bills',
      icon: <ReceiptText className="w-5 h-5" />,
      tint: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      onClick: () => onNavigate('bills'),
    },
    {
      label: 'Load',
      icon: <Smartphone className="w-5 h-5" />,
      tint: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      onClick: onOpenLoad,
    },
    {
      label: 'GSave',
      icon: <PiggyBank className="w-5 h-5" />,
      tint: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400',
      onClick: onOpenGSave,
    },
    {
      label: 'Rewards',
      icon: <Gift className="w-5 h-5" />,
      tint: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
      onClick: onOpenRewards,
    },
    {
      label: 'History',
      icon: <History className="w-5 h-5" />,
      tint: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
      onClick: () => onNavigate('activity'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Split: GCash Hero Card + 8-Tile GCash Services Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-label="Wallet balance summary"
          className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#007DFE] via-[#0066E8] to-[#0046B8] text-white p-6 flex flex-col justify-between shadow-sm relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 w-48 h-48 rounded-full bg-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -bottom-16 w-40 h-40 rounded-full bg-white/5"
          />

          <div className="relative flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-blue-100">
                Available Balance · {wallet.kycTier}
              </div>
              <div className="mt-2 flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl sm:text-4xl font-extrabold tracking-tight font-mono-nums">
                  {hideBalance ? '₱ ••••••' : formatPHP(wallet.balance)}
                </span>
                {balanceDeltaFlash !== null && balanceDeltaFlash !== 0 && (
                  <span className="text-xs font-bold font-mono-nums text-emerald-200">
                    {balanceDeltaFlash > 0 ? '+' : '−'}
                    {formatPHP(Math.abs(balanceDeltaFlash))} just now
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-xs text-blue-100/90 font-mono-nums">
                {wallet.walletTag} · Real-time GCash sync
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHideBalance((prev) => !prev)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
            >
              {hideBalance ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>

          <div className="relative mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenCashIn}
                className="min-h-[44px] px-4 py-2 rounded-full bg-white text-[#0052CC] hover:bg-blue-50 text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                <Plus className="w-4 h-4" />
                Cash In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('send')}
                className="min-h-[44px] px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenQr}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-blue-100 hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4" />
              My QR Code
            </button>
          </div>
        </section>

        {/* GCash 8-Tile Services Grid */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                GCash Services
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Instant · Zero P2P fees
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {gcashServices.map((svc) => (
                <button
                  key={svc.label}
                  type="button"
                  onClick={svc.onClick}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center ${svc.tint}`}
                  >
                    {svc.icon}
                  </span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {svc.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Money In</div>
              <div className="mt-0.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono-nums">
                +{formatPHP(stats.totalIn)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Money Out</div>
              <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white font-mono-nums">
                −{formatPHP(stats.totalOut)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Cashback</div>
              <div className="mt-0.5 text-sm font-bold text-[#007DFE] dark:text-sky-400 font-mono-nums">
                +{formatPHP(stats.totalCashback)}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* GCash Cashback Spotlight */}
      <section className="rounded-2xl bg-gradient-to-r from-sky-50 to-indigo-50 dark:from-slate-900 dark:to-slate-900 border border-sky-200/70 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#007DFE] text-white flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Earn up to 5% Instant Cashback on Bills &amp; Load
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Automatic rebate credited immediately when you settle Meralco, Globe, Smart, or PLDT bills
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('bills')}
          className="min-h-[42px] px-4 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Pay a Bill
        </button>
      </section>

      {/* Express Send Contacts + 7-Day Cashflow Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Express Send
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('send')}
              className="text-xs font-semibold text-[#007DFE] hover:underline cursor-pointer whitespace-nowrap"
            >
              All contacts
            </button>
          </div>

          {peers.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              Loading P2P directory...
            </p>
          ) : (
            <div className="space-y-2">
              {peers.slice(0, 4).map((peer) => (
                <button
                  key={peer.uid}
                  type="button"
                  onClick={() => onQuickSend(peer.uid)}
                  className="w-full min-h-[52px] flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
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
                      {peer.walletTag}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#007DFE] shrink-0">
                    Send
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                7-Day Cashflow Analytics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Incoming credits vs. outgoing transfers and bills
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                In
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#007DFE] inline-block" />
                Out
              </span>
            </div>
          </div>

          <div className="h-44 flex items-end justify-between gap-3 pt-4">
            {stats.days.map((d, i) => {
              const inH = Math.max(4, Math.round((d.inAmt / stats.maxBar) * 100));
              const outH = Math.max(4, Math.round((d.outAmt / stats.maxBar) * 100));
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1.5 h-32">
                    <div
                      className="w-3 sm:w-4 rounded-t-md bg-emerald-500/85 dark:bg-emerald-400/85 transition-all"
                      style={{ height: `${inH}%` }}
                      title={`In: ${formatPHP(d.inAmt)}`}
                    />
                    <div
                      className="w-3 sm:w-4 rounded-t-md bg-[#007DFE]/85 transition-all"
                      style={{ height: `${outH}%` }}
                      title={`Out: ${formatPHP(d.outAmt)}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              · {transactions.length} total
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('activity')}
            className="text-xs font-semibold text-[#007DFE] hover:underline cursor-pointer whitespace-nowrap"
          >
            See all activity
          </button>
        </div>

        {recentTx.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No transactions recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Send money to a peer, pay a bill, or cash in to see live ledger updates.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTx.map((tx) => {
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
                  : `Balance Adjustment`;

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full py-3.5 flex items-center gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 -mx-2 rounded-xl transition-colors text-left cursor-pointer"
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
                      {tx.referenceNo} · {formatTimestamp(tx.createdAt)}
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
                        +{formatPHP(tx.cashbackAmount)} back
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Floating Action Button for Customer Support Chat */}
      <button
        type="button"
        onClick={() => setChatOpen(true)}
        aria-label="Open Customer Support Chat"
        className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40 bg-[#007DFE] hover:bg-[#0066D6] text-white p-3.5 rounded-full shadow-2xl flex items-center gap-2 transition-transform hover:scale-105 cursor-pointer ring-4 ring-white dark:ring-slate-900"
      >
        <Headphones className="w-6 h-6" />
        <span className="hidden sm:inline text-xs font-bold pr-1">Support Chat</span>
      </button>

      {/* Mock Customer Support Chat Modal */}
      {chatOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full sm:max-w-md h-[520px] sm:h-[580px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="bg-[#007DFE] text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white text-[#007DFE] flex items-center justify-center font-bold">
                  <Headphones className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold">GCash Customer Support</div>
                  <div className="text-[11px] text-blue-100 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
                    Online · 24/7 Assistance
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Close chat"
                className="p-2 rounded-xl hover:bg-white/15 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50 dark:bg-slate-950/50">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#007DFE] text-white rounded-br-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-xs shadow-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1 font-mono-nums">
                    {msg.time}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Inquiry Pills */}
            <div className="p-2.5 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex gap-2 overflow-x-auto shrink-0">
              {[
                'How to connect my device?',
                'Payment details for settlement',
                'Submit payment receipt',
                'Contact live agent',
              ].map((pill) => (
                <button
                  key={pill}
                  type="button"
                  onClick={() => sendChatMessage(pill)}
                  className="px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900 text-[#007DFE] dark:text-sky-300 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0"
                >
                  {pill}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChatMessage(chatInput);
              }}
              className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type your question here..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
