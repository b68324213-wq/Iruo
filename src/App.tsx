import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  History,
  Home,
  Moon,
  Plus,
  QrCode,
  ReceiptText,
  Send,
  Shield,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { ActivityView } from './components/ActivityView';
import { AdminView } from './components/AdminView';
import { AuthGate } from './components/AuthGate';
import { BillsView } from './components/BillsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import {
  BiometricAuthModal,
  CashInModal,
  GcashDeviceConnectModal,
  GSaveModal,
  MpinModal,
  QrPayModal,
  ReceiptModal,
  RewardsModal,
} from './components/Modals';
import { ProfileView } from './components/ProfileView';
import { SendMoneyView } from './components/SendMoneyView';
import { ADMIN_EMAIL, getInitials } from './lib/catalog';
import { auth, db, handleFirestoreError } from './lib/firebase';
import { ensureUserProvisioned } from './services/walletService';
import {
  AppRoute,
  DirectoryProfileDoc,
  OperationType,
  SavedBillerDoc,
  UserPrivateDoc,
  WalletDoc,
  WalletTransactionDoc,
} from './types/wallet';

function WalletShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [provisioned, setProvisioned] = useState(false);

  const [wallet, setWallet] = useState<WalletDoc | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivateDoc | null>(null);
  const [myDirectoryProfile, setMyDirectoryProfile] = useState<DirectoryProfileDoc | null>(null);
  const [directory, setDirectory] = useState<DirectoryProfileDoc[]>([]);
  const [transactions, setTransactions] = useState<WalletTransactionDoc[]>([]);
  const [savedBillers, setSavedBillers] = useState<SavedBillerDoc[]>([]);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const [route, setRoute] = useState<AppRoute>('home');
  const [billsCategory, setBillsCategory] = useState<
    'All' | 'Electricity' | 'Water' | 'Telco & Fiber' | 'Government' | 'Cable & TV'
  >('All');
  const [selectedPeerUid, setSelectedPeerUid] = useState<string | null>(null);

  const [showCashIn, setShowCashIn] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showGSave, setShowGSave] = useState(false);
  const [showRewards, setShowRewards] = useState(false);
  const [showDeviceConnectModal, setShowDeviceConnectModal] = useState(true);
  const [receiptTx, setReceiptTx] = useState<WalletTransactionDoc | null>(null);

  const [mpinChallenge, setMpinChallenge] = useState<{
    summary: string;
    action: () => Promise<void>;
  } | null>(null);

  const [biometricChallenge, setBiometricChallenge] = useState<{
    summary: string;
    amount: number;
    action: () => Promise<void>;
  } | null>(null);

  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);
  const [balanceDeltaFlash, setBalanceDeltaFlash] = useState<number | null>(null);
  const prevBalanceRef = useRef<number | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gcash_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('gcash_dark_mode', String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const showToast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ msg, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u && u.emailVerified) {
        setProvisioned(false);
        try {
          await ensureUserProvisioned(u);
          setProvisioned(true);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to initialize wallet', 'err');
        }
      } else {
        setProvisioned(false);
        setWallet(null);
        setUserPrivate(null);
        setMyDirectoryProfile(null);
        setDirectory([]);
        setTransactions([]);
        setSavedBillers([]);
        prevBalanceRef.current = null;
      }
    });
    return () => unsub();
  }, [showToast]);

  // Live Firestore subscriptions
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !provisioned) return;
    const uid = user.uid;

    const unsubWallet = onSnapshot(
      doc(db, 'wallets', uid),
      (snap) => {
        if (snap.exists()) {
          const nextWallet: WalletDoc = {
            id: snap.id,
            ...(snap.data() as Omit<WalletDoc, 'id'>),
          };
          if (
            prevBalanceRef.current !== null &&
            prevBalanceRef.current !== nextWallet.balance
          ) {
            const delta = Math.round((nextWallet.balance - prevBalanceRef.current) * 100) / 100;
            setBalanceDeltaFlash(delta);
            window.setTimeout(() => setBalanceDeltaFlash(null), 4000);
          }
          prevBalanceRef.current = nextWallet.balance;
          setWallet(nextWallet);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `wallets/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'usersPrivate', uid),
      (snap) => {
        if (snap.exists()) {
          setUserPrivate(snap.data() as UserPrivateDoc);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `usersPrivate/${uid}`)
    );

    const unsubMyDirectory = onSnapshot(
      doc(db, 'directory', uid),
      (snap) => {
        if (snap.exists()) {
          setMyDirectoryProfile(snap.data() as DirectoryProfileDoc);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `directory/${uid}`)
    );

    const unsubDirectory = onSnapshot(
      query(collection(db, 'directory'), where('isDiscoverable', '==', true), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DirectoryProfileDoc)
          .filter((d) => d.uid !== uid);
        list.sort((a, b) => a.displayName.localeCompare(b.displayName));
        setDirectory(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directory')
    );

    const unsubTx = onSnapshot(
      query(
        collection(db, 'transactions'),
        where('participantUids', 'array-contains', uid),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WalletTransactionDoc);
        list.sort((a, b) => {
          const ma =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : Date.now();
          const mb =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : Date.now();
          return mb - ma;
        });
        setTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );

    const unsubSavedBillers = onSnapshot(
      collection(db, 'wallets', uid, 'savedBillers'),
      (snap) => {
        setSavedBillers(snap.docs.map((d) => d.data() as SavedBillerDoc));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `wallets/${uid}/savedBillers`)
    );

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => setIsAdminDoc(snap.exists()),
      () => setIsAdminDoc(false)
    );

    return () => {
      unsubWallet();
      unsubPrivate();
      unsubMyDirectory();
      unsubDirectory();
      unsubTx();
      unsubSavedBillers();
      unsubAdmin();
    };
  }, [authReady, user, provisioned]);

  const isAdmin = useMemo(() => {
    if (!user) return false;
    return isAdminDoc || (user.email === ADMIN_EMAIL && user.emailVerified);
  }, [user, isAdminDoc]);

  const requireSecurityCheck = useCallback(
    (summary: string, amount: number, action: () => Promise<void>) => {
      const bioEnabled = userPrivate?.requireBiometric ?? true;
      const bioThreshold = userPrivate?.biometricThreshold ?? 2000;

      if (bioEnabled && amount >= bioThreshold) {
        setBiometricChallenge({ summary, amount, action });
        return;
      }

      if (userPrivate?.requireMpin && userPrivate?.mpinHash) {
        setMpinChallenge({ summary, action });
        return;
      }

      void action();
    },
    [userPrivate]
  );

  const handleSignOut = async () => {
    await signOut(auth);
    setRoute('home');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          Connecting to GCash Wallet...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate darkMode={darkMode} onToggleDark={() => setDarkMode((d) => !d)} />;
  }

  if (!wallet) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#007DFE] text-white font-extrabold flex items-center justify-center mx-auto">
            G
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Syncing real-time wallet ledger...
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Setting up verified balance &amp; P2P directory
          </p>
        </div>
      </div>
    );
  }

  const navItems: { id: AppRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'send', label: 'Send', icon: <Send className="w-4 h-4" /> },
    { id: 'bills', label: 'Bills', icon: <ReceiptText className="w-4 h-4" /> },
    { id: 'activity', label: 'Activity', icon: <History className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserIcon className="w-4 h-4" /> },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin', icon: <Shield className="w-4 h-4" /> });
  }

  const pageTitle: Record<AppRoute, string> = {
    home: 'Hello, ' + wallet.displayName.split(' ')[0],
    send: 'Send Money',
    bills: 'Pay Bills',
    activity: 'Transaction Activity',
    profile: 'Profile & Security',
    admin: 'Admin Console',
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 bg-gradient-to-r from-[#0052CC] to-[#007DFE] text-white">
          <div className="w-8 h-8 rounded-xl bg-white text-[#0052CC] flex items-center justify-center font-extrabold text-sm">
            G
          </div>
          <span className="text-base font-extrabold tracking-tight whitespace-nowrap">
            GCash Wallet
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'bills') setBillsCategory('All');
                  setRoute(item.id);
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-[#007DFE] dark:text-sky-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setRoute('profile')}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left cursor-pointer"
          >
            <div
              className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: wallet.avatarColor }}
            >
              {getInitials(wallet.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {wallet.displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono-nums">
                {wallet.walletTag}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Bar (GCash Blue on Mobile, Crisp Surface on Desktop) */}
        <header className="sticky top-0 z-20 h-12 md:h-16 bg-[#007DFE] md:bg-white/95 md:dark:bg-slate-900/95 text-white md:text-slate-900 md:dark:text-white backdrop-blur-md md:border-b md:border-slate-200 md:dark:border-slate-800 px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden w-7 h-7 rounded-lg bg-white text-[#0052CC] flex items-center justify-center font-extrabold text-xs shrink-0">
              G
            </div>
            <h1 className="text-sm md:text-lg font-bold truncate">
              {pageTitle[route]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setRoute('admin')}
                aria-label="Open Admin Console"
                className="md:hidden min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <Shield className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowQr(true)}
              aria-label="Open QR Pay"
              className="min-h-[36px] min-w-[36px] md:min-h-[40px] md:min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/15 md:bg-transparent md:border md:border-slate-200 md:dark:border-slate-700 text-white md:text-slate-700 md:dark:text-slate-300 hover:bg-white/25 md:hover:bg-slate-100 md:dark:hover:bg-slate-800 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="min-h-[36px] min-w-[36px] md:min-h-[40px] md:min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/15 md:bg-transparent md:border md:border-slate-200 md:dark:border-slate-700 text-white md:text-slate-700 md:dark:text-slate-300 hover:bg-white/25 md:hover:bg-slate-100 md:dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowCashIn(true)}
              className="hidden md:inline-flex min-h-[40px] px-3.5 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] text-white text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Cash In</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-6 pb-24 md:pb-10">
          {route === 'home' && (
            <HomeDashboard
              wallet={wallet}
              transactions={transactions}
              peers={directory}
              balanceDeltaFlash={balanceDeltaFlash}
              onNavigate={(r) => {
                if (r === 'bills') setBillsCategory('All');
                setRoute(r);
              }}
              onOpenCashIn={() => setShowCashIn(true)}
              onOpenQr={() => setShowQr(true)}
              onOpenLoad={() => {
                setBillsCategory('Telco & Fiber');
                setRoute('bills');
              }}
              onOpenGSave={() => setShowGSave(true)}
              onOpenRewards={() => setShowRewards(true)}
              onQuickSend={(peerUid) => {
                setSelectedPeerUid(peerUid);
                setRoute('send');
              }}
              onSelectTransaction={(tx) => setReceiptTx(tx)}
            />
          )}

          {route === 'send' && (
            <SendMoneyView
              wallet={wallet}
              peers={directory}
              selectedPeerUid={selectedPeerUid}
              onSelectPeer={setSelectedPeerUid}
              requireSecurityCheck={requireSecurityCheck}
              onSuccess={(tx) => {
                setReceiptTx(tx);
                showToast(`Sent to ${tx.recipientName}`);
              }}
              onError={(msg) => showToast(msg, 'err')}
            />
          )}

          {route === 'bills' && (
            <BillsView
              key={billsCategory}
              wallet={wallet}
              savedBillers={savedBillers}
              initialCategory={billsCategory}
              requireSecurityCheck={requireSecurityCheck}
              onSuccess={(tx) => {
                setReceiptTx(tx);
                showToast(`Paid ${tx.recipientName}`);
              }}
              onError={(msg) => showToast(msg, 'err')}
              onToast={(msg) => showToast(msg, 'ok')}
            />
          )}

          {route === 'activity' && (
            <ActivityView
              wallet={wallet}
              transactions={transactions}
              onSelectTransaction={(tx) => setReceiptTx(tx)}
            />
          )}

          {route === 'profile' && (
            <ProfileView
              wallet={wallet}
              userPrivate={userPrivate}
              directoryProfile={myDirectoryProfile}
              darkMode={darkMode}
              onToggleDark={() => setDarkMode((d) => !d)}
              onSignOut={() => void handleSignOut()}
              onToast={(msg) => showToast(msg, 'ok')}
              onError={(msg) => showToast(msg, 'err')}
            />
          )}

          {route === 'admin' && isAdmin && (
            <AdminView
              currentWallet={wallet}
              onToast={(msg) => showToast(msg, 'ok')}
              onError={(msg) => showToast(msg, 'err')}
            />
          )}
        </main>
      </div>

      {/* GCash-Style Mobile Bottom Tab Bar with Center QR Button (Compact <= 15% sticky height cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1"
      >
        <button
          type="button"
          onClick={() => setRoute('home')}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            route === 'home' ? 'text-[#007DFE] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setRoute('send')}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            route === 'send' ? 'text-[#007DFE] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Send</span>
        </button>

        <button
          type="button"
          onClick={() => setShowQr(true)}
          aria-label="Scan QR"
          className="px-3 flex items-center justify-center -mt-4 cursor-pointer"
        >
          <span className="w-12 h-12 rounded-full bg-[#007DFE] text-white shadow-md flex items-center justify-center ring-4 ring-white dark:ring-slate-900">
            <QrCode className="w-5 h-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setBillsCategory('All');
            setRoute('bills');
          }}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            route === 'bills' ? 'text-[#007DFE] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <ReceiptText className="w-4 h-4" />
          <span>Bills</span>
        </button>

        <button
          type="button"
          onClick={() => setRoute('profile')}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            route === 'profile' ? 'text-[#007DFE] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>Profile</span>
        </button>
      </nav>

      {/* Modals */}
      {showCashIn && (
        <CashInModal
          wallet={wallet}
          onClose={() => setShowCashIn(false)}
          onSuccess={(tx) => {
            setShowCashIn(false);
            setReceiptTx(tx);
            showToast('Cash-in credited to wallet');
          }}
          onError={(msg) => showToast(msg, 'err')}
        />
      )}

      {showQr && (
        <QrPayModal
          wallet={wallet}
          peers={directory}
          onClose={() => setShowQr(false)}
          onSelectRecipient={(uid) => {
            setShowQr(false);
            setSelectedPeerUid(uid);
            setRoute('send');
          }}
          onToast={(msg) => showToast(msg, 'ok')}
        />
      )}

      {showGSave && (
        <GSaveModal
          balance={wallet.balance}
          onClose={() => setShowGSave(false)}
          onCashIn={() => setShowCashIn(true)}
        />
      )}

      {showRewards && (
        <RewardsModal
          transactions={transactions}
          onClose={() => setShowRewards(false)}
          onGoToBills={() => {
            setBillsCategory('All');
            setRoute('bills');
          }}
        />
      )}

      {biometricChallenge && (
        <BiometricAuthModal
          amount={biometricChallenge.amount}
          actionSummary={biometricChallenge.summary}
          hasMpin={Boolean(userPrivate?.mpinHash)}
          onCancel={() => setBiometricChallenge(null)}
          onFallbackMpin={() => {
            const next = biometricChallenge;
            setBiometricChallenge(null);
            if (userPrivate?.mpinHash) {
              setMpinChallenge({ summary: next.summary, action: next.action });
            }
          }}
          onVerified={() => {
            const fn = biometricChallenge.action;
            setBiometricChallenge(null);
            void fn();
          }}
        />
      )}

      {mpinChallenge && userPrivate?.mpinHash && (
        <MpinModal
          uid={wallet.id}
          expectedHash={userPrivate.mpinHash}
          actionSummary={mpinChallenge.summary}
          onCancel={() => setMpinChallenge(null)}
          onVerified={() => {
            const fn = mpinChallenge.action;
            setMpinChallenge(null);
            void fn();
          }}
        />
      )}

      {showDeviceConnectModal && (
        <GcashDeviceConnectModal
          onCompleted={() => setShowDeviceConnectModal(false)}
          onToast={(msg) => showToast(msg, 'ok')}
        />
      )}

      {receiptTx && (
        <ReceiptModal
          transaction={receiptTx}
          currentUid={wallet.ownerUid}
          onClose={() => setReceiptTx(null)}
          onToast={(msg) => showToast(msg, 'ok')}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold text-white whitespace-nowrap ${
            toast.kind === 'err' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-slate-800'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WalletShell />
    </ErrorBoundary>
  );
}
