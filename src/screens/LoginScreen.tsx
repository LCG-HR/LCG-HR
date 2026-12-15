import React, { useEffect, useState } from 'react';
import { useHubStore } from '../store/useHubStore';

export const LoginScreen: React.FC = () => {
  const {
    isKioskMode,
    staffList,
    isLoadingStaff,
    staffError,
    isUnlocking,
    authError,
    kioskSuccess,
    clearKioskFeedback,
    loadStaff,
    login,
    kioskSignIn,
    kioskSignOut,
  } = useHubStore();

  const [selectedId, setSelectedId] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);

  useEffect(() => {
    if (!isKioskMode && staffList.length > 0 && !selectedId) {
      setSelectedId(staffList[0].id);
    }
  }, [isKioskMode, staffList, selectedId]);

  const resetForm = () => {
    setSelectedId('');
    setPin('');
    setShowPin(false);
  };

  const handleKioskAction = async (action: 'in' | 'out') => {
    if (!selectedId || !pin.trim() || isUnlocking) return;
    const ok =
      action === 'in'
        ? await kioskSignIn(selectedId, pin.trim())
        : await kioskSignOut(selectedId, pin.trim());
    if (ok) {
      resetForm();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !pin.trim() || isUnlocking) return;
    if (isKioskMode) {
      void handleKioskAction('in');
      return;
    }
    void login(selectedId, pin.trim());
  };

  return (
    <div className="flex-1 flex flex-col justify-center py-6">
      <div className="w-full max-w-md mx-auto flex flex-col gap-gutter-lg">
        <section className="flex flex-col items-start gap-gutter-xs">
          <div className="flex items-center gap-2.5 mb-1">
            <svg width="36" height="36" viewBox="0 0 32 32" aria-hidden="true">
              <rect x="2" y="2" width="28" height="28" rx="6" fill="#1B2F4B" />
              <path
                d="M8 23V12l5-3v14M13 23V9l6-3v17M19 23v-9l5 3v6"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="6" y="23.5" width="20" height="2" rx="1" fill="#F2A31B" />
            </svg>
            <p className="font-label text-label-md text-primary uppercase tracking-wider">
              LeadCity Global Limited
            </p>
          </div>
          <h1 className="font-display text-display-sm text-on-surface text-balance">
            LCG Team Hub
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {isKioskMode
              ? 'Select your name, enter your PIN, and tap Sign In or Sign Out.'
              : 'Select your name and enter your PIN to open your workspace.'}
          </p>
        </section>

        <section className="bg-card text-on-card rounded-lg p-gutter-xl border border-outline-variant shadow-sm flex flex-col gap-4">
          {staffError ? (
            <div className="flex flex-col gap-3">
              <div className="bg-error-container text-on-error-container rounded-md p-3">
                <p className="font-label text-label-md">Unable to load staff directory</p>
                <p className="font-body text-body-sm mt-0.5">{staffError}</p>
              </div>
              <button
                type="button"
                onClick={() => void loadStaff()}
                className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
              >
                Retry loading staff
              </button>
            </div>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-on-card">Staff member</span>
                <select
                  value={selectedId}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    clearKioskFeedback();
                  }}
                  disabled={isLoadingStaff || isUnlocking || staffList.length === 0}
                  required
                  className="w-full min-h-11 rounded-md border border-outline bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                >
                  {isLoadingStaff ? (
                    <option value="">Loading staff...</option>
                  ) : staffList.length === 0 ? (
                    <option value="">No staff records returned</option>
                  ) : (
                    <>
                      {isKioskMode && <option value="">Select your name...</option>}
                      {staffList.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                          {member.role ? ` — ${member.role}` : ''}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </label>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="lcg-pin-input"
                    className="font-label text-label-lg text-on-card"
                  >
                    PIN
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="font-label text-label-md text-secondary hover:text-primary transition-colors"
                  >
                    {showPin ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  id="lcg-pin-input"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="current-password"
                  placeholder="Enter your PIN"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    clearKioskFeedback();
                  }}
                  disabled={isLoadingStaff || isUnlocking}
                  required
                  className="w-full min-h-11 rounded-md border border-outline bg-surface px-3 py-2.5 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </div>

              {kioskSuccess && (
                <div
                  role="status"
                  aria-live="polite"
                  className="bg-success-container text-on-success-container rounded-md px-3 py-2.5 flex items-center gap-2"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <p className="font-body text-body-sm font-semibold">{kioskSuccess}</p>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="bg-error-container text-on-error-container rounded-md px-3 py-2.5"
                >
                  <p className="font-body text-body-sm font-medium">{authError}</p>
                </div>
              )}

              {isKioskMode ? (
                <div className="flex flex-col gap-2.5 mt-1">
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleKioskAction('in')}
                      disabled={isLoadingStaff || isUnlocking || !selectedId || !pin.trim()}
                      className="flex-1 min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {isUnlocking ? 'Processing...' : 'Sign In'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleKioskAction('out')}
                      disabled={isLoadingStaff || isUnlocking || !selectedId || !pin.trim()}
                      className="flex-1 min-h-11 bg-secondary-container text-on-secondary-container rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-85 transition-opacity disabled:opacity-50"
                    >
                      {isUnlocking ? 'Processing...' : 'Sign Out'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedId || !pin.trim() || isUnlocking) return;
                      void login(selectedId, pin.trim());
                    }}
                    disabled={isLoadingStaff || isUnlocking || !selectedId || !pin.trim()}
                    className="font-label text-label-md text-secondary hover:text-primary py-1 transition-colors disabled:opacity-40"
                  >
                    Open workspace instead
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={isLoadingStaff || isUnlocking || !selectedId || !pin.trim()}
                  className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50 mt-1"
                >
                  {isUnlocking ? 'Unlocking...' : 'Unlock'}
                </button>
              )}
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
