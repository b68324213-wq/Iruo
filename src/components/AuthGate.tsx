import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowUpRight,
  Fingerprint,
  Gift,
  History,
  Lock,
  Moon,
  PiggyBank,
  Plus,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

interface AuthGateProps {
  darkMode: boolean;
  onToggleDark: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ darkMode, onToggleDark }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewFeature, setPreviewFeature] = useState<'wallet' | 'biometric' | 'bills'>('wallet');

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const previewServices = [
    { label: 'Send', icon: <Send className="w-4 h-4" />, tint: 'bg-blue-50 dark:bg-blue-950/60 text-[#007DFE]' },
    { label: 'Cash In', icon: <Plus className="w-4 h-4" />, tint: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600' },
    { label: 'QR Pay', icon: <QrCode className="w-4 h-4" />, tint: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600' },
    { label: 'Bills', icon: <ReceiptText className="w-4 h-4" />, tint: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600' },
    { label: 'Load', icon: <Smartphone className="w-4 h-4" />, tint: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600' },
    { label: 'GSave', icon: <PiggyBank className="w-4 h-4" />, tint: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600' },
    { label: 'Rewards', icon: <Gift className="w-4 h-4" />, tint: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600' },
    { label: 'History', icon: <History className="w-4 h-4" />, tint: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* GCash Royal Blue Brand Header Band */}
      <div className="bg-gradient-to-r from-[#0052CC] to-[#007DFE] text-white">
        <header className="max-w-6xl w-full mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <div className="w-9 h-9 rounded-xl bg-white text-[#0052CC] flex items-center justify-center font-extrabold text-lg shadow-xs">
              G
            </div>
            <span className="text-lg font-extrabold tracking-tight">GCash</span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-blue-100">
            <button
              type="button"
              onClick={() => setPreviewFeature('wallet')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Wallet Overview
            </button>
            <button
              type="button"
              onClick={() => setPreviewFeature('biometric')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Biometric Security
            </button>
            <button
              type="button"
              onClick={() => setPreviewFeature('bills')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Bills &amp; Cashback
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Toggle color theme"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="min-h-[40px] px-4 rounded-xl bg-white text-[#0052CC] hover:bg-blue-50 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? 'Signing in...' : 'Log In'}
            </button>
          </div>
        </header>
      </div>

      {/* Login Dashboard Main */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 md:py-12 grid lg:grid-cols-12 gap-10 items-center">
        {/* Left: Login & Security Card */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-bold tracking-wide text-[#007DFE] dark:text-sky-400">
              GCash Digital Wallet · Philippines
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] [text-wrap:balance]">
              Your all-in-one GCash wallet, synced live.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 max-w-lg leading-relaxed">
              Sign in to access real-time balance updates, instant peer-to-peer transfers via QR or wallet tag, integrated bill payments with cashback, and biometric transaction protection.
            </p>
          </div>

          {/* Login Action Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Sign in to GCash
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Verified account access · Instant ₱ 12,500.00 starter wallet
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#007DFE] dark:text-sky-400 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-3 shadow-xs transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.92h5.27c-.23 1.46-1.69 4.28-5.27 4.28-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.8 4.08 14.7 3.1 12.18 3.1 7.1 3.1 3 7.2 3 12.45s4.1 9.35 9.18 9.35c5.3 0 8.82-3.73 8.82-8.98 0-.6-.07-1.06-.15-1.72z"
                />
              </svg>
              {loading ? 'Connecting your wallet...' : 'Continue with Google'}
            </button>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="font-bold text-slate-900 dark:text-white font-mono-nums">₱ 0.00</div>
                <div className="text-slate-500 dark:text-slate-400">P2P Transfer Fee</div>
              </div>
              <div>
                <div className="font-bold text-slate-900 dark:text-white font-mono-nums">Up to 5%</div>
                <div className="text-slate-500 dark:text-slate-400">Bills Cashback</div>
              </div>
              <div>
                <div className="font-bold text-slate-900 dark:text-white">Face ID / Touch</div>
                <div className="text-slate-500 dark:text-slate-400">Biometric Gate</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive GCash Dashboard Showcase */}
        <div className="lg:col-span-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            {/* Showcase Tabs */}
            <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setPreviewFeature('wallet')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  previewFeature === 'wallet'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Wallet Home
              </button>
              <button
                type="button"
                onClick={() => setPreviewFeature('biometric')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  previewFeature === 'biometric'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Biometric Gate
              </button>
              <button
                type="button"
                onClick={() => setPreviewFeature('bills')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  previewFeature === 'bills'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Bills &amp; QR
              </button>
            </div>

            {previewFeature === 'wallet' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-gradient-to-br from-[#007DFE] to-[#0052CC] text-white p-5 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-blue-100">
                      Available Balance · Verified
                    </span>
                    <span className="text-xs font-bold tracking-tight">GCash</span>
                  </div>
                  <div className="mt-2 text-3xl font-extrabold font-mono-nums">
                    ₱ 12,500.00
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-blue-100">
                    <span>Instant P2P &amp; Bills Ready</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-white">
                      + Cash In
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3">
                  {previewServices.map((svc) => (
                    <div
                      key={svc.label}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-slate-50/80 dark:bg-slate-800/40"
                    >
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${svc.tint}`}>
                        {svc.icon}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        {svc.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewFeature === 'biometric' && (
              <div className="py-4 space-y-4 text-center">
                <div className="w-20 h-20 rounded-full bg-blue-50 dark:bg-blue-950/60 border-2 border-[#007DFE] text-[#007DFE] dark:text-sky-400 flex items-center justify-center mx-auto">
                  <Fingerprint className="w-10 h-10" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Fingerprint &amp; Face ID Protection
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                    High-value transfers and bill payments above your chosen threshold trigger an instant biometric verification gate alongside optional 4-digit MPIN security.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Protected by atomic Firestore ledger rules</span>
                </div>
              </div>
            )}

            {previewFeature === 'bills' && (
              <div className="space-y-3">
                {[
                  { name: 'Meralco Electric', cat: 'Electricity · 3% Cashback', amt: '₱ 3,420.00' },
                  { name: 'Globe Postpaid', cat: 'Telco & Fiber · 5% Cashback', amt: '₱ 1,499.00' },
                  { name: 'Maynilad Water', cat: 'Water Utility · 2% Cashback', amt: '₱ 640.50' },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.cat}
                      </div>
                    </div>
                    <span className="text-sm font-bold font-mono-nums text-slate-900 dark:text-white">
                      {item.amt}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
