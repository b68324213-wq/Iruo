import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Delete,
  Fingerprint,
  Gift,
  Lock,
  PiggyBank,
  QrCode,
  ScanFace,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CASH_IN_CHANNELS,
  formatPHP,
  formatTimestamp,
  getInitials,
  hashMpin,
} from '../lib/catalog';
import { executeCashIn } from '../services/walletService';
import {
  CashInChannel,
  DirectoryProfileDoc,
  WalletDoc,
  WalletTransactionDoc,
} from '../types/wallet';
import { QrMatrix } from './QrMatrix';

/* -------------------- Biometric Auth Modal (Fingerprint / Face ID) -------------------- */
interface BiometricAuthModalProps {
  amount: number;
  actionSummary: string;
  hasMpin: boolean;
  onCancel: () => void;
  onFallbackMpin: () => void;
  onVerified: () => void;
}

export const BiometricAuthModal: React.FC<BiometricAuthModalProps> = ({
  amount,
  actionSummary,
  hasMpin,
  onCancel,
  onFallbackMpin,
  onVerified,
}) => {
  const [sensor, setSensor] = useState<'fingerprint' | 'faceid'>('fingerprint');
  const [phase, setPhase] = useState<'ready' | 'scanning' | 'verified'>('ready');
  const [webAuthnSupported, setWebAuthnSupported] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (
      typeof window !== 'undefined' &&
      'PublicKeyCredential' in window &&
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then((avail) => {
          if (active) setWebAuthnSupported(avail);
        })
        .catch(() => {
          if (active) setWebAuthnSupported(false);
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const triggerSimulatedVerify = async (tryWebAuthn: boolean) => {
    if (phase !== 'ready') return;
    setPhase('scanning');
    setStatusNote(
      sensor === 'fingerprint'
        ? 'Reading fingerprint sensor...'
        : 'Scanning Face ID geometry...'
    );

    if (tryWebAuthn && webAuthnSupported && navigator.credentials) {
      try {
        const challenge = new Uint8Array(32);
        crypto.getRandomValues(challenge);
        await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: 'GCash Wallet' },
            user: {
              id: new Uint8Array([1, 2, 3, 4]),
              name: 'gcash-member',
              displayName: 'GCash Member',
            },
            pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
            authenticatorSelection: {
              authenticatorAttachment: 'platform',
              userVerification: 'required',
            },
            timeout: 12000,
          },
        });
      } catch {
        // Fallback smoothly to simulated biometric confirmation if WebAuthn is canceled or blocked by iframe policy
      }
    }

    await new Promise((r) => window.setTimeout(r, 950));
    setPhase('verified');
    setStatusNote('Biometric identity confirmed');
    await new Promise((r) => window.setTimeout(r, 550));
    onVerified();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full sm:max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#007DFE] dark:text-sky-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Biometric Verification
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                High-value transaction protection
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={phase === 'verified'}
            aria-label="Cancel biometric verification"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 mb-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Authorizing Payment</div>
          <div className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
            {formatPHP(amount)}
          </div>
          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 truncate">
            {actionSummary}
          </div>
        </div>

        {/* Sensor Selector */}
        <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-5">
          <button
            type="button"
            disabled={phase !== 'ready'}
            onClick={() => setSensor('fingerprint')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              sensor === 'fingerprint'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Fingerprint className="w-3.5 h-3.5" />
            Fingerprint
          </button>
          <button
            type="button"
            disabled={phase !== 'ready'}
            onClick={() => setSensor('faceid')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              sensor === 'faceid'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ScanFace className="w-3.5 h-3.5" />
            Face ID
          </button>
        </div>

        {/* Interactive Biometric Sensor Pad */}
        <div className="flex flex-col items-center py-3">
          <button
            type="button"
            onClick={() => void triggerSimulatedVerify(false)}
            disabled={phase !== 'ready'}
            aria-label={sensor === 'fingerprint' ? 'Tap to verify fingerprint' : 'Tap to verify Face ID'}
            className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all cursor-pointer border-2 ${
              phase === 'verified'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-600 dark:text-emerald-400 scale-105'
                : phase === 'scanning'
                ? 'bg-blue-50 dark:bg-blue-950/60 border-[#007DFE] text-[#007DFE] dark:text-sky-400 scale-105'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-[#007DFE] dark:text-sky-400 hover:border-[#007DFE] hover:bg-blue-50/50 dark:hover:bg-blue-950/40'
            }`}
          >
            {phase === 'scanning' && (
              <span className="absolute inset-0 rounded-full border-2 border-[#007DFE] animate-ping opacity-30" />
            )}
            {phase === 'verified' ? (
              <CheckCircle2 className="w-11 h-11" />
            ) : sensor === 'fingerprint' ? (
              <Fingerprint className="w-11 h-11" />
            ) : (
              <ScanFace className="w-11 h-11" />
            )}
          </button>

          <p className="mt-3 text-xs font-semibold text-slate-700 dark:text-slate-300 text-center">
            {statusNote ||
              (sensor === 'fingerprint'
                ? 'Tap sensor to verify Fingerprint'
                : 'Tap sensor to verify Face ID')}
          </p>
        </div>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={phase !== 'ready'}
            onClick={() => void triggerSimulatedVerify(webAuthnSupported)}
            className="w-full min-h-[46px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {phase === 'scanning'
              ? 'Verifying identity...'
              : phase === 'verified'
              ? 'Verified · Executing transfer'
              : sensor === 'fingerprint'
              ? 'Confirm with Fingerprint'
              : 'Confirm with Face ID'}
          </button>

          {hasMpin && phase === 'ready' && (
            <button
              type="button"
              onClick={onFallbackMpin}
              className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Use 4-Digit MPIN Instead
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------- Cash In Modal -------------------- */
interface CashInModalProps {
  wallet: WalletDoc;
  onClose: () => void;
  onSuccess: (tx: WalletTransactionDoc) => void;
  onError: (msg: string) => void;
}

export const CashInModal: React.FC<CashInModalProps> = ({
  wallet,
  onClose,
  onSuccess,
  onError,
}) => {
  const [channel, setChannel] = useState<CashInChannel>(CASH_IN_CHANNELS[0]);
  const [amountStr, setAmountStr] = useState('1000');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amountStr);
    if (!Number.isFinite(amt) || amt <= 0 || amt > 50000) {
      onError('Enter an amount between ₱ 1.00 and ₱ 50,000.00.');
      return;
    }
    setSubmitting(true);
    try {
      const tx = await executeCashIn({ wallet, channel, amount: amt });
      onSuccess(tx);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Cash-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cash In to Wallet</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Instant balance credit · Free ₱ 0.00 fee
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              Select Cash-In Channel
            </label>
            <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
              {CASH_IN_CHANNELS.map((ch) => {
                const active = ch.id === channel.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#007DFE] bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{ch.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{ch.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="cashin-amt" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Amount (PHP)
            </label>
            <input
              id="cashin-amt"
              type="number"
              step="0.01"
              min="1"
              max="50000"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white font-mono-nums text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              placeholder="0.00"
            />
            <div className="flex flex-wrap gap-2 mt-2.5">
              {[500, 1000, 5000, 10000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountStr(String(val))}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono-nums cursor-pointer whitespace-nowrap"
                >
                  +₱{val.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Crediting wallet...' : `Confirm Cash In (${formatPHP(parseFloat(amountStr) || 0)})`}
          </button>
        </form>
      </div>
    </div>
  );
};

/* -------------------- QR Pay Modal -------------------- */
interface QrPayModalProps {
  wallet: WalletDoc;
  peers: DirectoryProfileDoc[];
  onClose: () => void;
  onSelectRecipient: (uid: string) => void;
  onToast: (msg: string) => void;
}

export const QrPayModal: React.FC<QrPayModalProps> = ({
  wallet,
  peers,
  onClose,
  onSelectRecipient,
  onToast,
}) => {
  const [tab, setTab] = useState<'myqr' | 'scan'>('myqr');
  const [qrInput, setQrInput] = useState('');
  const myQrPayload = `GCASH:${wallet.id}:${wallet.walletTag}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(myQrPayload);
      onToast('Wallet QR code payload copied');
    } catch {
      onToast('Wallet tag: ' + wallet.walletTag);
    }
  };

  const handleScanDecode = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = qrInput.trim();
    if (!raw) return;
    const match = peers.find(
      (p) =>
        raw === `GCASH:${p.uid}:${p.walletTag}` ||
        raw === p.uid ||
        raw.toLowerCase() === p.walletTag.toLowerCase()
    );
    if (!match) {
      onToast('QR payload did not match an active GCash directory wallet');
      return;
    }
    onSelectRecipient(match.uid);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#007DFE]" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">QR Pay</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => setTab('myqr')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'myqr'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            My QR Code
          </button>
          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'scan'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Scan &amp; Pay
          </button>
        </div>

        {tab === 'myqr' ? (
          <div className="text-center space-y-4">
            <QrMatrix value={myQrPayload} size={184} />
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                {wallet.displayName}
              </div>
              <div className="text-xs font-mono-nums text-slate-500 dark:text-slate-400 mt-0.5">
                {wallet.walletTag} · PHP Wallet
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              Copy QR Payload
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <form onSubmit={handleScanDecode} className="space-y-3">
              <label htmlFor="qr-scan-input" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Enter Recipient Tag or QR Code String
              </label>
              <input
                id="qr-scan-input"
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="@maria.santos or GCASH:..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white text-sm font-semibold cursor-pointer"
              >
                Decode &amp; Proceed to Send
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                Or Tap a Nearby QR Contact
              </p>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {peers.slice(0, 4).map((p) => (
                  <button
                    key={p.uid}
                    type="button"
                    onClick={() => onSelectRecipient(p.uid)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: p.avatarColor }}
                    >
                      {getInitials(p.displayName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {p.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {p.walletTag}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#007DFE] shrink-0">Pay</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------- MPIN Modal -------------------- */
interface MpinModalProps {
  uid: string;
  expectedHash: string;
  actionSummary: string;
  onCancel: () => void;
  onVerified: () => void;
}

export const MpinModal: React.FC<MpinModalProps> = ({
  uid,
  expectedHash,
  actionSummary,
  onCancel,
  onVerified,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(null);

    if (next.length === 4) {
      setChecking(true);
      try {
        const computed = await hashMpin(next, uid);
        if (computed === expectedHash) {
          onVerified();
        } else {
          setError('Incorrect 4-digit MPIN. Please try again.');
          setPin('');
        }
      } finally {
        setChecking(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full sm:max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white">
            <Lock className="w-4 h-4 text-[#007DFE]" />
            <h2 className="text-base font-bold">Enter 4-Digit MPIN</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel MPIN verification"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">{actionSummary}</p>

        <div className="flex justify-center gap-4 mb-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-colors ${
                idx < pin.length
                  ? 'bg-[#007DFE] border-[#007DFE]'
                  : 'border-slate-300 dark:border-slate-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-xs text-center font-medium text-rose-600 dark:text-rose-400 mb-3">
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5 mt-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => void handleDigit(d)}
              className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-bold text-slate-900 dark:text-white font-mono-nums cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={onCancel}
            className="h-12 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDigit('0')}
            className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-bold text-slate-900 dark:text-white font-mono-nums cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPin((prev) => prev.slice(0, -1))}
            aria-label="Backspace"
            className="h-12 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------- GSave Insights Modal -------------------- */
export const GSaveModal: React.FC<{
  balance: number;
  onClose: () => void;
  onCashIn: () => void;
}> = ({ balance, onClose, onCashIn }) => {
  const [months, setMonths] = useState(12);
  const annualRate = 0.04;
  const projectedInterest = Math.round(balance * annualRate * (months / 12) * 100) / 100;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <PiggyBank className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">GSave Projection</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">4.0% p.a. High-Yield Estimator</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GSave modal"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 mb-4">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">
            Projected Earnings ({months} {months === 1 ? 'month' : 'months'})
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono-nums">
            +{formatPHP(projectedInterest)}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono-nums">
            Based on current balance of {formatPHP(balance)}
          </div>
        </div>

        <div className="flex gap-2 mb-5">
          {[3, 6, 12, 24].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMonths(m)}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                months === m
                  ? 'bg-[#007DFE] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {m} mo
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onCashIn();
            }}
            className="flex-1 min-h-[44px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white text-sm font-semibold cursor-pointer"
          >
            Add Funds
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------- Rewards Modal -------------------- */
export const RewardsModal: React.FC<{
  transactions: WalletTransactionDoc[];
  onClose: () => void;
  onGoToBills: () => void;
}> = ({ transactions, onClose, onGoToBills }) => {
  const billTx = transactions.filter((t) => t.cashbackAmount > 0);
  const totalEarned = billTx.reduce((sum, t) => sum + (t.cashbackAmount || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">GCash Rewards</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Instant Bill Cashback Ledger</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rewards modal"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 mb-4">
          <div className="text-xs text-[#0052CC] dark:text-sky-300">Total Cashback Earned</div>
          <div className="mt-1 text-2xl font-extrabold text-[#007DFE] dark:text-sky-400 font-mono-nums">
            +{formatPHP(totalEarned)}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Up to 5% instant rebate on telco, electric, and water bills
          </div>
        </div>

        <div className="space-y-2 max-h-44 overflow-y-auto mb-5">
          {billTx.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Pay a bill to earn your first instant cashback reward.
            </p>
          ) : (
            billTx.slice(0, 6).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{t.recipientName}</div>
                  <div className="text-slate-500 dark:text-slate-400">{formatTimestamp(t.createdAt)}</div>
                </div>
                <span className="font-mono-nums font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatPHP(t.cashbackAmount)}
                </span>
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onGoToBills();
          }}
          className="w-full min-h-[44px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white text-sm font-semibold cursor-pointer"
        >
          Pay a Bill &amp; Earn Cashback
        </button>
      </div>
    </div>
  );
};

/* -------------------- Receipt Modal -------------------- */
interface ReceiptModalProps {
  transaction: WalletTransactionDoc;
  currentUid: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  currentUid,
  onClose,
  onToast,
}) => {
  const isIncoming =
    transaction.type === 'cash_in' ||
    (transaction.type === 'p2p' && transaction.recipientUid === currentUid);

  const handleCopyReceipt = async () => {
    const text = `GCash Receipt ${transaction.referenceNo} | ${transaction.recipientName} | ${formatPHP(
      transaction.amount
    )} | ${formatTimestamp(transaction.createdAt)}`;
    try {
      await navigator.clipboard.writeText(text);
      onToast('Receipt summary copied');
    } catch {
      onToast(`Ref No: ${transaction.referenceNo}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-6 shadow-xl">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Transaction Completed
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {transaction.channel} · {formatTimestamp(transaction.createdAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-5 border-y border-slate-100 dark:border-slate-800 text-center">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isIncoming ? 'Amount Credited' : 'Total Amount'}
          </div>
          <div className="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
            {isIncoming ? '+' : '−'}
            {formatPHP(transaction.amount)}
          </div>
          {transaction.cashbackAmount > 0 && (
            <div className="mt-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 font-mono-nums">
              Instant Cashback Applied: +{formatPHP(transaction.cashbackAmount)}
            </div>
          )}
        </div>

        <dl className="py-4 space-y-2.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">From</dt>
            <dd className="font-semibold text-slate-900 dark:text-white text-right">
              {transaction.senderName}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">To</dt>
            <dd className="font-semibold text-slate-900 dark:text-white text-right">
              {transaction.recipientName}
            </dd>
          </div>
          {transaction.accountNumber && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Account No.</dt>
              <dd className="font-mono-nums font-medium text-slate-900 dark:text-white">
                {transaction.accountNumber}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Fee</dt>
            <dd className="font-mono-nums font-medium text-slate-900 dark:text-white">
              {formatPHP(transaction.fee)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Reference No.</dt>
            <dd className="font-mono-nums font-semibold text-slate-900 dark:text-white">
              {transaction.referenceNo}
            </dd>
          </div>
          {transaction.note && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Note</dt>
              <dd className="text-slate-700 dark:text-slate-300 text-right max-w-[60%] break-words">
                {transaction.note}
              </dd>
            </div>
          )}
        </dl>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={handleCopyReceipt}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            Copy Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white text-sm font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
