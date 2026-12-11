import React, { useMemo } from 'react';
import { MyActivitiesCard } from '../components/MyActivitiesCard';
import { useHubStore } from '../store/useHubStore';
import {
  isSupervisorOrManagement,
  matchesBranchLocation,
  normalizeBranchLocationLabel,
} from '../types/hub';

function parseInsightNumber(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = Number(String(val).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(cleaned) && String(val).trim() !== '' ? cleaned : null;
}

function formatInsightValue(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '--';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val.toLocaleString() : '--';
  }
  const str = String(val).trim();
  return str || '--';
}

function formatInsightRate(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '--';
  const str = String(val).trim();
  if (!str) return '--';
  if (str.endsWith('%')) return str;
  const num = parseInsightNumber(val);
  return num !== null ? `${num}%` : str;
}

function clampPercent(val: number | string | null | undefined): number {
  const num = parseInsightNumber(val);
  if (num === null) return 0;
  return Math.max(0, Math.min(100, num));
}

export const HomeStaffScreen: React.FC = () => {
  const {
    session,
    isKioskMode,
    isSyncing,
    state,
    selectedLocation,
    businessInsights,
    isLoadingBusinessInsights,
    businessInsightsError,
    loadBusinessInsights,
    openSheet,
    setActiveTab,
    setWorkFilter,
    kioskSignIn,
    kioskSignOut,
    refreshHubState,
    departForOutdoorVisit,
    returnFromOutdoorVisit,
    openTaskOnBoard,
  } = useHubStore();

  const { me, signInTime, outdoorVisit, policies, leads, inbox, tasks, teamToday } = state;

  const hasAnyMyItemLocation = useMemo(
    () =>
      state.myItems.some((item) =>
        Boolean(normalizeBranchLocationLabel(item.location || item.loc))
      ),
    [state.myItems]
  );

  const scopedMyItems = useMemo(
    () =>
      state.myItems.filter((item) =>
        matchesBranchLocation(item.location || item.loc, selectedLocation, hasAnyMyItemLocation)
      ),
    [state.myItems, selectedLocation, hasAnyMyItemLocation]
  );
  const roleLabel = [me.role, me.sdept || me.dept].filter(Boolean).join(' · ') || 'Staff';

  const roleLower = me.role.trim().toLowerCase();
  const isStaffRole = roleLower === 'staff';
  const isSupervisorOrManagementRole =
    !isStaffRole &&
    (roleLower === 'supervisor' ||
      roleLower === 'management' ||
      isSupervisorOrManagement(me));

  const staffOpenTasks = tasks.filter((task) => {
    if (task.status === 'Done' || task.status === 'Cancelled') return false;
    if (task.aid && me.id && task.aid.trim() === me.id.trim()) return true;
    if (
      task.assignee &&
      me.name &&
      task.assignee.trim().toLowerCase() === me.name.trim().toLowerCase()
    ) {
      return true;
    }
    return task.mine === true;
  });

  const actionTasks = staffOpenTasks.slice(0, 2);
  const actionInboxItems = inbox.slice(0, 2);
  const totalActionCount = isSupervisorOrManagementRole ? inbox.length : staffOpenTasks.length;
  const hasReturnedOutdoorReport = Boolean(
    outdoorVisit && outdoorVisit.title && outdoorVisit.stage === 'returned'
  );

  const executiveSummaryCards = [
    {
      key: 'revenue-collected',
      label: 'Revenue Collected',
      value: formatInsightValue(businessInsights?.revenueCollected),
    },
    {
      key: 'outstanding-balance',
      label: 'Outstanding Balance',
      value: formatInsightValue(businessInsights?.outstandingBalance),
    },
    {
      key: 'company-expenditure',
      label: 'Company Expenditure',
      value: formatInsightValue(businessInsights?.companyExpenditure),
    },
    {
      key: 'attendance-rate',
      label: 'Attendance Rate',
      value: formatInsightRate(businessInsights?.attendanceRate),
    },
    {
      key: 'task-success-rate',
      label: 'Task Success Rate',
      value: formatInsightRate(businessInsights?.taskSuccessRate),
    },
    {
      key: 'repeat-client-ltv',
      label: 'Repeat Client LTV',
      value: formatInsightValue(businessInsights?.repeatClientLtv),
    },
  ];

  const attendanceBarPct = clampPercent(businessInsights?.attendanceRate);
  const attendanceBarLabel = formatInsightRate(businessInsights?.attendanceRate);
  const taskSuccessBarPct = clampPercent(businessInsights?.taskSuccessRate);
  const taskSuccessBarLabel = formatInsightRate(businessInsights?.taskSuccessRate);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Greeting & Role */}
      <section className="flex flex-col items-start gap-gutter-xs">
        <p className="font-body text-body-sm text-on-surface-variant">{state.dateLabel}</p>
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-display-sm text-on-surface text-balance">
            Good morning{me.name ? `, ${me.name}` : ''}
          </h1>
          <span
            role="status"
            className="inline-block bg-secondary-container text-on-secondary-container rounded-full px-2.5 py-1"
          >
            <span className="font-label text-label-md">{roleLabel}</span>
          </span>
        </div>
      </section>

      {/* Executive Summary (HODs & Management ONLY; hidden completely for Staff) */}
      {isSupervisorOrManagementRole && (
        <section
          aria-labelledby="executive-summary-heading"
          className="flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="executive-summary-heading"
                className="font-headline text-headline-md text-on-surface"
              >
                Executive Summary
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Financial performance, attendance, and operational execution overview
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadBusinessInsights()}
              disabled={isLoadingBusinessInsights}
              className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-1.5 px-2 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isLoadingBusinessInsights ? 'Loading...' : 'Refresh'}
            </button>
          </div>

          {businessInsightsError && (
            <div
              role="alert"
              className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3"
            >
              <p className="font-body text-body-sm">{businessInsightsError}</p>
              <button
                type="button"
                onClick={() => void loadBusinessInsights()}
                disabled={isLoadingBusinessInsights}
                className="shrink-0 font-label text-label-md underline hover:opacity-80 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {isLoadingBusinessInsights && !businessInsights && !businessInsightsError ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md animate-pulse">
              {executiveSummaryCards.map((card) => (
                <div
                  key={card.key}
                  className="bg-card/65 border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-2"
                >
                  <div className="h-3.5 w-24 rounded-sm bg-secondary-container" />
                  <div className="h-7 w-20 rounded-sm bg-secondary-container/75" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md items-stretch">
              {executiveSummaryCards.map((card) => (
                <article
                  key={card.key}
                  className="h-full bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col justify-between gap-1.5"
                >
                  <p className="font-label text-label-md text-on-surface-variant">{card.label}</p>
                  <p className="font-metric text-metric-sm md:text-metric-md text-on-card tabular-nums">
                    {card.value}
                  </p>
                </article>
              ))}
            </div>
          )}

          {/* Visual Progress Bars */}
          <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-card">Attendance Rate</span>
                <span className="font-metric text-label-lg text-emerald-700 tabular-nums">
                  {attendanceBarLabel}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Attendance Rate"
                aria-valuenow={attendanceBarPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-3 rounded-full bg-surface border border-outline-variant overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${attendanceBarPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-card">Task Success</span>
                <span className="font-metric text-label-lg text-blue-700 tabular-nums">
                  {taskSuccessBarLabel}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Task Success"
                aria-valuenow={taskSuccessBarPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-3 rounded-full bg-surface border border-outline-variant overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${taskSuccessBarPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Prominent Action Center Widget */}
      <section
        aria-label="Your Action Steps"
        className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border-t-4 border-primary flex flex-col gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-headline-md text-on-card">Your Action Steps</h2>
              {totalActionCount > 0 && (
                <span
                  role="status"
                  className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-accent text-on-accent font-label text-label-md tabular-nums"
                >
                  {totalActionCount}
                </span>
              )}
            </div>
            <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
              {isSupervisorOrManagementRole
                ? 'Top pending approvals and requests waiting for your review'
                : 'Your top open tasks assigned to you'}
            </p>
          </div>

          {isSupervisorOrManagementRole && inbox.length > 2 && (
            <button
              type="button"
              onClick={() => setActiveTab('approvals')}
              className="shrink-0 font-label text-label-md text-primary hover:underline py-1"
            >
              View all ({inbox.length})
            </button>
          )}
          {!isSupervisorOrManagementRole && staffOpenTasks.length > 2 && (
            <button
              type="button"
              onClick={() => {
                setWorkFilter('mine');
                setActiveTab('work');
              }}
              className="shrink-0 font-label text-label-md text-primary hover:underline py-1"
            >
              View all ({staffOpenTasks.length})
            </button>
          )}
        </div>

        {isSupervisorOrManagementRole ? (
          actionInboxItems.length === 0 ? (
            <div
              role="status"
              className="bg-success-container text-on-success-container rounded-md px-gutter-lg py-3.5 flex items-center gap-2.5"
            >
              <span className="font-title text-title-sm">🎉 You are all caught up!</span>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
              {actionInboxItems.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between items-center gap-gutter-md py-3 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-body text-body-md font-semibold text-on-card">
                      {item.title}
                    </p>
                    {(item.what || item.subtitle) && (
                      <p className="font-body text-body-sm text-on-surface-variant truncate">
                        {[item.who, item.what || item.subtitle].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openSheet({ type: 'review-approval', approvalId: item.id })}
                    className="inline-flex shrink-0 items-center justify-center min-h-10 bg-primary text-on-primary rounded-md px-3.5 py-2 transition-opacity duration-120 ease-out hover:opacity-90"
                  >
                    <span className="font-label text-label-lg">
                      {item.actionLabel || (item.kind === 'report' ? 'Verify' : 'Review')}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )
        ) : actionTasks.length === 0 ? (
          <div
            role="status"
            className="bg-success-container text-on-success-container rounded-md px-gutter-lg py-3.5 flex items-center gap-2.5"
          >
            <span className="font-title text-title-sm">🎉 You are all caught up!</span>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
            {actionTasks.map((task) => (
              <div
                key={task.id}
                className="flex justify-between items-center gap-gutter-md py-3 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-body text-body-md font-semibold text-on-card truncate">
                    {task.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="inline-block rounded-full bg-secondary-container text-on-secondary-container px-2 py-0.5 font-label text-label-sm">
                      {task.status}
                    </span>
                    {task.priority === 'High' && (
                      <span className="inline-block rounded-full bg-error-container text-on-error-container px-2 py-0.5 font-label text-label-sm">
                        High
                      </span>
                    )}
                    {task.dueLabel && (
                      <span
                        className={`font-label text-label-sm tabular-nums ${
                          task.isOverdue ? 'text-error' : 'text-on-surface-variant'
                        }`}
                      >
                        {task.dueLabel}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTaskOnBoard(task.id)}
                  className="inline-flex shrink-0 items-center justify-center min-h-10 bg-primary text-on-primary rounded-md px-3.5 py-2 transition-opacity duration-120 ease-out hover:opacity-90"
                >
                  <span className="font-label text-label-lg">Open Task</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-2 md:items-start">
        {/* Left Column on Desktop */}
        <div className="flex flex-col gap-gutter-lg">
          {/* Today Attendance Card */}
          <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex justify-between items-center gap-gutter-md">
              <div>
                <p className="font-label text-label-lg text-on-surface-variant">Today</p>
                <h2 className="font-title text-title-md text-on-card tabular-nums mt-0.5">
                  {signInTime ? `Signed in at ${signInTime}` : 'Not signed in yet'}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Sign in and out at the Front Desk
                </p>
              </div>
              {state.attendanceStatus && (
                <span
                  role="status"
                  className="inline-block shrink-0 bg-success-container text-on-success-container rounded-full px-2.5 py-1"
                >
                  <span className="font-label text-label-md">{state.attendanceStatus}</span>
                </span>
              )}
            </div>

            {isKioskMode && session && (
              <div className="flex gap-2 pt-2 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={async () => {
                    if (await kioskSignIn(session.id, session.pin)) {
                      void refreshHubState();
                    }
                  }}
                  disabled={isSyncing}
                  className="flex-1 min-h-11 bg-primary text-on-primary rounded-md px-3.5 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (await kioskSignOut(session.id, session.pin)) {
                      void refreshHubState();
                    }
                  }}
                  disabled={isSyncing}
                  className="flex-1 min-h-11 bg-secondary-container text-on-secondary-container rounded-md px-3.5 py-2.5 font-label text-label-lg hover:opacity-85 transition-opacity disabled:opacity-50"
                >
                  Sign Out
                </button>
              </div>
            )}
          </article>

          {/* Featured Outdoor Work Card */}
          {outdoorVisit && outdoorVisit.title && (
            <article className="bg-primary text-on-primary rounded-lg p-section flex flex-col gap-gutter-sm">
              <header className="flex flex-col gap-1">
                <p className="font-label text-label-lg text-accent">
                  {outdoorVisit.stage === 'approved' && 'Approved and ready'}
                  {outdoorVisit.stage === 'on-site' &&
                    `In the field · Departed ${outdoorVisit.departedAt}`}
                  {outdoorVisit.stage === 'returned' &&
                    `Returned to branch · ${outdoorVisit.returnedAt}`}
                </p>
                <h2 className="font-headline text-headline-md text-on-primary text-balance">
                  {outdoorVisit.title}
                </h2>
              </header>

              <p className="font-body text-body-sm text-on-primary opacity-85 text-pretty">
                {outdoorVisit.stage === 'approved' && 'Approved by your HOD. Tap when you leave.'}
                {outdoorVisit.stage === 'on-site' &&
                  'Your team status shows Field / Clinic. Tap below when you return to the branch.'}
                {outdoorVisit.stage === 'returned' &&
                  'Visit completed. You can now file your field visit report.'}
              </p>

              <footer className="mt-1 flex flex-col gap-2">
                {outdoorVisit.stage === 'approved' && (
                  <button
                    type="button"
                    onClick={departForOutdoorVisit}
                    className="block w-full min-h-11 bg-accent text-on-accent rounded-md px-3.5 py-2.5 text-center transition-opacity duration-120 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className="font-label text-label-lg">Leaving now</span>
                  </button>
                )}

                {outdoorVisit.stage === 'on-site' && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={returnFromOutdoorVisit}
                      className="flex-1 min-h-11 bg-accent text-on-accent rounded-md px-3.5 py-2.5 text-center transition-opacity duration-120 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="font-label text-label-lg">Back in office</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSheet({ type: 'file-report', location: outdoorVisit.title })}
                      className="min-h-11 bg-white/12 text-on-primary rounded-md px-3.5 py-2.5 text-center transition-opacity duration-120 ease-out hover:bg-white/20"
                    >
                      <span className="font-label text-label-lg">File report</span>
                    </button>
                  </div>
                )}

                {outdoorVisit.stage === 'returned' && (
                  <button
                    type="button"
                    onClick={() => openSheet({ type: 'file-report', location: outdoorVisit.title })}
                    className="block w-full min-h-11 bg-accent text-on-accent rounded-md px-3.5 py-2.5 text-center transition-opacity duration-120 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span className="font-label text-label-lg">File field report</span>
                  </button>
                )}
              </footer>
            </article>
          )}

          {/* My Activities (Outdoor Activities & Exceptions) */}
          <MyActivitiesCard items={scopedMyItems} />

          {/* Quick Actions Grid (Desktop) */}
          <section className="hidden md:grid grid-cols-2 gap-gutter-md items-stretch">
            <button
              type="button"
              onClick={() => openSheet({ type: 'request-approval' })}
              className="h-full text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                Request approval
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Late, absence or leave
              </span>
            </button>
            <button
              type="button"
              onClick={() => openSheet({ type: 'request-outdoor' })}
              className="h-full text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                Outdoor work
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Pharmacy visit or meeting
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('work')}
              className="h-full text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                Work Board
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Your tasks and projects
              </span>
            </button>
            <button
              type="button"
              onClick={() => openSheet({ type: 'new-lead' })}
              className="h-full text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                New lead
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Log a client contact ({leads.length})
              </span>
            </button>
          </section>
        </div>

        {/* Right Column on Desktop */}
        <div className="flex flex-col gap-gutter-lg">
          {/* Supervisor Team Attendance Overview */}
          {isSupervisorOrManagementRole && (
            <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-on-card">Your team today</h2>
                {(state.teamRoster.length > 0 ||
                  teamToday.present + teamToday.late + teamToday.out > 0) && (
                  <button
                    type="button"
                    onClick={() => openSheet({ type: 'team-roster', initialFilter: 'all' })}
                    className="font-label text-label-md text-secondary hover:text-primary transition-colors"
                  >
                    View roster
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-gutter-sm text-center items-stretch">
                <button
                  type="button"
                  onClick={() => openSheet({ type: 'team-roster', initialFilter: 'present' })}
                  className="bg-success-container text-on-success-container rounded-md p-gutter-md flex flex-col justify-center transition-opacity duration-120 hover:opacity-85"
                >
                  <p className="font-metric text-metric-sm tabular-nums">{teamToday.present}</p>
                  <p className="font-label text-label-md">Present</p>
                </button>
                <button
                  type="button"
                  onClick={() => openSheet({ type: 'team-roster', initialFilter: 'late' })}
                  className="bg-warning-container text-on-warning-container rounded-md p-gutter-md flex flex-col justify-center transition-opacity duration-120 hover:opacity-85"
                >
                  <p className="font-metric text-metric-sm tabular-nums">{teamToday.late}</p>
                  <p className="font-label text-label-md">Late</p>
                </button>
                <button
                  type="button"
                  onClick={() => openSheet({ type: 'team-roster', initialFilter: 'out' })}
                  className="bg-secondary-container text-on-secondary-container rounded-md p-gutter-md flex flex-col justify-center transition-opacity duration-120 hover:opacity-85"
                >
                  <p className="font-metric text-metric-sm tabular-nums">{teamToday.out}</p>
                  <p className="font-label text-label-md">Field / Clinic</p>
                </button>
              </div>
            </section>
          )}

          {/* Policies & Field Reports Card */}
          {(policies.length > 0 || hasReturnedOutdoorReport) && (
            <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col">
              <h2 className="font-headline text-headline-sm text-on-card mb-1">
                Policies &amp; updates
              </h2>

              {policies.map((policy) => (
                <div
                  key={policy.id}
                  className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant"
                >
                  <div className="min-w-0">
                    <p className="font-body text-body-md font-semibold text-on-card">
                      {policy.title}
                    </p>
                    {(policy.acknowledged || policy.version || policy.summary) && (
                      <p className="font-body text-body-sm text-on-surface-variant truncate">
                        {policy.acknowledged
                          ? `Acknowledged${policy.acknowledgedAt ? ` (${policy.acknowledgedAt})` : ''}`
                          : policy.version || policy.summary}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openSheet({ type: 'policy', policyId: policy.id })}
                    className={`inline-flex shrink-0 items-center justify-center min-h-10 rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out hover:opacity-85 ${
                      policy.acknowledged
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    <span className="font-label text-label-lg">
                      {policy.acknowledged ? 'Viewed' : 'Read'}
                    </span>
                  </button>
                </div>
              ))}

              {hasReturnedOutdoorReport && outdoorVisit && (
                <div className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant">
                  <div className="min-w-0">
                    <p className="font-body text-body-md font-semibold text-on-card">
                      File your field report
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant truncate">
                      {outdoorVisit.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSheet({ type: 'file-report', location: outdoorVisit.title })}
                    className="inline-flex shrink-0 items-center justify-center min-h-10 bg-secondary-container text-on-secondary-container rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out hover:opacity-85"
                  >
                    <span className="font-label text-label-lg">Report</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Mobile Quick Actions Grid */}
          <section className="grid md:hidden grid-cols-2 gap-gutter-md items-stretch">
            <button
              type="button"
              onClick={() => openSheet({ type: 'request-approval' })}
              className="h-full min-h-[76px] text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                Request approval
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Late, absence or leave
              </span>
            </button>
            <button
              type="button"
              onClick={() => openSheet({ type: 'request-outdoor' })}
              className="h-full min-h-[76px] text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                Outdoor work
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Pharmacy visit or meeting
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('work')}
              className="h-full min-h-[76px] text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                Work Board
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Your tasks and projects
              </span>
            </button>
            <button
              type="button"
              onClick={() => openSheet({ type: 'new-lead' })}
              className="h-full min-h-[76px] text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-center transition-opacity duration-120 ease-out hover:opacity-85"
            >
              <span className="font-body text-body-md font-semibold text-on-card">
                New lead
              </span>
              <span className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Log a client contact
              </span>
            </button>
          </section>

          {/* Saved Client Leads summary strip */}
          <div className="flex items-center justify-between px-1">
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {leads.length === 0
                ? 'No client leads logged'
                : `${leads.length} ${leads.length === 1 ? 'client lead' : 'client leads'} logged`}
            </span>
            {leads.length > 0 && (
              <button
                type="button"
                onClick={() => openSheet({ type: 'leads-list' })}
                className="font-label text-label-md text-primary hover:underline"
              >
                View leads
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

