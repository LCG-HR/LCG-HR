import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useHubStore } from '../store/useHubStore';
import type { RosterStatus, TaskPriority, TaskStatus } from '../types/hub';

const SheetContainer: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, children }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-primary/45 backdrop-blur-[2px] p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md md:max-w-lg bg-card text-on-card rounded-t-lg md:rounded-lg shadow-xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-2.5 pb-1 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-outline" aria-hidden="true" />
        </div>
        <div className="px-page-margin md:px-6 py-3.5 border-b border-outline-variant flex items-start justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-on-card">{title}</h2>
            {subtitle && (
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-10 min-h-10 -mr-2 flex items-center justify-center rounded-md text-on-surface-variant hover:text-primary hover:bg-surface transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-page-margin md:px-6 py-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ActionSheets: React.FC = () => {
  const {
    state,
    activeSheet,
    closeSheet,
    acknowledgeHandbook,
    submitOutdoorReport,
    submitApprovalRequest,
    submitOutdoorRequest,
    addLead,
    decideApproval,
    updateTask,
    addTaskComment,
    createTask,
    openSheet,
  } = useHubStore();

  // Form states
  const [reportLocation, setReportLocation] = useState('Client meeting at Wuse II');
  const [reportSummary, setReportSummary] = useState('');
  const [reportOutcome, setReportOutcome] = useState('Follow-up proposal requested');

  const [approvalKind, setApprovalKind] = useState<'late' | 'leave'>('late');
  const [approvalDate, setApprovalDate] = useState('24 Nov');
  const [approvalReason, setApprovalReason] = useState('');

  const [outdoorDest, setOutdoorDest] = useState('');
  const [outdoorPurpose, setOutdoorPurpose] = useState('Site inspection');
  const [outdoorTime, setOutdoorTime] = useState('14:00 – 16:30');

  const [leadName, setLeadName] = useState('');
  const [leadOrg, setLeadOrg] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadInterest, setLeadInterest] = useState('');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('Ene Blessing');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('Normal');
  const [newTaskDue, setNewTaskDue] = useState('Due 29 Nov');
  const [newTaskMilestone, setNewTaskMilestone] = useState(true);
  const [newTaskDesc, setNewTaskDesc] = useState('');

  const [hodNote, setHodNote] = useState('');
  const [rosterFilter, setRosterFilter] = useState<RosterStatus | 'all'>('all');
  const [taskComment, setTaskComment] = useState('');

  useEffect(() => {
    if (activeSheet.type === 'file-report') {
      setReportLocation(activeSheet.location);
      setReportSummary('');
      setReportOutcome('Follow-up proposal requested');
    } else if (activeSheet.type === 'team-roster') {
      setRosterFilter(activeSheet.initialFilter ?? 'all');
    } else if (activeSheet.type === 'review-approval') {
      setHodNote('');
    } else if (activeSheet.type === 'task-detail') {
      setTaskComment('');
    }
  }, [activeSheet]);

  if (activeSheet.type === 'none') return null;

  if (activeSheet.type === 'handbook') {
    return (
      <SheetContainer
        title="Staff Policy Handbook"
        subtitle="Version 1.0 · LeadCity Global Limited"
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 font-body text-body-md text-on-card">
            <section>
              <h3 className="font-title text-title-sm text-on-card mb-1">
                1. Attendance & Front Desk Sign-In
              </h3>
              <p className="text-body-sm text-on-surface-variant">
                All Abuja office staff must sign in at the Front Desk by 09:00 WAT. Arrivals after
                09:00 require a brief late-arrival reason submitted through LCG Team Hub for HOD
                review.
              </p>
            </section>
            <section>
              <h3 className="font-title text-title-sm text-on-card mb-1">
                2. Outdoor Site Visits & Client Meetings
              </h3>
              <p className="text-body-sm text-on-surface-variant">
                Field Marketing visits to Katampe, Wuse II, and Guzape must be pre-approved by your
                HOD. Tap &ldquo;Leaving now&rdquo; on departure and file a concise visit report
                within 24 hours.
              </p>
            </section>
            <section>
              <h3 className="font-title text-title-sm text-on-card mb-1">
                3. Client Lead Logging & Data Care
              </h3>
              <p className="text-body-sm text-on-surface-variant">
                Log every verified client inquiry under Q4 lead generation on the same business day
                with accurate organization and contact details.
              </p>
            </section>
          </div>

          {state.handbookAcknowledged ? (
            <div className="bg-success-container text-on-success-container rounded-md p-3 flex items-center justify-between">
              <span className="font-label text-label-md">
                Acknowledged ({state.handbookAcknowledgedAt})
              </span>
              <button
                type="button"
                onClick={closeSheet}
                className="font-label text-label-md underline"
              >
                Close
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={acknowledgeHandbook}
              className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              I have read and acknowledge v1.0
            </button>
          )}
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'file-report') {
    return (
      <SheetContainer
        title="File field report"
        subtitle="Sent directly to Julius Falegbe for verification"
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!reportSummary.trim()) return;
            submitOutdoorReport({
              location: reportLocation,
              summary: reportSummary.trim(),
              outcome: reportOutcome,
            });
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Visit / Meeting
            </span>
            <input
              type="text"
              value={reportLocation}
              onChange={(e) => setReportLocation(e.target.value)}
              required
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Key observations & discussion notes
            </span>
            <textarea
              rows={3}
              required
              placeholder="Summarize client feedback, site readiness, or follow-up requirements..."
              value={reportSummary}
              onChange={(e) => setReportSummary(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Outcome</span>
            <select
              value={reportOutcome}
              onChange={(e) => setReportOutcome(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="Follow-up proposal requested">Follow-up proposal requested</option>
              <option value="Site readiness verified">Site readiness verified</option>
              <option value="Second site visit scheduled">Second site visit scheduled</option>
              <option value="Awaiting client sign-off">Awaiting client sign-off</option>
            </select>
          </label>
          <button
            type="submit"
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity mt-1"
          >
            Submit report
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'request-approval') {
    return (
      <SheetContainer
        title="Request approval"
        subtitle="Late arrival, absence, or leave request"
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!approvalReason.trim()) return;
            submitApprovalRequest({
              kind: approvalKind,
              dateLabel: approvalDate,
              reason: approvalReason.trim(),
            });
          }}
        >
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setApprovalKind('late')}
              className={`flex-1 min-h-10 rounded-md font-label text-label-md transition-colors ${
                approvalKind === 'late'
                  ? 'bg-primary text-on-primary'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              Late arrival
            </button>
            <button
              type="button"
              onClick={() => setApprovalKind('leave')}
              className={`flex-1 min-h-10 rounded-md font-label text-label-md transition-colors ${
                approvalKind === 'leave'
                  ? 'bg-primary text-on-primary'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              Absence / Leave
            </button>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Date</span>
            <input
              type="text"
              required
              value={approvalDate}
              onChange={(e) => setApprovalDate(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Reason</span>
            <textarea
              rows={3}
              required
              placeholder="Provide a brief explanation for your HOD..."
              value={approvalReason}
              onChange={(e) => setApprovalReason(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity mt-1"
          >
            Send to Julius Falegbe
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'request-outdoor') {
    return (
      <SheetContainer
        title="Outdoor work request"
        subtitle="Inspection or client meeting clearance"
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!outdoorDest.trim()) return;
            submitOutdoorRequest({
              destination: outdoorDest.trim(),
              purpose: outdoorPurpose,
              timeWindow: outdoorTime,
            });
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Destination / Site
            </span>
            <input
              type="text"
              required
              placeholder="e.g., Guzape District or Maitama"
              value={outdoorDest}
              onChange={(e) => setOutdoorDest(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Purpose</span>
            <select
              value={outdoorPurpose}
              onChange={(e) => setOutdoorPurpose(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="Site inspection">Site inspection</option>
              <option value="Client meeting">Client meeting</option>
              <option value="Survey verification">Survey verification</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Time window</span>
            <input
              type="text"
              required
              value={outdoorTime}
              onChange={(e) => setOutdoorTime(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity mt-1"
          >
            Request outdoor approval
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'new-lead') {
    return (
      <SheetContainer
        title="New client lead"
        subtitle="Q4 lead generation · Field Marketing"
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!leadName.trim() || !leadOrg.trim()) return;
            addLead({
              contactName: leadName.trim(),
              organization: leadOrg.trim(),
              phone: leadPhone.trim() || 'Not provided',
              interest: leadInterest.trim() || 'General inquiry',
            });
            setLeadName('');
            setLeadOrg('');
            setLeadPhone('');
            setLeadInterest('');
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Contact name</span>
            <input
              type="text"
              required
              placeholder="e.g., Dr. Sadiq Umar"
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Organization</span>
            <input
              type="text"
              required
              placeholder="e.g., Northern Crescent Holdings"
              value={leadOrg}
              onChange={(e) => setLeadOrg(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Phone number</span>
            <input
              type="tel"
              placeholder="+234 800 000 0000"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Site / Product interest
            </span>
            <input
              type="text"
              placeholder="e.g., Katampe Extension Commercial Plot"
              value={leadInterest}
              onChange={(e) => setLeadInterest(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity mt-1"
          >
            Save lead
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'leads-list') {
    return (
      <SheetContainer
        title="Client leads"
        subtitle={`${state.leads.length} logged contacts · Field Marketing`}
        onClose={closeSheet}
      >
        <div className="flex flex-col divide-y divide-outline-variant">
          {state.leads.map((lead) => (
            <div key={lead.id} className="py-3 first:pt-0">
              <div className="flex items-start justify-between gap-2">
                <p className="font-title text-title-sm text-on-card">{lead.contactName}</p>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {lead.loggedAt}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {lead.organization} · {lead.phone}
              </p>
              <p className="font-body text-body-sm text-primary mt-1">
                Interest: {lead.interest}
              </p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => openSheet({ type: 'new-lead' })}
          className="mt-4 w-full min-h-11 bg-secondary-container text-on-secondary-container rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-85 transition-opacity"
        >
          + Log another lead
        </button>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'new-task') {
    return (
      <SheetContainer
        title="New task"
        subtitle="Field Marketing Work Board"
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTaskTitle.trim()) return;
            createTask({
              title: newTaskTitle.trim(),
              assignee: newTaskAssignee,
              priority: newTaskPriority,
              dueLabel: newTaskDue,
              isMilestone: newTaskMilestone,
              description: newTaskDesc.trim() || 'Added from LCG Team Hub Work Board.',
            });
            setNewTaskTitle('');
            setNewTaskDesc('');
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Task title</span>
            <input
              type="text"
              required
              placeholder="e.g., Confirm Wuse II billboard placement"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Assignee</span>
              <select
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="Ene Blessing">Ene Blessing</option>
                <option value="Peace Olawuyi">Peace Olawuyi</option>
                <option value="Julius Falegbe">Julius Falegbe</option>
                <option value="Faith Akowe">Faith Akowe</option>
                <option value="Musa Ibrahim">Musa Ibrahim</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Priority</span>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="Normal">Normal</option>
                <option value="High">High</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Due date</span>
            <input
              type="text"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={newTaskMilestone}
              onChange={(e) => setNewTaskMilestone(e.target.checked)}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-on-card">
              Part of Q4 lead generation milestone
            </span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Notes</span>
            <textarea
              rows={2}
              placeholder="Optional scope or checklist..."
              value={newTaskDesc}
              onChange={(e) => setNewTaskDesc(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
          >
            Create task
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'review-approval') {
    const item = state.approvals.find((a) => a.id === activeSheet.approvalId);
    if (!item) return null;

    return (
      <SheetContainer
        title={item.title}
        subtitle={`${item.staffName} · ${item.submittedAt}`}
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          <div className="bg-surface rounded-md p-3.5 border border-outline-variant flex flex-col gap-1.5">
            <p className="font-label text-label-md text-on-surface-variant">
              {item.kind === 'report' ? 'Submitted report' : 'Request details'}
            </p>
            <p className="font-body text-body-md text-on-surface">{item.details}</p>
            {item.location && (
              <p className="font-body text-body-sm text-on-surface-variant">
                Location: {item.location}
              </p>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              HOD note (optional)
            </span>
            <input
              type="text"
              placeholder="Add feedback or instructions..."
              value={hodNote}
              onChange={(e) => setHodNote(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => decideApproval(item.id, 'declined', hodNote.trim() || undefined)}
              className="flex-1 min-h-11 bg-error-container text-on-error-container rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              {item.kind === 'report' ? 'Request revision' : 'Decline'}
            </button>
            <button
              type="button"
              onClick={() => decideApproval(item.id, 'approved', hodNote.trim() || undefined)}
              className="flex-1 min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              {item.kind === 'report' ? 'Verify report' : 'Approve'}
            </button>
          </div>
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'team-roster') {
    const members =
      rosterFilter === 'all'
        ? state.teamRoster
        : state.teamRoster.filter((m) => m.status === rosterFilter);

    const tabs: { id: RosterStatus | 'all'; label: string }[] = [
      { id: 'all', label: `All (${state.teamRoster.length})` },
      {
        id: 'present',
        label: `Present (${state.teamRoster.filter((m) => m.status === 'present').length})`,
      },
      {
        id: 'late',
        label: `Late (${state.teamRoster.filter((m) => m.status === 'late').length})`,
      },
      {
        id: 'out-on-site',
        label: `Out (${state.teamRoster.filter((m) => m.status === 'out-on-site').length})`,
      },
    ];

    return (
      <SheetContainer
        title="Your team today"
        subtitle="Field Marketing attendance · Tuesday 24 November"
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRosterFilter(tab.id)}
                className={`rounded-full px-3 py-1.5 font-label text-label-md transition-colors ${
                  rosterFilter === tab.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col divide-y divide-outline-variant">
            {members.map((member) => (
              <div key={member.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-body text-body-md font-semibold text-on-card">{member.name}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {member.role} · {member.note}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-sm tabular-nums ${
                    member.status === 'present'
                      ? 'bg-success-container text-on-success-container'
                      : member.status === 'late'
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-secondary-container text-on-secondary-container'
                  }`}
                >
                  {member.timeLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'task-detail') {
    const task = state.tasks.find((t) => t.id === activeSheet.taskId);
    if (!task) return null;

    const statuses: TaskStatus[] = [
      'To do',
      'In progress',
      'Waiting for review',
      'Blocked',
      'Done',
    ];

    return (
      <SheetContainer
        title={task.title}
        subtitle={`${task.milestoneName} · ${task.dueLabel}`}
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-on-card">{task.description}</p>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Status</span>
              <select
                value={task.status}
                onChange={(e) =>
                  updateTask(task.id, { status: e.target.value as TaskStatus })
                }
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {statuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Assignee</span>
              <select
                value={task.assignee}
                onChange={(e) => updateTask(task.id, { assignee: e.target.value })}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="Ene Blessing">Ene Blessing</option>
                <option value="Peace Olawuyi">Peace Olawuyi</option>
                <option value="Julius Falegbe">Julius Falegbe</option>
                <option value="Faith Akowe">Faith Akowe</option>
                <option value="Musa Ibrahim">Musa Ibrahim</option>
              </select>
            </label>
          </div>

          {task.status !== 'Done' && (
            <button
              type="button"
              onClick={() => updateTask(task.id, { status: 'Done' })}
              className="w-full min-h-10 bg-success-container text-on-success-container rounded-md px-4 py-2 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              Mark task as Done
            </button>
          )}

          {/* Comments / Activity */}
          <div className="border-t border-outline-variant pt-3 flex flex-col gap-2.5">
            <h3 className="font-label text-label-lg text-on-card">
              Updates ({task.comments.length})
            </h3>
            {task.comments.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                No recent progress updates logged yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {task.comments.map((c) => (
                  <div key={c.id} className="bg-surface rounded-md p-2.5">
                    <div className="flex justify-between items-center text-label-sm text-on-surface-variant">
                      <span className="font-semibold text-on-card">{c.author}</span>
                      <span className="tabular-nums">{c.timestamp}</span>
                    </div>
                    <p className="font-body text-body-sm text-on-card mt-0.5">{c.text}</p>
                  </div>
                ))}
              </div>
            )}

            <form
              className="flex gap-2 mt-1"
              onSubmit={(e) => {
                e.preventDefault();
                if (!taskComment.trim()) return;
                addTaskComment(task.id, 'Ene Blessing', taskComment.trim());
                setTaskComment('');
              }}
            >
              <input
                type="text"
                placeholder="Post a progress update..."
                value={taskComment}
                onChange={(e) => setTaskComment(e.target.value)}
                className="flex-1 rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 bg-primary text-on-primary rounded-md px-3.5 py-2 font-label text-label-md hover:opacity-90"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'kpi-detail') {
    const kpiDetails: Record<
      string,
      { title: string; target: string; summary: string; weeks: { label: string; pct: number }[] }
    > = {
      punctuality: {
        title: 'Punctuality',
        target: 'Target: ≥ 90% sign-in before 09:00',
        summary: 'Field Marketing averaged 08:49 sign-in across 9 team members in November.',
        weeks: [
          { label: 'Wk 1', pct: 91 },
          { label: 'Wk 2', pct: 94 },
          { label: 'Wk 3', pct: 92 },
          { label: 'Wk 4', pct: 93 },
        ],
      },
      attendance: {
        title: 'Attendance',
        target: 'Target: ≥ 95% scheduled workdays',
        summary: 'All 9 active team members are accounted for today (6 in office, 1 late, 2 on site).',
        weeks: [
          { label: 'Wk 1', pct: 95 },
          { label: 'Wk 2', pct: 97 },
          { label: 'Wk 3', pct: 96 },
          { label: 'Wk 4', pct: 96 },
        ],
      },
      'tasks-on-time': {
        title: 'Tasks on time',
        target: 'Target: ≥ 85% delivered by due date',
        summary: 'Closing blocked Q4 deliverables will bring Field Marketing back onto target.',
        weeks: [
          { label: 'Wk 1', pct: 84 },
          { label: 'Wk 2', pct: 81 },
          { label: 'Wk 3', pct: 76 },
          { label: 'Wk 4', pct: 78 },
        ],
      },
      'overdue-tasks': {
        title: 'Overdue tasks',
        target: 'Target: ≤ 2 overdue items',
        summary:
          'Primary blocker is Prepare the listing brochure (6 days overdue). Open Work Board to update or clear it.',
        weeks: [
          { label: 'Wk 1', pct: 20 },
          { label: 'Wk 2', pct: 35 },
          { label: 'Wk 3', pct: 55 },
          { label: 'Wk 4', pct: 45 },
        ],
      },
      'approval-time': {
        title: 'Approval time',
        target: 'Target: ≤ 24 h HOD turnaround',
        summary: 'Julius Falegbe is averaging 19 h turnaround across outdoor and late requests.',
        weeks: [
          { label: 'Wk 1', pct: 82 },
          { label: 'Wk 2', pct: 79 },
          { label: 'Wk 3', pct: 88 },
          { label: 'Wk 4', pct: 90 },
        ],
      },
      'policy-read': {
        title: 'Policy read',
        target: 'Target: ≥ 90% acknowledged v1.0',
        summary: state.handbookAcknowledged
          ? 'Ene Blessing has acknowledged v1.0, lifting team compliance above target.'
          : '1 team acknowledgment remaining for Staff Policy Handbook v1.0.',
        weeks: [
          { label: 'Wk 1', pct: 62 },
          { label: 'Wk 2', pct: 74 },
          { label: 'Wk 3', pct: 85 },
          { label: 'Wk 4', pct: state.handbookAcknowledged ? 92 : 85 },
        ],
      },
    };

    const info = kpiDetails[activeSheet.kpiKey] ?? kpiDetails.punctuality;

    return (
      <SheetContainer title={info.title} subtitle={info.target} onClose={closeSheet}>
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-on-card">{info.summary}</p>
          <div className="bg-surface rounded-md p-4 flex flex-col gap-3">
            <p className="font-label text-label-md text-on-surface-variant">
              November weekly trend
            </p>
            <div className="grid grid-cols-4 gap-3 items-end h-28 pt-2">
              {info.weeks.map((wk) => (
                <div key={wk.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-label text-label-sm text-on-card tabular-nums">
                    {wk.pct}%
                  </span>
                  <div className="w-full max-w-[36px] bg-secondary-container rounded-sm overflow-hidden h-16 flex items-end">
                    <div
                      className="w-full bg-primary rounded-sm"
                      style={{ height: `${wk.pct}%` }}
                    />
                  </div>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {wk.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SheetContainer>
    );
  }

  return null;
};
