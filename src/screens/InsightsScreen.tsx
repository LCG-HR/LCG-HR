import React from 'react';
import { useHubStore } from '../store/useHubStore';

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

export const InsightsScreen: React.FC = () => {
  const { state, setDigestPersona, openSheet, resetDemoData } = useHubStore();

  const completedTasksCount = state.tasks.filter((t) => t.status === 'Done').length;
  const activeOverdueCount = state.tasks.filter((t) => t.isOverdue && t.status !== 'Done').length;
  const totalOverdueMetric = 3 + activeOverdueCount;
  const tasksOnTimePercent = Math.min(96, 78 + completedTasksCount * 4);
  const policyReadPercent = state.handbookAcknowledged ? 92 : 85;
  const pendingApprovalsCount = state.approvals.filter((a) => a.status === 'pending').length;

  const kpis: KpiItem[] = [
    {
      key: 'punctuality',
      label: 'Punctuality',
      value: '93%',
      statusText: 'On target',
      tone: 'success',
    },
    {
      key: 'attendance',
      label: 'Attendance',
      value: '96%',
      statusText: 'On target',
      tone: 'success',
    },
    {
      key: 'tasks-on-time',
      label: 'Tasks on time',
      value: `${tasksOnTimePercent}%`,
      statusText: tasksOnTimePercent >= 85 ? 'On target' : 'Close',
      tone: tasksOnTimePercent >= 85 ? 'success' : 'warning',
    },
    {
      key: 'overdue-tasks',
      label: 'Overdue tasks',
      value: String(totalOverdueMetric),
      statusText: totalOverdueMetric <= 2 ? 'Close' : 'Off target',
      tone: totalOverdueMetric <= 2 ? 'warning' : 'error',
    },
    {
      key: 'approval-time',
      label: 'Approval time',
      value: '19 h',
      statusText: 'On target',
      tone: 'success',
    },
    {
      key: 'policy-read',
      label: 'Policy read',
      value: `${policyReadPercent}%`,
      statusText: policyReadPercent >= 90 ? 'On target' : 'Close',
      tone: policyReadPercent >= 90 ? 'success' : 'warning',
    },
  ];

  const isBrochureOpen =
    state.tasks.find((t) => t.id === 'task-2')?.status !== 'Done';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title */}
      <section className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface">Insights</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Field Marketing · November
          </p>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-1.5 px-2"
        >
          Reset data
        </button>
      </section>

      {/* 2x3 KPI Metric Grid */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-gutter-md items-stretch">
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
      </section>

      {/* Monday Digest Card */}
      <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
        <div className="flex justify-between items-center gap-3">
          <h2 className="font-headline text-headline-sm text-on-card">Monday digest</h2>
          <div
            role="group"
            aria-label="Digest perspective"
            className="inline-flex items-center bg-secondary-container rounded-full p-0.5"
          >
            <button
              type="button"
              aria-pressed={state.digestPersona === 'Staff'}
              onClick={() => setDigestPersona('Staff')}
              className={`rounded-full px-2.5 py-0.5 font-label text-label-md transition-colors ${
                state.digestPersona === 'Staff'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-secondary-container hover:text-primary'
              }`}
            >
              Staff
            </button>
            <button
              type="button"
              aria-pressed={state.digestPersona === 'HOD'}
              onClick={() => setDigestPersona('HOD')}
              className={`rounded-full px-2.5 py-0.5 font-label text-label-md transition-colors ${
                state.digestPersona === 'HOD'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-secondary-container hover:text-primary'
              }`}
            >
              HOD
            </button>
          </div>
        </div>

        <p className="font-body text-body-sm text-on-surface-variant">
          Field Marketing, week of 24 November
        </p>

        {state.digestPersona === 'Staff' ? (
          <p className="font-body text-body-md text-on-card text-pretty">
            A steady week with two tasks due.{' '}
            {isBrochureOpen
              ? 'One task is overdue and one is waiting for review.'
              : 'Overdue brochure cleared; one task is waiting for review.'}
            <br />
            Focus:{' '}
            {isBrochureOpen
              ? 'clear the overdue brochure, confirm the pending review, and file open site reports.'
              : 'confirm the pending review, log client leads, and file open site reports.'}
          </p>
        ) : (
          <p className="font-body text-body-md text-on-card text-pretty">
            Team attendance is strong at 96% with {pendingApprovalsCount}{' '}
            {pendingApprovalsCount === 1 ? 'item' : 'items'} waiting in your approval queue and{' '}
            {state.leads.length} active leads logged.
            <br />
            Priority: review Peace Olawuyi&apos;s Wuse II visit, verify site inspection reports, and
            unblock Q4 brochure delivery.
          </p>
        )}
      </article>
    </div>
  );
};
