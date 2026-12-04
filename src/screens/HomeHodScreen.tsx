import React from 'react';
import { useHubStore } from '../store/useHubStore';

export const HomeHodScreen: React.FC = () => {
  const { state, openSheet, openTaskOnBoard } = useHubStore();

  const pendingApprovals = state.approvals.filter((a) => a.status === 'pending');
  const resolvedApprovals = state.approvals.filter((a) => a.status !== 'pending');

  const presentCount = state.teamRoster.filter((m) => m.status === 'present').length;
  const lateCount = state.teamRoster.filter((m) => m.status === 'late').length;
  const outCount = state.teamRoster.filter((m) => m.status === 'out-on-site').length;

  const brochureTask = state.tasks.find((t) => t.id === 'task-2');
  const surveyTask = state.tasks.find((t) => t.id === 'task-5');

  const watchItems = [
    brochureTask && brochureTask.status !== 'Done'
      ? {
          id: brochureTask.id,
          label: brochureTask.isOverdue
            ? `Overdue by ${brochureTask.overdueDays ?? 6} days`
            : brochureTask.dueLabel,
          subtitle: brochureTask.title,
          destructive: brochureTask.isOverdue,
        }
      : null,
    surveyTask && surveyTask.status !== 'Done'
      ? {
          id: surveyTask.id,
          label:
            (surveyTask.noUpdateDays ?? 0) > 0
              ? `No update for ${surveyTask.noUpdateDays} days`
              : surveyTask.dueLabel,
          subtitle: surveyTask.title,
          destructive: false,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Greeting & Role */}
      <section className="flex flex-col items-start gap-gutter-xs">
        <p className="font-body text-body-sm text-on-surface-variant">Tuesday 24 November</p>
        <h1 className="font-display text-display-sm text-on-surface text-balance">
          Good morning, Julius
        </h1>
        <span
          role="status"
          className="inline-block bg-secondary-container text-on-secondary-container rounded-full px-2.5 py-1 mt-1"
        >
          <span className="font-label text-label-md">HOD · Field Marketing</span>
        </span>
      </section>

      <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-2 md:items-start">
        {/* Waiting for You Card */}
        <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col">
          <div className="flex justify-between items-center mb-1">
            <h2 className="font-headline text-headline-sm text-on-card">Waiting for you</h2>
            <span
              role="status"
              className="inline-block bg-accent text-on-accent rounded-full px-2.5 py-0.5 tabular-nums"
            >
              <span className="font-label text-label-md">{pendingApprovals.length}</span>
            </span>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="py-5 border-t border-outline-variant text-center">
              <p className="font-body text-body-md font-semibold text-on-card">All caught up</p>
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                No pending approvals or reports waiting for your review.
              </p>
            </div>
          ) : (
            pendingApprovals.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant"
              >
                <div className="min-w-0">
                  <p className="font-body text-body-md font-semibold text-on-card">
                    {item.title}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {item.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSheet({ type: 'review-approval', approvalId: item.id })}
                  className={`inline-flex shrink-0 items-center justify-center min-h-10 rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out ${
                    item.variant === 'primary'
                      ? 'bg-primary text-on-primary hover:opacity-90'
                      : 'bg-secondary-container text-on-secondary-container hover:opacity-85'
                  }`}
                >
                  <span className="font-label text-label-lg">{item.actionLabel}</span>
                </button>
              </div>
            ))
          )}

          {resolvedApprovals.length > 0 && (
            <div className="mt-2 pt-2.5 border-t border-outline-variant flex items-center justify-between">
              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {resolvedApprovals.length} handled today
              </span>
              <span className="font-label text-label-md text-success">
                Latest: {resolvedApprovals[0].title} ({resolvedApprovals[0].status})
              </span>
            </div>
          )}
        </section>

        {/* Right Column: Your Team Today + Watch List */}
        <div className="flex flex-col gap-gutter-lg">
          {/* Your Team Today Card */}
          <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-card">Your team today</h2>
              <button
                type="button"
                onClick={() => openSheet({ type: 'team-roster', initialFilter: 'all' })}
                className="font-label text-label-md text-secondary hover:text-primary transition-colors"
              >
                View roster
              </button>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm text-center items-stretch">
              <button
                type="button"
                onClick={() => openSheet({ type: 'team-roster', initialFilter: 'present' })}
                className="bg-success-container text-on-success-container rounded-md p-gutter-md flex flex-col justify-center transition-opacity duration-120 hover:opacity-85"
              >
                <p className="font-metric text-metric-sm tabular-nums">{presentCount}</p>
                <p className="font-label text-label-md">Present</p>
              </button>
              <button
                type="button"
                onClick={() => openSheet({ type: 'team-roster', initialFilter: 'late' })}
                className="bg-warning-container text-on-warning-container rounded-md p-gutter-md flex flex-col justify-center transition-opacity duration-120 hover:opacity-85"
              >
                <p className="font-metric text-metric-sm tabular-nums">{lateCount}</p>
                <p className="font-label text-label-md">Late</p>
              </button>
              <button
                type="button"
                onClick={() => openSheet({ type: 'team-roster', initialFilter: 'out-on-site' })}
                className="bg-secondary-container text-on-secondary-container rounded-md p-gutter-md flex flex-col justify-center transition-opacity duration-120 hover:opacity-85"
              >
                <p className="font-metric text-metric-sm tabular-nums">{outCount}</p>
                <p className="font-label text-label-md">Out on site</p>
              </button>
            </div>
          </section>

          {/* Watch List Card */}
          <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col">
            <h2 className="font-headline text-headline-sm text-on-card mb-1">Watch list</h2>

            {watchItems.length === 0 ? (
              <div className="py-4 border-t border-outline-variant">
                <p className="font-body text-body-md font-semibold text-on-card">
                  No active blockers
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  All watch list tasks have been updated or completed.
                </p>
              </div>
            ) : (
              watchItems.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant"
                >
                  <div>
                    <p className="font-body text-body-md font-semibold text-on-card">
                      {item.label}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {item.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openTaskOnBoard(item.id)}
                    className={`inline-flex shrink-0 items-center justify-center min-h-10 rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out ${
                      item.destructive
                        ? 'bg-error-container text-on-error-container hover:opacity-90'
                        : 'bg-secondary-container text-on-secondary-container hover:opacity-85'
                    }`}
                  >
                    <span className="font-label text-label-lg">Open</span>
                  </button>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
