import React, { useEffect, useRef, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  isSupervisorOrManagement,
  type BranchLocationFilter,
  type NavTab,
} from '../types/hub';

const LOGO_URL = '/assets/aistudio/image_cb3f6ac2.png';

const LOCATION_OPTIONS: BranchLocationFilter[] = [
  'All Branches',
  'Jabi HQ',
  'Hutu Outlet',
];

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
        width="20"
        height="20"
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
    id: 'work',
    label: 'Work',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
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
    id: 'approvals',
    label: 'Approvals',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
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
    id: 'requisitions',
    label: 'Requisitions',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 1V2H4z" />
        <path d="M8 7h8M8 11h8M8 15h5" />
      </svg>
    ),
  },
  {
    id: 'pharmacies',
    label: 'Pharmacies',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 21h18" />
        <path d="M5 21V7l7-4 7 4v14" />
        <path d="M12 9v6M9 12h6" />
      </svg>
    ),
  },
  {
    id: 'skincare',
    label: 'Skincare',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3c2.5 3.5 5 6.3 5 9.5a5 5 0 0 1-10 0C7 9.3 9.5 6.5 12 3z" />
        <path d="M12 13v4" />
      </svg>
    ),
  },
  {
    id: 'inventory',
    label: 'Inventory',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    ),
  },
  {
    id: 'insights',
    label: 'Insights',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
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
  const {
    isKioskMode,
    session,
    state,
    selectedLocation,
    setSelectedLocation,
    setActiveTab,
    logout,
    toastMessage,
    toastTone,
    clearToast,
    notifications,
    unreadAlertCount,
    activeAlertToast,
    dismissAlertToast,
    markAlertsSeen,
    clearUnreadBadge,
    pollAlertsNow,
  } = useHubStore();
  const [logoError, setLogoError] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const bellContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!session) {
      setIsBellOpen(false);
    }
  }, [session]);

  useEffect(() => {
    if (!isBellOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        bellContainerRef.current &&
        !bellContainerRef.current.contains(event.target as Node)
      ) {
        setIsBellOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isBellOpen]);

  const handleToggleBell = () => {
    setIsBellOpen((prev) => {
      const next = !prev;
      if (next) {
        clearUnreadBadge();
        void markAlertsSeen();
      }
      return next;
    });
  };

  const pendingApprovalsCount = state.inbox.length;
  const isNonStaffRole = state.me.role.trim().toLowerCase() !== 'staff';
  const canViewApprovals = isNonStaffRole && isSupervisorOrManagement(state.me);
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === 'approvals') return canViewApprovals;
    return true;
  });

  return (
    <div className="min-h-screen w-full max-w-md md:max-w-6xl mx-auto bg-surface flex flex-col md:px-6 md:py-4">
      <div className="min-h-screen md:min-h-[calc(100vh-2rem)] w-full bg-surface flex flex-col md:rounded-lg md:border md:border-outline md:shadow-sm md:overflow-hidden">
        {/* App Header */}
        <header className="bg-card px-page-margin md:px-6 py-3 flex items-center justify-between gap-3 lg:gap-6 border-b border-outline shrink-0">
          <button
            type="button"
            onClick={() => session && setActiveTab('home')}
            className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-sm"
            aria-label="LeadGate Rx Home"
          >
            {!logoError ? (
              <img
                src={LOGO_URL}
                alt="LeadGate Rx Pharmacy and Stores"
                className="h-9 w-auto object-contain"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
              />
            ) : (
              <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                  <path
                    d="M14 2 4 6v7c0 6.5 4.3 11.4 10 13 5.7-1.6 10-6.5 10-13V6L14 2z"
                    fill="#047371"
                  />
                  <path
                    d="M12.5 8h3v3.5H19v3h-3.5V18h-3v-3.5H9v-3h3.5V8z"
                    fill="#84BD22"
                  />
                </svg>
                <span className="font-display text-title-md font-bold text-primary tracking-tight whitespace-nowrap">
                  LeadGate Rx
                </span>
              </span>
            )}
          </button>

          {/* Desktop Navigation Links */}
          {session && (
            <nav
              aria-label="Main desktop"
              className="hidden md:flex items-center gap-2.5 lg:gap-4 overflow-x-auto min-w-0"
            >
              {visibleNavItems.map((item) => {
                const isActive = state.activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-2 px-1 text-label-md lg:text-label-lg whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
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
          )}

          {/* Right Zone: Branch Location Filter, Notifications & Lock */}
          <div className="flex items-center gap-2 shrink-0">
            {session && (
              <label className="flex items-center shrink-0">
                <span className="sr-only">Branch Location Filter</span>
                <select
                  aria-label="Filter by branch location"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value as BranchLocationFilter)}
                  className="min-h-9 max-w-[132px] sm:max-w-none rounded-md border border-outline bg-surface px-2.5 py-1.5 font-label text-label-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
                >
                  {LOCATION_OPTIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {session && (
              <div ref={bellContainerRef} className="relative">
                <button
                  type="button"
                  onClick={handleToggleBell}
                  aria-label={
                    unreadAlertCount > 0
                      ? `Notifications (${unreadAlertCount} unread)`
                      : 'Notifications'
                  }
                  aria-expanded={isBellOpen}
                  aria-haspopup="true"
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded-md text-on-surface-variant hover:text-primary hover:bg-surface transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {unreadAlertCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-white text-[10px] leading-[18px] font-bold text-center tabular-nums shadow-xs">
                      {unreadAlertCount > 99 ? '99+' : unreadAlertCount}
                    </span>
                  )}
                </button>

                {isBellOpen && (
                  <div
                    role="region"
                    aria-label="Recent notifications"
                    className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] bg-card border border-outline rounded-md shadow-lg z-50 overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 border-b border-outline bg-surface/60 flex items-center justify-between gap-2">
                      <span className="font-title text-title-sm font-semibold text-primary">
                        Notifications
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void pollAlertsNow()}
                          className="font-label text-label-sm text-secondary hover:text-primary transition-colors"
                        >
                          Refresh
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsBellOpen(false)}
                          className="font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors"
                        >
                          Close
                        </button>
                      </div>
                    </div>

                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center font-body text-body-sm text-on-surface-variant">
                        No recent notifications.
                      </div>
                    ) : (
                      <ul className="max-h-80 overflow-y-auto divide-y divide-outline-variant">
                        {notifications.map((item) => {
                          const content = (
                            <div className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                  item.read ? 'bg-outline' : 'bg-error'
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <p className="font-label text-label-lg text-primary truncate">
                                    {item.title}
                                  </p>
                                  {item.createdAt && (
                                    <span className="font-body text-[11px] text-on-surface-variant shrink-0">
                                      {item.createdAt}
                                    </span>
                                  )}
                                </div>
                                {item.msg && (
                                  <p className="mt-0.5 font-body text-body-sm text-on-surface-variant break-words">
                                    {item.msg}
                                  </p>
                                )}
                                {item.link && (
                                  <span className="mt-1 inline-flex items-center gap-1 font-label text-label-sm text-secondary">
                                    Open link
                                    <svg
                                      width="12"
                                      height="12"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                      <polyline points="15 3 21 3 21 9" />
                                      <line x1="10" y1="14" x2="21" y2="3" />
                                    </svg>
                                  </span>
                                )}
                              </div>
                            </div>
                          );

                          return (
                            <li key={item.id}>
                              {item.link ? (
                                <a
                                  href={item.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    setIsBellOpen(false);
                                    void markAlertsSeen();
                                  }}
                                  className="block px-3.5 py-2.5 hover:bg-surface/70 transition-colors"
                                >
                                  {content}
                                </a>
                              ) : (
                                <div className="px-3.5 py-2.5">{content}</div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
            {session && (
              <button
                type="button"
                onClick={logout}
                className="font-label text-label-md text-on-surface-variant hover:text-primary px-2 py-1 rounded-sm transition-colors whitespace-nowrap shrink-0"
              >
                Lock
              </button>
            )}
          </div>
        </header>

        {/* Front Desk Kiosk Banner */}
        {isKioskMode && (
          <div
            role="status"
            className="bg-accent text-on-accent px-page-margin md:px-6 py-2.5 flex items-center justify-center text-center border-b border-primary/15 shrink-0"
          >
            <span className="font-label text-label-lg">
              Front desk kiosk: sign in and out here
            </span>
          </div>
        )}

        {/* Main Content */}
        <main className="px-page-margin md:px-6 py-section md:py-6 flex flex-col gap-gutter-lg flex-1">
          {children}
        </main>

        {/* Floating Notification Alert Toast */}
        {session && activeAlertToast && (
          <div
            role="alert"
            aria-live="assertive"
            className="fixed top-3 left-1/2 -translate-x-1/2 md:top-4 md:right-6 md:left-auto md:translate-x-0 z-50 w-[calc(100%-1.5rem)] max-w-sm bg-card text-on-card border border-primary/30 rounded-md shadow-lg flex items-start overflow-hidden"
          >
            {activeAlertToast.link ? (
              <a
                href={activeAlertToast.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void markAlertsSeen();
                  dismissAlertToast();
                }}
                className="flex-1 min-w-0 p-3.5 pr-2 hover:bg-surface/60 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full bg-secondary-container text-primary shrink-0">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-title text-title-sm font-semibold text-primary">
                      {activeAlertToast.title}
                    </p>
                    {activeAlertToast.msg && (
                      <p className="mt-0.5 font-body text-body-sm text-on-surface-variant break-words">
                        {activeAlertToast.msg}
                      </p>
                    )}
                    <span className="mt-1.5 inline-flex items-center gap-1 font-label text-label-sm text-secondary underline">
                      Open link in new tab
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </span>
                  </div>
                </div>
              </a>
            ) : (
              <div className="flex-1 min-w-0 p-3.5 pr-2">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full bg-secondary-container text-primary shrink-0">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-title text-title-sm font-semibold text-primary">
                      {activeAlertToast.title}
                    </p>
                    {activeAlertToast.msg && (
                      <p className="mt-0.5 font-body text-body-sm text-on-surface-variant break-words">
                        {activeAlertToast.msg}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={dismissAlertToast}
              aria-label="Dismiss notification"
              className="p-2.5 text-on-surface-variant hover:text-primary transition-colors shrink-0"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}

        {/* Toast Feedback */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-sm rounded-md px-4 py-3 shadow-md flex items-center justify-between gap-3 ${
              toastTone === 'success'
                ? 'bg-success text-white'
                : 'bg-primary text-on-primary'
            }`}
          >
            <span className="inline-flex items-center gap-2 font-body text-body-sm font-medium">
              {toastTone === 'success' && (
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
              )}
              <span>{toastMessage}</span>
            </span>
            <button
              type="button"
              onClick={clearToast}
              className={`font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 ${
                toastTone === 'success' ? 'text-white/90 underline' : 'text-accent'
              }`}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile Bottom Navigation */}
        {session && (
          <nav
            aria-label="Main"
            className="md:hidden sticky bottom-0 z-30 mt-auto bg-card border-t border-outline flex overflow-x-auto px-gutter-sm pt-1.5 pb-2.5 gap-1"
          >
            {visibleNavItems.map((item) => {
              const isActive = state.activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-w-[66px] shrink-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 min-h-11 transition-colors duration-120 ease-out focus-visible:outline-2 focus-visible:outline-primary rounded-sm ${
                    isActive
                      ? 'text-primary font-semibold bg-secondary-container/60'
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
                  <span className="font-label text-[10px] whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
};
