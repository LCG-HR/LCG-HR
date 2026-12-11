import React, { useMemo } from 'react';
import { MyActivitiesCard } from '../components/MyActivitiesCard';
import { useHubStore } from '../store/useHubStore';
import { matchesBranchLocation, normalizeBranchLocationLabel } from '../types/hub';

export const HomeHodScreen: React.FC = () => {
  const {
    session,
    isKioskMode,
    isSyncing,
    state,
    selectedLocation,
    openSheet,
    openTaskOnBoard,
    kioskSignIn,
    kioskSignOut,
    refreshHubState,
  } = useHubStore();

  const { me, signInTime, inbox, teamToday } = state;
  const roleLabel = [me.role, me.dept].filter(Boolean).join(' · ') || 'Staff';

  const hasAnyTaskLoc = useMemo(
    () =>
      state.tasks.some((t) =>
        Boolean(normalizeBranchLocationLabel(t.location || t.project || t.dept))
      ),
    [state.tasks]
  );

  const watchItems = state.tasks
    .filter(
      (t) =>
        matchesBranchLocation(t.location || t.project || t.dept, selectedLocation, hasAnyTaskLoc) &&
        t.status !== 'Done' &&
        t.status !== 'Cancelled' &&
        (t.isOverdue ||
          t.status === 'Blocked' ||
          (t.noUpdateDays ?? 0) > 0 ||
          t.priority === 'High')
    )
    .map((t) => {
      const label =
        t.isOverdue && (t.overdueDays ?? 0) > 0
          ? `Overdue by ${t.overdueDays} ${t.overdueDays === 1 ? 'day' : 'days'}`
          : t.isOverdue
            ? 'Overdue'
            : t.status === 'Blocked'
              ? 'Blocked'
              : (t.noUpdateDays ?? 0) > 0
                ? `No update for ${t.noUpdateDays} ${t.noUpdateDays === 1 ? 'day' : 'days'}`
                : t.dueLabel || t.priority;

      return {
        id: t.id,
        label,
        subtitle: t.title,
        destructive: t.isOverdue || t.status === 'Blocked',
      };
    });

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Greeting & Role */}
      <section className="flex flex-col items-start gap-gutter-xs">
        <p className="font-body text-body-sm text-on-surface-variant">{state.dateLabel}</p>
        <h1 className="font-display text-display-sm text-on-surface text-balance">
          Good morning{me.name ? `, ${me.name}` : ''}
        </h1>
        <span
          role="status"
          className="inline-block bg-secondary-container text-on-secondary-container rounded-full px-2.5 py-1 mt-1"
        >
          <span className="font-label text-label-md">{roleLabel}</span>
        </span>
      </section>

      {isKioskMode && session && (
        <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
          <div>
            <p className="font-label text-label-lg text-on-surface-variant">Today</p>
            <h2 className="font-title text-title-md text-on-card tabular-nums mt-0.5">
              {signInTime ? `Signed in at ${signInTime}` : 'Not signed in yet'}
            </h2>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                if (await kioskSignIn(session.id, session.pin)) {
                  void refreshHubState();
                }
              }}
              disabled={isSyncing}
              className="flex-1 sm:flex-initial min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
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
              className="flex-1 sm:flex-initial min-h-11 bg-secondary-container text-on-secondary-container rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-85 transition-opacity disabled:opacity-50"
            >
              Sign Out
            </button>
          </div>
        </article>
      )}

      <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-2 md:items-start">
        {/* Waiting for You Card */}
        <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col">
          <div className="flex justify-between items-center mb-1">
            <h2 className="font-headline text-headline-sm text-on-card">Waiting for you</h2>
            <span
              role="status"
              className="inline-block bg-accent text-on-accent rounded-full px-2.5 py-0.5 tabular-nums"
            >
              <span className="font-label text-label-md">{inbox.length}</span>
            </span>
          </div>

          {inbox.length === 0 ? (
            <div className="py-5 border-t border-outline-variant text-center">
              <p className="font-body text-body-md font-semibold text-on-card">All caught up</p>
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                No items waiting for you right now.
              </p>
            </div>
          ) : (
            inbox.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant"
              >
                <div className="min-w-0">
                  <p className="font-body text-body-md font-semibold text-on-card">
                    {item.title}
                  </p>
                  {item.subtitle && (
                    <p className="font-body text-body-sm text-on-surface-variant truncate">
                      {item.subtitle}
                    </p>
                  )}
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
        </section>

        {/* Right Column: Your Team Today + Watch List */}
        <div className="flex flex-col gap-gutter-lg">
          {/* Your Team Today Card */}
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

      <MyActivitiesCard items={state.myItems} showEmpty={false} />
    </div>
  );
};
