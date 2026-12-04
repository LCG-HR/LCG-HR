import React, { useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import type { NavTab } from '../types/hub';

const LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAclyVqAjtfI9fvdw65QOhF18deV6cjgrNPDfzCJSVr1CD38cgvMJAbwjs_AYXzQrERux8-tCKTaqKIQMgm1MR-wTvU0SnGezsUqdUukF7dTs6OqDWQW_xh0tl4C3Af0PfSviRTKa6aSvnYJ-PIHhFjfR-ErJELMnd483Y1yv399S55PyqjA-fSegPQze7nMO9pl2_qSMIsU57nvL2gki_bDElgCn6cdC08aTj31511qlU';

interface NavItemConfig {
  id: NavTab;
  label: string;
  renderIcon: () => React.ReactNode;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'home',
    label: 'Home',
    renderIcon: () => (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    id: 'approvals',
    label: 'Approvals',
    renderIcon: () => (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.5l3 3 5-6" />
      </svg>
    ),
  },
  {
    id: 'work',
    label: 'Work',
    renderIcon: () => (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="18" rx="2" />
        <rect x="14" y="3" width="7" height="10" rx="2" />
      </svg>
    ),
  },
  {
    id: 'insights',
    label: 'Insights',
    renderIcon: () => (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, setActiveTab, toastMessage, clearToast } = useHubStore();
  const [logoError, setLogoError] = useState(false);

  const pendingApprovalsCount = state.approvals.filter((a) => a.status === 'pending').length;

  return (
    <div className="min-h-screen w-full max-w-md md:max-w-5xl mx-auto bg-surface flex flex-col md:px-6 md:py-4">
      <div className="min-h-screen md:min-h-[calc(100vh-2rem)] w-full bg-surface flex flex-col md:rounded-lg md:border md:border-outline md:shadow-sm md:overflow-hidden">
        {/* App Header */}
        <header className="bg-card px-page-margin md:px-6 py-3.5 flex items-center justify-between gap-8 border-b-4 border-accent shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-sm"
            aria-label="LeadCity Global Limited Home"
          >
            {!logoError ? (
              <img
                src={LOGO_URL}
                alt="LeadCity Global Limited"
                className="h-8 w-auto object-contain"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
              />
            ) : (
              <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                  <rect width="28" height="28" rx="6" fill="#1B2F4B" />
                  <path d="M7 20V8h3.2v9.2H17V20H7z" fill="#FFFFFF" />
                  <rect x="17" y="8" width="4" height="4" rx="1" fill="#F2A31B" />
                </svg>
                <span className="font-display text-title-md font-bold text-primary tracking-tight">
                  LeadCity Global
                </span>
              </span>
            )}
          </button>

          {/* Desktop Navigation Links */}
          <nav aria-label="Main desktop" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = state.activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2 px-1 text-label-lg whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isActive
                      ? 'text-primary font-semibold'
                      : 'text-on-surface-variant hover:text-primary font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {item.label}
                    {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-on-accent text-[11px] font-semibold tabular-nums">
                        {pendingApprovalsCount}
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Signature 4x2 LCG Mosaic Motif */}
          <div aria-hidden="true" className="grid grid-cols-4 gap-1 shrink-0">
            <span className="w-2 h-2 rounded-xs bg-secondary opacity-90" />
            <span className="w-2 h-2 rounded-xs bg-primary opacity-90" />
            <span className="w-2 h-2 rounded-xs bg-secondary opacity-50" />
            <span className="w-2 h-2 rounded-xs bg-accent" />
            <span className="w-2 h-2 rounded-xs bg-primary opacity-60" />
            <span className="w-2 h-2 rounded-xs bg-secondary opacity-80" />
            <span className="w-2 h-2 rounded-xs bg-secondary opacity-35" />
            <span className="w-2 h-2 rounded-xs bg-primary opacity-90" />
          </div>
        </header>

        {/* Main Content */}
        <main className="px-page-margin md:px-6 py-section md:py-6 flex flex-col gap-gutter-lg flex-1">
          {children}
        </main>

        {/* Toast Feedback */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-sm bg-primary text-on-primary rounded-md px-4 py-3 shadow-md flex items-center justify-between gap-3"
          >
            <span className="font-body text-body-sm font-medium">{toastMessage}</span>
            <button
              type="button"
              onClick={clearToast}
              className="text-accent font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Main"
          className="md:hidden sticky bottom-0 z-30 mt-auto bg-card border-t border-outline flex px-gutter-sm pt-1.5 pb-3"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = state.activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 px-1 min-h-11 transition-colors duration-120 ease-out focus-visible:outline-2 focus-visible:outline-primary rounded-sm ${
                  isActive
                    ? 'text-primary'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span className="relative inline-flex">
                  {item.renderIcon()}
                  {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-accent text-on-accent text-[10px] leading-[16px] font-semibold text-center tabular-nums">
                      {pendingApprovalsCount}
                    </span>
                  )}
                </span>
                <span className="font-label text-label-sm whitespace-nowrap shrink-0">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
