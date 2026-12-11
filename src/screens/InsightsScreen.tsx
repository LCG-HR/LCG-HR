import React, { useMemo } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  getUserRoleTier,
  matchesBranchLocation,
  normalizeBranchLocationLabel,
} from '../types/hub';

type MetricTone = 'success' | 'warning' | 'error';

interface KpiItem {
  key: string;
  label: string;
  value: string;
  statusText: string;
  tone: MetricTone;
}

function getToneClasses(tone: MetricTone): string {
  switch (tone) {
    case 'success':
      return 'bg-success-container text-on-success-container';
    case 'warning':
      return 'bg-warning-container text-on-warning-container';
    case 'error':
      return 'bg-error-container text-on-error-container';
  }
}

function parseMetricNumber(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = Number(String(val).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(cleaned) && String(val).trim() !== '' ? cleaned : null;
}

function formatPercentValue(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '--';
  const str = String(val).trim();
  if (str.endsWith('%')) return str;
  const num = parseMetricNumber(val);
  return num !== null ? `${num}%` : str;
}

function formatBusinessMetric(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === '') return '--';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val.toLocaleString() : '--';
  }
  const str = String(val).trim();
  return str || '--';
}

export const InsightsScreen: React.FC = () => {
  const {
    state,
    selectedLocation,
    staffList,
    setDigestPersona,
    openSheet,
    refreshHubState,
    isSyncing,
    businessInsights,
    isLoadingBusinessInsights,
    businessInsightsError,
    loadBusinessInsights,
  } = useHubStore();

  const roleTier = getUserRoleTier(state.me);
  const userDept = (state.me.sdept || state.me.dept).trim();
  const isManagement = roleTier === 'management';
  const isSupervisor = roleTier === 'supervisor';

  const { metrics } = state;

  const hasAnyTaskLoc = useMemo(
    () =>
      state.tasks.some((t) =>
        Boolean(normalizeBranchLocationLabel(t.location || t.project || t.dept))
      ),
    [state.tasks]
  );

  const branchTasks = useMemo(
    () =>
      state.tasks.filter((t) =>
        matchesBranchLocation(t.location || t.project || t.dept, selectedLocation, hasAnyTaskLoc)
      ),
    [state.tasks, selectedLocation, hasAnyTaskLoc]
  );

  const isMyTask = (task: (typeof state.tasks)[number]): boolean => {
    if (task.aid && state.me.id && task.aid.trim() === state.me.id.trim()) return true;
    if (
      task.assignee &&
      state.me.name &&
      task.assignee.trim().toLowerCase() === state.me.name.trim().toLowerCase()
    ) {
      return true;
    }
    return task.mine === true;
  };

  const myTasks = useMemo(
    () => branchTasks.filter((t) => t.status !== 'Cancelled' && isMyTask(t)),
    [branchTasks, state.me.id, state.me.name]
  );
  const myOpenTasksCount = myTasks.filter((t) => t.status !== 'Done').length;
  const myDoneTasksCount = myTasks.filter((t) => t.status === 'Done').length;
  const myOverdueTasksCount = myTasks.filter((t) => t.status !== 'Done' && t.isOverdue).length;

  const staffDeptById = useMemo(() => {
    const map = new Map<string, string>();
    staffList.forEach((s) => {
      if (s.dept) {
        if (s.id) map.set(`id:${s.id.trim()}`, s.dept.trim());
        if (s.name) map.set(`name:${s.name.trim().toLowerCase()}`, s.dept.trim());
      }
    });
    return map;
  }, [staffList]);

  const departmentBreakdown = useMemo(() => {
    if (!isManagement) return [];
    const counts = new Map<string, { open: number; overdue: number; done: number }>();
    branchTasks.forEach((t) => {
      if (t.status === 'Cancelled') return;
      const d =
        (t.dept && t.dept.trim()) ||
        (t.aid ? staffDeptById.get(`id:${t.aid.trim()}`) : '') ||
        (t.assignee ? staffDeptById.get(`name:${t.assignee.trim().toLowerCase()}`) : '') ||
        'Unassigned';
      const entry = counts.get(d) ?? { open: 0, overdue: 0, done: 0 };
      if (t.status === 'Done') {
        entry.done += 1;
      } else {
        entry.open += 1;
        if (t.isOverdue) entry.overdue += 1;
      }
      counts.set(d, entry);
    });
    return Array.from(counts.entries())
      .map(([deptName, stats]) => ({ deptName, ...stats }))
      .sort((a, b) => a.deptName.localeCompare(b.deptName));
  }, [isManagement, branchTasks, staffDeptById]);

  const punctualityNum = parseMetricNumber(metrics.punctuality);
  const attendanceNum = parseMetricNumber(metrics.attendance);
  const tasksOnTimeNum = parseMetricNumber(metrics.tasksOnTime);
  const overdueCount = Number(metrics.overdueTasks ?? 0) || 0;

  const kpis: KpiItem[] = [
    {
      key: 'punctuality',
      label: 'Punctuality',
      value: formatPercentValue(metrics.punctuality),
      statusText:
        punctualityNum === null
          ? 'No data'
          : punctualityNum >= 90
            ? 'On target'
            : punctualityNum >= 75
              ? 'Close'
              : 'Off target',
      tone:
        punctualityNum === null || punctualityNum >= 90
          ? 'success'
          : punctualityNum >= 75
            ? 'warning'
            : 'error',
    },
    {
      key: 'attendance',
      label: 'Attendance',
      value: formatPercentValue(metrics.attendance),
      statusText:
        attendanceNum === null
          ? 'No data'
          : attendanceNum >= 95
            ? 'On target'
            : attendanceNum >= 85
              ? 'Close'
              : 'Off target',
      tone:
        attendanceNum === null || attendanceNum >= 95
          ? 'success'
          : attendanceNum >= 85
            ? 'warning'
            : 'error',
    },
    {
      key: 'tasks-on-time',
      label: 'Tasks on time',
      value: formatPercentValue(metrics.tasksOnTime),
      statusText:
        tasksOnTimeNum === null
          ? 'No data'
          : tasksOnTimeNum >= 85
            ? 'On target'
            : tasksOnTimeNum >= 70
              ? 'Close'
              : 'Off target',
      tone:
        tasksOnTimeNum === null || tasksOnTimeNum >= 85
          ? 'success'
          : tasksOnTimeNum >= 70
            ? 'warning'
            : 'error',
    },
    {
      key: 'overdue-tasks',
      label: 'Overdue tasks',
      value: String(overdueCount),
      statusText: overdueCount === 0 ? 'On target' : overdueCount <= 2 ? 'Close' : 'Off target',
      tone: overdueCount === 0 ? 'success' : overdueCount <= 2 ? 'warning' : 'error',
    },
  ];

  const businessCards = [
    {
      key: 'total-clients',
      label: 'Total Clients',
      value: formatBusinessMetric(businessInsights?.totalClients),
    },
    {
      key: 'total-pipeline',
      label: 'Total Pipeline',
      value: formatBusinessMetric(businessInsights?.totalPipeline),
    },
    {
      key: 'revenue-collected',
      label: 'Revenue Collected',
      value: formatBusinessMetric(businessInsights?.totalCollected),
    },
    {
      key: 'outstanding-balance',
      label: 'Outstanding Balance',
      value: formatBusinessMetric(businessInsights?.outstanding),
    },
    {
      key: 'company-expenditure',
      label: 'Company Expenditure',
      value: formatBusinessMetric(businessInsights?.totalExpenditure),
    },
  ];

  const pendingApprovalsCount = state.inbox.length;
  const openTasksCount = branchTasks.filter((t) => {
    if (t.status === 'Done' || t.status === 'Cancelled') return false;
    if (isSupervisor && userDept) {
      const d =
        (t.dept && t.dept.trim()) ||
        (t.aid ? staffDeptById.get(`id:${t.aid.trim()}`) : '') ||
        (t.assignee ? staffDeptById.get(`name:${t.assignee.trim().toLowerCase()}`) : '') ||
        '';
      if (d) return d.toLowerCase() === userDept.toLowerCase();
      return isMyTask(t);
    }
    return true;
  }).length;
  const unreadPoliciesCount = state.policies.filter((p) => !p.acknowledged).length;

  const activePerspective = isManagement
    ? state.digestPersona
    : isSupervisor
      ? 'HOD'
      : 'Staff';

  const periodSubtitle = isManagement
    ? 'All departments · Executive overview'
    : isSupervisor
      ? `${userDept ? `${userDept} · ` : ''}Personal & department metrics`
      : 'Your personal attendance & task metrics';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title */}
      <section className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface">Insights</h1>
          <p className="font-body text-body-sm text-on-surface-variant">{periodSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void refreshHubState(true);
            void loadBusinessInsights();
          }}
          disabled={isSyncing || isLoadingBusinessInsights}
          className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-1.5 px-2 disabled:opacity-50"
        >
          {isSyncing || isLoadingBusinessInsights ? 'Syncing...' : 'Refresh'}
        </button>
      </section>

      {/* Personal Attendance & Task Metrics (Staff & Supervisor) */}
      {!isManagement && (
        <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-on-card">
              Your attendance &amp; tasks
            </h2>
            {state.attendanceStatus && (
              <span className="inline-block bg-success-container text-on-success-container rounded-full px-2.5 py-0.5 font-label text-label-md">
                {state.attendanceStatus}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm text-center">
            <div className="bg-surface rounded-md p-gutter-md flex flex-col justify-center">
              <p className="font-metric text-metric-sm text-on-card tabular-nums">
                {state.signInTime || '--:--'}
              </p>
              <p className="font-label text-label-md text-on-surface-variant">Signed in</p>
            </div>
            <div className="bg-secondary-container text-on-secondary-container rounded-md p-gutter-md flex flex-col justify-center">
              <p className="font-metric text-metric-sm tabular-nums">{myOpenTasksCount}</p>
              <p className="font-label text-label-md">My open tasks</p>
            </div>
            <div
              className={`rounded-md p-gutter-md flex flex-col justify-center ${
                myOverdueTasksCount > 0
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              <p className="font-metric text-metric-sm tabular-nums">
                {myOverdueTasksCount > 0 ? myOverdueTasksCount : myDoneTasksCount}
              </p>
              <p className="font-label text-label-md">
                {myOverdueTasksCount > 0 ? 'Overdue' : 'Completed'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 2x2 KPI Metric Grid */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-sm text-on-surface">
          {isManagement
            ? 'All department metrics'
            : isSupervisor
              ? `${userDept || 'Department'} metrics`
              : 'Your performance'}
        </h2>
        <div className="grid grid-cols-2 gap-gutter-md items-stretch">
          {kpis.map((kpi) => (
            <button
              key={kpi.key}
              type="button"
              onClick={() => openSheet({ type: 'kpi-detail', kpiKey: kpi.key })}
              className="h-full text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-1.5 transition-opacity duration-120 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <p className="font-label text-label-md text-on-surface-variant">{kpi.label}</p>
              <p className="font-metric text-metric-md text-on-card tabular-nums">{kpi.value}</p>
              <span
                role="status"
                className={`self-start inline-block rounded-full px-2.5 py-0.5 ${getToneClasses(kpi.tone)}`}
              >
                <span className="font-label text-label-md">{kpi.statusText}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Supervisor & Management Team / Department Attendance Today */}
      {(isManagement || isSupervisor) && (
        <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-on-card">
            {isManagement
              ? 'Company attendance today'
              : `${userDept || 'Department'} attendance today`}
          </h2>
          <div className="grid grid-cols-3 gap-gutter-sm text-center items-stretch">
            <div className="bg-success-container text-on-success-container rounded-md p-gutter-md flex flex-col justify-center">
              <p className="font-metric text-metric-sm tabular-nums">{state.teamToday.present}</p>
              <p className="font-label text-label-md">Present</p>
            </div>
            <div className="bg-warning-container text-on-warning-container rounded-md p-gutter-md flex flex-col justify-center">
              <p className="font-metric text-metric-sm tabular-nums">{state.teamToday.late}</p>
              <p className="font-label text-label-md">Late</p>
            </div>
            <div className="bg-secondary-container text-on-secondary-container rounded-md p-gutter-md flex flex-col justify-center">
              <p className="font-metric text-metric-sm tabular-nums">{state.teamToday.out}</p>
              <p className="font-label text-label-md">Field / Clinic</p>
            </div>
          </div>
        </section>
      )}

      {/* Business Insights (Executive / Management ONLY) */}
      {isManagement && (
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">Business insights</h2>
            {isLoadingBusinessInsights && (
              <span className="font-label text-label-md text-on-surface-variant">Loading...</span>
            )}
          </div>

          {businessInsightsError && (
            <div className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3">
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md items-stretch animate-pulse">
              {businessCards.map((card, idx) => (
                <div
                  key={card.key}
                  className={`bg-card/55 border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-2 ${
                    idx === businessCards.length - 1 ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <div className="h-3.5 w-24 rounded-sm bg-secondary-container" />
                  <div className="h-7 w-20 rounded-sm bg-secondary-container/75" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md items-stretch">
              {businessCards.map((card, idx) => (
                <article
                  key={card.key}
                  className={`h-full bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-1.5 ${
                    idx === businessCards.length - 1 ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <p className="font-label text-label-md text-on-surface-variant">{card.label}</p>
                  <p className="font-metric text-metric-md text-on-card tabular-nums">{card.value}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Department Task Breakdown (Executive / Management ONLY) */}
      {isManagement && departmentBreakdown.length > 0 && (
        <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-on-card">
            Department task summary
          </h2>
          <div className="flex flex-col divide-y divide-outline-variant">
            {departmentBreakdown.map((dept) => (
              <div
                key={dept.deptName}
                className="py-2.5 first:pt-0 flex items-center justify-between gap-3"
              >
                <span className="font-body text-body-md font-semibold text-on-card">
                  {dept.deptName}
                </span>
                <div className="flex items-center gap-2 font-label text-label-md tabular-nums">
                  <span className="rounded-full bg-secondary-container text-on-secondary-container px-2.5 py-0.5">
                    {dept.open} open
                  </span>
                  {dept.overdue > 0 && (
                    <span className="rounded-full bg-error-container text-on-error-container px-2.5 py-0.5">
                      {dept.overdue} overdue
                    </span>
                  )}
                  <span className="rounded-full bg-success-container text-on-success-container px-2.5 py-0.5">
                    {dept.done} done
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Monday Digest Card */}
      <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
        <div className="flex justify-between items-center gap-3">
          <h2 className="font-headline text-headline-sm text-on-card">Monday digest</h2>
          {isManagement && (
            <div
              role="group"
              aria-label="Digest perspective"
              className="inline-flex items-center bg-secondary-container rounded-full p-0.5"
            >
              <button
                type="button"
                aria-pressed={activePerspective === 'Staff'}
                onClick={() => setDigestPersona('Staff')}
                className={`rounded-full px-2.5 py-0.5 font-label text-label-md transition-colors ${
                  activePerspective === 'Staff'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-secondary-container hover:text-primary'
                }`}
              >
                Staff
              </button>
              <button
                type="button"
                aria-pressed={activePerspective === 'HOD'}
                onClick={() => setDigestPersona('HOD')}
                className={`rounded-full px-2.5 py-0.5 font-label text-label-md transition-colors ${
                  activePerspective === 'HOD'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-secondary-container hover:text-primary'
                }`}
              >
                Supervisor
              </button>
            </div>
          )}
        </div>

        <p className="font-body text-body-sm text-on-surface-variant">
          {userDept && !isManagement ? `${userDept} · ` : ''}Weekly digest
        </p>

        {activePerspective === 'Staff' ? (
          myOpenTasksCount === 0 && unreadPoliciesCount === 0 && state.leads.length === 0 ? (
            <p className="font-body text-body-md text-on-card text-pretty">
              All caught up — no open tasks assigned or pending policies right now.
            </p>
          ) : (
            <p className="font-body text-body-md text-on-card text-pretty">
              You have {myOpenTasksCount} open {myOpenTasksCount === 1 ? 'task' : 'tasks'}
              {myOverdueTasksCount > 0 ? ` (${myOverdueTasksCount} overdue)` : ''}
              {unreadPoliciesCount > 0
                ? `, ${unreadPoliciesCount} unread ${unreadPoliciesCount === 1 ? 'policy' : 'policies'}`
                : ''}
              {state.leads.length > 0
                ? `, and ${state.leads.length} logged ${state.leads.length === 1 ? 'lead' : 'leads'}`
                : ''}
              .
            </p>
          )
        ) : state.teamToday.present === 0 &&
          state.teamToday.late === 0 &&
          state.teamToday.out === 0 &&
          pendingApprovalsCount === 0 &&
          openTasksCount === 0 ? (
          <p className="font-body text-body-md text-on-card text-pretty">
            All caught up — no team attendance updates, inbox items, or open tasks right now.
          </p>
        ) : (
          <p className="font-body text-body-md text-on-card text-pretty">
            Team attendance today: {state.teamToday.present} present, {state.teamToday.late} late,
            and {state.teamToday.out} in field / clinic, with {pendingApprovalsCount}{' '}
            {pendingApprovalsCount === 1 ? 'item' : 'items'} waiting in your inbox and{' '}
            {openTasksCount} open {openTasksCount === 1 ? 'task' : 'tasks'}.
            {state.inbox[0] ? (
              <>
                <br />
                Next inbox item: &ldquo;{state.inbox[0].title}&rdquo;.
              </>
            ) : overdueCount > 0 ? (
              <>
                <br />
                {overdueCount} overdue {overdueCount === 1 ? 'task' : 'tasks'} on the Work Board.
              </>
            ) : null}
          </p>
        )}
      </article>
    </div>
  );
};

