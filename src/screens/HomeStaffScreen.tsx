import React from 'react';
import { useHubStore } from '../store/useHubStore';

export const HomeStaffScreen: React.FC = () => {
  const {
    state,
    openSheet,
    setActiveTab,
    departForOutdoorVisit,
    returnFromOutdoorVisit,
    openTaskOnBoard,
  } = useHubStore();

  const weeklyTask = state.tasks.find((t) => t.id === 'task-1') ?? state.tasks[0];
  const { outdoorVisit, handbookAcknowledged, wuseReportFiled, leads } = state;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Greeting & Role */}
      <section className="flex flex-col items-start gap-gutter-xs">
        <p className="font-body text-body-sm text-on-surface-variant">Tuesday 24 November</p>
        <h1 className="font-display text-display-sm text-on-surface text-balance">
          Good morning, Ene
        </h1>
        <span
          role="status"
          className="inline-block bg-secondary-container text-on-secondary-container rounded-full px-2.5 py-1 mt-1"
        >
          <span className="font-label text-label-md">Staff · Field Marketing</span>
        </span>
      </section>

      <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-2 md:items-start">
        {/* Left Column on Desktop */}
        <div className="flex flex-col gap-gutter-lg">
          {/* Today Attendance Card */}
          <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex justify-between items-center gap-gutter-md">
            <div>
              <p className="font-label text-label-lg text-on-surface-variant">Today</p>
              <h2 className="font-title text-title-md text-on-card tabular-nums mt-0.5">
                Signed in at {state.signedInAt}
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Sign in and out at the Front Desk
              </p>
            </div>
            <span
              role="status"
              className="inline-block shrink-0 bg-success-container text-on-success-container rounded-full px-2.5 py-1"
            >
              <span className="font-label text-label-md">{state.attendanceStatus}</span>
            </span>
          </article>

          {/* Featured Outdoor Work Card */}
          <article className="bg-primary text-on-primary rounded-lg p-section flex flex-col gap-gutter-sm">
            <header className="flex flex-col gap-1">
              <p className="font-label text-label-lg text-accent">
                {outdoorVisit.stage === 'approved' && 'Approved and ready'}
                {outdoorVisit.stage === 'on-site' &&
                  `On site · Departed ${outdoorVisit.departedAt}`}
                {outdoorVisit.stage === 'returned' &&
                  `Returned to office · ${outdoorVisit.returnedAt}`}
              </p>
              <h2 className="font-headline text-headline-md text-on-primary text-balance">
                {outdoorVisit.title}
              </h2>
            </header>

            <p className="font-body text-body-sm text-on-primary opacity-85 text-pretty">
              {outdoorVisit.stage === 'approved' && 'Approved by your HOD. Tap when you leave.'}
              {outdoorVisit.stage === 'on-site' &&
                'Your team status shows Out on site. Tap below when you return to the office.'}
              {outdoorVisit.stage === 'returned' &&
                'Site visit completed. You can now file your field inspection report.'}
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
                  <span className="font-label text-label-lg">File site report</span>
                </button>
              )}
            </footer>
          </article>

          {/* Quick Actions Grid (shown here on desktop, below Needs You on mobile via order) */}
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
                Inspection or meeting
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
          {/* Needs You Today List Card */}
          <section className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col">
            <h2 className="font-headline text-headline-sm text-on-card mb-1">Needs you today</h2>

            <div className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant">
              <div>
                <p className="font-body text-body-md font-semibold text-on-card">
                  Acknowledge the Staff Policy Handbook
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {handbookAcknowledged
                    ? `Acknowledged (${state.handbookAcknowledgedAt})`
                    : 'Version 1.0'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSheet({ type: 'handbook' })}
                className={`inline-flex shrink-0 items-center justify-center min-h-10 rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out hover:opacity-85 ${
                  handbookAcknowledged
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <span className="font-label text-label-lg">
                  {handbookAcknowledged ? 'Viewed' : 'Read'}
                </span>
              </button>
            </div>

            <div className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant">
              <div>
                <p className="font-body text-body-md font-semibold text-on-card">
                  {wuseReportFiled ? 'Report filed' : 'File your report'}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {wuseReportFiled
                    ? 'Client meeting at Wuse II · Sent for verification'
                    : 'Client meeting at Wuse II'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openSheet({ type: 'file-report', location: 'Client meeting at Wuse II' })
                }
                className={`inline-flex shrink-0 items-center justify-center min-h-10 rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out hover:opacity-85 ${
                  wuseReportFiled
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <span className="font-label text-label-lg">
                  {wuseReportFiled ? 'Filed' : 'Report'}
                </span>
              </button>
            </div>

            {weeklyTask && (
              <div className="flex justify-between items-center gap-gutter-md py-2.5 border-t border-outline-variant">
                <div>
                  <p className="font-body text-body-md font-semibold text-on-card">
                    {weeklyTask.status === 'Done' ? 'Task completed' : 'Task due today'}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {weeklyTask.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTaskOnBoard(weeklyTask.id)}
                  className="inline-flex shrink-0 items-center justify-center min-h-10 bg-secondary-container text-on-secondary-container rounded-md px-3.5 py-2.5 transition-opacity duration-120 ease-out hover:opacity-85"
                >
                  <span className="font-label text-label-lg">Open</span>
                </button>
              </div>
            )}
          </section>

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
                Inspection or meeting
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
              {leads.length} client leads logged this week
            </span>
            <button
              type="button"
              onClick={() => openSheet({ type: 'leads-list' })}
              className="font-label text-label-md text-primary hover:underline"
            >
              View leads
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
