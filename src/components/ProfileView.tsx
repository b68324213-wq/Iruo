import React, { useState } from 'react';
import { Fingerprint, Lock, LogOut, Moon, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { AVATAR_COLORS, formatPHP, getInitials, hashMpin } from '../lib/catalog';
import {
  updateBiometricSettings,
  updateMpinSettings,
  updateProfileSettings,
} from '../services/walletService';
import { DirectoryProfileDoc, UserPrivateDoc, WalletDoc } from '../types/wallet';

interface ProfileViewProps {
  wallet: WalletDoc;
  userPrivate: UserPrivateDoc | null;
  directoryProfile: DirectoryProfileDoc | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  wallet,
  userPrivate,
  directoryProfile,
  darkMode,
  onToggleDark,
  onSignOut,
  onToast,
  onError,
}) => {
  const [displayName, setDisplayName] = useState(wallet.displayName);
  const [walletTag, setWalletTag] = useState(wallet.walletTag);
  const [mobileNumber, setMobileNumber] = useState(userPrivate?.mobileNumber || '0917 880 4210');
  const [avatarColor, setAvatarColor] = useState(wallet.avatarColor);
  const [isDiscoverable, setIsDiscoverable] = useState(
    directoryProfile ? directoryProfile.isDiscoverable : true
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [requireMpin, setRequireMpin] = useState(userPrivate?.requireMpin || false);
  const [savingPin, setSavingPin] = useState(false);

  const [requireBiometric, setRequireBiometric] = useState(
    userPrivate?.requireBiometric ?? true
  );
  const [biometricThreshold, setBiometricThreshold] = useState(
    userPrivate?.biometricThreshold ?? 2000
  );
  const [savingBio, setSavingBio] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfileSettings({
        uid: wallet.id,
        displayName,
        walletTag,
        avatarColor,
        mobileNumber,
        isDiscoverable,
      });
      onToast('Wallet profile updated');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveMpin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = newPin.trim();
    if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
      onError('MPIN must be exactly 4 digits (0–9).');
      return;
    }
    if (!cleanPin && requireMpin && !userPrivate?.mpinHash) {
      onError('Enter a 4-digit MPIN before enabling MPIN lock.');
      return;
    }

    setSavingPin(true);
    try {
      const mpinHash = cleanPin
        ? await hashMpin(cleanPin, wallet.id)
        : userPrivate?.mpinHash || '';
      await updateMpinSettings({
        uid: wallet.id,
        mpinHash,
        requireMpin,
      });
      setNewPin('');
      onToast(requireMpin ? 'MPIN security lock enabled' : 'MPIN settings saved');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update MPIN.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleSaveBiometric = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBio(true);
    try {
      await updateBiometricSettings({
        uid: wallet.id,
        requireBiometric,
        biometricThreshold,
      });
      onToast(
        requireBiometric
          ? `Biometric gate active for transactions ≥ ${formatPHP(biometricThreshold)}`
          : 'Biometric gate disabled'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save biometric settings.');
    } finally {
      setSavingBio(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Account Summary & Preferences */}
      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-full text-white text-lg font-extrabold flex items-center justify-center shrink-0"
              style={{ backgroundColor: avatarColor }}
            >
              {getInitials(wallet.displayName)}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                {wallet.displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums truncate">
                {wallet.walletTag} · {wallet.kycTier} Tier
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {userPrivate?.email}
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Google Verified Identity · Real-Time Firestore Sync</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#007DFE] shrink-0" />
              <span>PII isolated in encrypted owner-only record</span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onToggleDark}
              className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-between cursor-pointer"
            >
              <span>Appearance</span>
              <span className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {darkMode ? 'Dark Mode' : 'Light Mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-sm font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </section>
      </div>

      {/* Right: Edit Profile, Biometric Gate & MPIN Security */}
      <div className="lg:col-span-7 space-y-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Wallet Profile Settings
          </h2>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Display Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
                />
              </div>

              <div>
                <label htmlFor="prof-tag" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Wallet Tag
                </label>
                <input
                  id="prof-tag"
                  type="text"
                  maxLength={40}
                  value={walletTag}
                  onChange={(e) => setWalletTag(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-mobile" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Mobile Number (Private)
              </label>
              <input
                id="prof-mobile"
                type="text"
                maxLength={24}
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                Avatar Accent
              </span>
              <div className="flex items-center gap-2.5">
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAvatarColor(color)}
                    aria-label={`Select color ${color}`}
                    className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${
                      avatarColor === color ? 'ring-2 ring-offset-2 ring-[#007DFE] scale-110' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isDiscoverable}
                onChange={(e) => setIsDiscoverable(e.target.checked)}
                className="w-4 h-4 rounded accent-[#007DFE]"
              />
              <span>Allow peers to find my wallet tag in Express Send directory</span>
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[44px] px-5 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {savingProfile ? 'Saving profile...' : 'Save Profile Changes'}
            </button>
          </form>
        </section>

        {/* Biometric Authentication Gate Settings */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Fingerprint className="w-4 h-4 text-[#007DFE]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Biometric Gate (Fingerprint / Face ID)
            </h2>
          </div>

          <form onSubmit={handleSaveBiometric} className="space-y-4">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requireBiometric}
                onChange={(e) => setRequireBiometric(e.target.checked)}
                className="w-4 h-4 rounded accent-[#007DFE]"
              />
              <span>Require Fingerprint or Face ID verification for high-value transactions</span>
            </label>

            {requireBiometric && (
              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                  High-Value Threshold
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Always (₱0+)', val: 0 },
                    { label: '₱1,000+', val: 1000 },
                    { label: '₱2,000+', val: 2000 },
                    { label: '₱5,000+', val: 5000 },
                    { label: '₱10,000+', val: 10000 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setBiometricThreshold(opt.val)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono-nums cursor-pointer transition-colors ${
                        biometricThreshold === opt.val
                          ? 'bg-[#007DFE] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingBio}
              className="min-h-[44px] px-5 rounded-xl bg-[#007DFE] hover:bg-[#0066D6] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {savingBio ? 'Saving biometric settings...' : 'Save Biometric Preferences'}
            </button>
          </form>
        </section>

        {/* 4-Digit MPIN Security */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-[#007DFE]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              4-Digit MPIN Security
            </h2>
          </div>

          <form onSubmit={handleSaveMpin} className="space-y-4">
            <div>
              <label htmlFor="mpin-input" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                {userPrivate?.mpinHash ? 'Change 4-Digit MPIN (Leave blank to keep current)' : 'Set 4-Digit MPIN'}
              </label>
              <input
                id="mpin-input"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-44 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-lg font-mono-nums tracking-[0.5em] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007DFE]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requireMpin}
                onChange={(e) => setRequireMpin(e.target.checked)}
                className="w-4 h-4 rounded accent-[#007DFE]"
              />
              <span>Require 4-digit MPIN confirmation before every P2P transfer &amp; bill payment</span>
            </label>

            <button
              type="submit"
              disabled={savingPin}
              className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 text-sm font-semibold cursor-pointer"
            >
              {savingPin ? 'Updating MPIN...' : 'Save MPIN Settings'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
