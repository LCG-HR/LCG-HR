import React from 'react';
import { ActionSheets } from './components/ActionSheets';
import { AppShell } from './components/AppShell';
import { CrmScreen } from './screens/CrmScreen';
import { HomeHodScreen } from './screens/HomeHodScreen';
import { HomeStaffScreen } from './screens/HomeStaffScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { InventoryScreen } from './screens/InventoryScreen';
import { LoginScreen } from './screens/LoginScreen';
import { RequisitionsScreen } from './screens/RequisitionsScreen';
import { SkincareScreen } from './screens/SkincareScreen';
import { WorkBoardScreen } from './screens/WorkBoardScreen';
import { HubProvider, useHubStore } from './store/useHubStore';
import { isSupervisorOrManagement } from './types/hub';

const HubViewport: React.FC = () => {
  const { session, state, isLoading, errorMessage, refreshHubState, logout } = useHubStore();
  const isNonStaffRole = state.me.role.trim().toLowerCase() !== 'staff';
  const canViewApprovals = isNonStaffRole && isSupervisorOrManagement(state.me);

  return (
    <AppShell>
      {!session ? (
        <LoginScreen />
      ) : isLoading ? (
        <div
          className="flex flex-col gap-gutter-lg py-1"
          role="status"
          aria-live="polite"
          aria-label="Loading workspace"
        >
          {/* Subtle header skeleton + quiet spinner */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2 animate-pulse">
              <div className="h-3.5 w-28 rounded-sm bg-secondary-container" />
              <div className="h-7 w-52 rounded-sm bg-secondary-container" />
              <div className="h-6 w-36 rounded-full bg-secondary-container mt-0.5" />
            </div>
            <div className="inline-flex items-center gap-2 pt-1 text-on-surface-variant">
              <svg
                className="animate-spin h-4 w-4 text-secondary"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="opacity-85"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
                />
              </svg>
              <span className="font-label text-label-md">Syncing</span>
            </div>
          </div>

          {/* Subtle translucent skeleton cards */}
          <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-2 md:items-start animate-pulse">
            <div className="rounded-lg bg-card/55 border border-outline-variant p-gutter-lg flex flex-col gap-3">
              <div className="h-4 w-24 rounded-sm bg-secondary-container" />
              <div className="h-5 w-44 rounded-sm bg-secondary-container" />
              <div className="h-3.5 w-36 rounded-sm bg-secondary-container/70" />
            </div>
            <div className="rounded-lg bg-card/55 border border-outline-variant p-gutter-lg flex flex-col gap-3">
              <div className="h-4 w-32 rounded-sm bg-secondary-container" />
              <div className="grid grid-cols-3 gap-gutter-sm">
                <div className="h-14 rounded-md bg-secondary-container/75" />
                <div className="h-14 rounded-md bg-secondary-container/75" />
                <div className="h-14 rounded-md bg-secondary-container/75" />
              </div>
            </div>
          </div>
        </div>
      ) : errorMessage ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm flex flex-col gap-3 items-start">
          <span className="inline-block bg-error-container text-on-error-container rounded-full px-2.5 py-0.5 font-label text-label-md">
            Board load error
          </span>
          <h1 className="font-headline text-headline-md text-on-card">
            Unable to load workspace data
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">{errorMessage}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refreshHubState()}
              className="min-h-10 bg-primary text-on-primary rounded-md px-4 py-2 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={logout}
              className="min-h-10 bg-secondary-container text-on-secondary-container rounded-md px-4 py-2 font-label text-label-lg hover:opacity-85 transition-opacity"
            >
              Switch user
            </button>
          </div>
        </div>
      ) : (
        <>
          {(state.activeTab === 'home' ||
            (state.activeTab === 'approvals' && !canViewApprovals)) && <HomeStaffScreen />}
          {state.activeTab === 'approvals' && canViewApprovals && <HomeHodScreen />}
          {state.activeTab === 'work' && <WorkBoardScreen />}
          {state.activeTab === 'requisitions' && <RequisitionsScreen />}
          {state.activeTab === 'pharmacies' && <CrmScreen />}
          {state.activeTab === 'skincare' && <SkincareScreen />}
          {state.activeTab === 'inventory' && <InventoryScreen />}
          {state.activeTab === 'insights' && <InsightsScreen />}
        </>
      )}
      <ActionSheets />
    </AppShell>
  );
};

export default function App() {
  return (
    <HubProvider>
      <HubViewport />
    </HubProvider>
  );
}
