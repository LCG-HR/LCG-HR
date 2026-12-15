import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  OUTDOOR_PURPOSE_OPTIONS,
  getUserRoleTier,
  isSupervisorOrManagement,
  type RosterFilter,
  type RosterStatus,
  type TaskPriority,
  type TaskStatus,
  type TeamMember,
} from '../types/hub';

function getActionSheetTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildTaskGoogleCalendarUrl(title: string, rawDate: string): string {
  const trimmedDate = rawDate.trim();
  let yyyymmdd = '';
  const isoMatch = /(\d{4})-(\d{2})-(\d{2})/.exec(trimmedDate);
  if (isoMatch) {
    yyyymmdd = `${isoMatch[1]}${isoMatch[2]}${isoMatch[3]}`;
  } else if (trimmedDate) {
    const parsed = new Date(trimmedDate);
    if (!Number.isNaN(parsed.getTime())) {
      yyyymmdd = `${parsed.getFullYear()}${String(parsed.getMonth() + 1).padStart(2, '0')}${String(parsed.getDate()).padStart(2, '0')}`;
    }
  }
  if (!yyyymmdd) {
    yyyymmdd = getActionSheetTodayIso().replace(/-/g, '');
  }
  const safeTitle = encodeURIComponent(title.trim() || 'Task');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${safeTitle}&dates=${yyyymmdd}/${yyyymmdd}`;
}

function normalizeRosterMemberStatus(raw?: string): Exclude<RosterFilter, 'all'> | '' {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'present' || s === 'on time' || s === 'ontime' || s === 'signed in') return 'present';
  if (s === 'late') return 'late';
  if (
    s === 'out' ||
    s === 'out-on-site' ||
    s === 'out on site' ||
    s === 'outdoor' ||
    s === 'on site' ||
    s === 'on-site'
  ) {
    return 'out';
  }
  if (s === 'exceptions' || s === 'exception' || s === 'excused') return 'exceptions';
  if (s === 'absent' || s === 'leave' || s === 'on leave' || s === 'away') return 'absent';
  return '';
}

function normalizeRosterFilterValue(raw?: RosterFilter | RosterStatus | string): RosterFilter {
  if (!raw || String(raw).trim().toLowerCase() === 'all') return 'all';
  const normalized = normalizeRosterMemberStatus(String(raw));
  return normalized || 'all';
}

function getRosterStatusBadgeMeta(rawStatus: string): { label: string; className: string } {
  const normalized = normalizeRosterMemberStatus(rawStatus);
  switch (normalized) {
    case 'present':
      return {
        label: 'Present',
        className: 'bg-success-container text-on-success-container',
      };
    case 'late':
      return {
        label: 'Late',
        className: 'bg-warning-container text-on-warning-container',
      };
    case 'out':
      return {
        label: 'Out',
        className: 'bg-secondary-container text-on-secondary-container',
      };
    case 'exceptions':
      return {
        label: 'Exceptions',
        className: 'bg-primary/10 text-primary',
      };
    case 'absent':
      return {
        label: 'Absent',
        className: 'bg-error-container text-on-error-container',
      };
    default: {
      const trimmed = rawStatus.trim();
      return {
        label: trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : 'Unknown',
        className: 'bg-secondary-container text-on-secondary-container',
      };
    }
  }
}

const TeamRosterModal: React.FC<{
  teamRoster: TeamMember[];
  dept?: string;
  dateLabel?: string;
  rosterFilter: RosterFilter;
  onFilterChange: (nextFilter: RosterFilter) => void;
  onClose: () => void;
}> = ({ teamRoster, dept, dateLabel, rosterFilter, onFilterChange, onClose }) => {
  const presentCount = teamRoster.filter(
    (t) => normalizeRosterMemberStatus(t.status) === 'present'
  ).length;
  const lateCount = teamRoster.filter(
    (t) => normalizeRosterMemberStatus(t.status) === 'late'
  ).length;
  const outCount = teamRoster.filter(
    (t) => normalizeRosterMemberStatus(t.status) === 'out'
  ).length;
  const exceptionsCount = teamRoster.filter(
    (t) => normalizeRosterMemberStatus(t.status) === 'exceptions'
  ).length;
  const absentCount = teamRoster.filter(
    (t) => normalizeRosterMemberStatus(t.status) === 'absent'
  ).length;

  const tabs: { id: RosterFilter; label: string }[] = [
    { id: 'all', label: `All (${teamRoster.length})` },
    { id: 'present', label: `Present (${presentCount})` },
    { id: 'late', label: `Late (${lateCount})` },
    { id: 'out', label: `Out (${outCount})` },
    { id: 'exceptions', label: `Exceptions (${exceptionsCount})` },
    { id: 'absent', label: `Absent (${absentCount})` },
  ];

  const members =
    rosterFilter === 'all'
      ? teamRoster
      : teamRoster.filter((t) => normalizeRosterMemberStatus(t.status) === rosterFilter);

  return (
    <SheetContainer
      title="Your team today"
      subtitle={[dept ? `${dept} attendance` : 'Team attendance', dateLabel]
        .filter(Boolean)
        .join(' · ')}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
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

        {members.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant py-3 text-center">
            No team roster records available.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-outline-variant">
            {members.map((member, idx) => {
              const badge = getRosterStatusBadgeMeta(member.status);
              const departmentLabel = (member.dept || member.role || '').trim();
              const timeLabel = (member.timeLabel || '').trim();
              const note = (member.note || '').trim();

              return (
                <div
                  key={member.id || `roster-${idx}`}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-body-md font-semibold text-on-card">
                      {member.name}
                    </p>
                    {departmentLabel && (
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {departmentLabel}
                      </p>
                    )}
                    {note && (
                      <p className="font-body text-body-sm text-on-card mt-1">
                        {note}
                      </p>
                    )}
                    {timeLabel && (
                      <p className="font-body text-body-sm text-on-surface-variant mt-0.5 tabular-nums">
                        {`Signed in at ${timeLabel}`}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-sm ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SheetContainer>
  );
};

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
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
        <div className="px-page-margin md:px-6 py-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ActionSheets: React.FC = () => {
  const {
    staffList,
    locations,
    isLoadingLocations,
    loadLocations,
    state,
    activeSheet,
    isSyncing,
    uploadedTaskDocs,
    closeSheet,
    acknowledgeHandbook,
    submitOutdoorReport,
    submitApprovalRequest,
    submitOutdoorRequest,
    addLead,
    decideApproval,
    updateTask,
    createTask,
    uploadDocument,
    openSheet,
  } = useHubStore();

  const roleTier = getUserRoleTier(state.me);
  const canAssignOthers =
    state.me.role.trim().toLowerCase() !== 'staff' && isSupervisorOrManagement(state.me);

  const assigneeOptions = useMemo(() => {
    const byKey = new Map<string, { id: string; name: string; dept: string }>();
    if (state.me.name) {
      byKey.set(state.me.name.trim().toLowerCase(), {
        id: state.me.id || '',
        name: state.me.name.trim(),
        dept: (state.me.sdept || state.me.dept || '').trim(),
      });
    }
    staffList.forEach((s) => {
      const n = s.name.trim();
      if (!n) return;
      const key = n.toLowerCase();
      const existing = byKey.get(key);
      byKey.set(key, {
        id: s.id || existing?.id || '',
        name: n,
        dept: (s.dept || existing?.dept || '').trim(),
      });
    });
    state.teamRoster.forEach((m) => {
      const n = m.name.trim();
      if (!n) return;
      const key = n.toLowerCase();
      if (!byKey.has(key)) {
        byKey.set(key, {
          id: m.id || '',
          name: n,
          dept: (m.dept || state.me.sdept || state.me.dept || '').trim(),
        });
      }
    });
    return Array.from(byKey.values());
  }, [state.me.id, state.me.name, state.me.sdept, state.me.dept, staffList, state.teamRoster]);

  // Form states
  const [reportLocation, setReportLocation] = useState('');
  const [reportSummary, setReportSummary] = useState('');
  const [reportOutcome, setReportOutcome] = useState('Follow-up proposal requested');

  const [approvalKind, setApprovalKind] = useState<'late' | 'leave'>('late');
  const [approvalDate, setApprovalDate] = useState(() => getActionSheetTodayIso());
  const [approvalEndDate, setApprovalEndDate] = useState(() => getActionSheetTodayIso());
  const [approvalReason, setApprovalReason] = useState('');

  const [outdoorSelectedLoc, setOutdoorSelectedLoc] = useState<string>('__manual__');
  const [outdoorManualDest, setOutdoorManualDest] = useState('');
  const [outdoorPurpose, setOutdoorPurpose] = useState<string>(OUTDOOR_PURPOSE_OPTIONS[0]);
  const [outdoorDate, setOutdoorDate] = useState(() => getActionSheetTodayIso());
  const [outdoorStartTime, setOutdoorStartTime] = useState('');
  const [outdoorEndTime, setOutdoorEndTime] = useState('');
  const [outdoorOfd, setOutdoorOfd] = useState(false);

  const [leadName, setLeadName] = useState('');
  const [leadOrg, setLeadOrg] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadInterest, setLeadInterest] = useState('');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState(state.me.name || '');
  const [newTaskDept, setNewTaskDept] = useState((state.me.sdept || state.me.dept || '').trim());
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('Normal');
  const [newTaskDue, setNewTaskDue] = useState(() => getActionSheetTodayIso());
  const [newTaskProject, setNewTaskProject] = useState('');
  const [newTaskMilestone, setNewTaskMilestone] = useState(false);
  const [newTaskDesc, setNewTaskDesc] = useState('');

  const [isUploadingTaskFile, setIsUploadingTaskFile] = useState(false);
  const [taskUploadError, setTaskUploadError] = useState<string | null>(null);
  const taskSheetFileInputRef = useRef<HTMLInputElement | null>(null);

  const [hodNote, setHodNote] = useState('');
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [taskComment, setTaskComment] = useState('');
  const [showTaskCompletionForm, setShowTaskCompletionForm] = useState(false);
  const [completionWorkDone, setCompletionWorkDone] = useState('');
  const [completionResult, setCompletionResult] = useState('');
  const [completionNextSteps, setCompletionNextSteps] = useState('');
  const [completionError, setCompletionError] = useState<string | null>(null);

  useEffect(() => {
    if (activeSheet.type === 'file-report') {
      setReportLocation(activeSheet.location);
      setReportSummary('');
      setReportOutcome('Follow-up proposal requested');
    } else if (activeSheet.type === 'request-approval') {
      const todayIso = getActionSheetTodayIso();
      setApprovalKind('late');
      setApprovalDate(todayIso);
      setApprovalEndDate(todayIso);
      setApprovalReason('');
    } else if (activeSheet.type === 'request-outdoor') {
      void loadLocations(false);
      setOutdoorSelectedLoc(locations.length > 0 ? locations[0] : '__manual__');
      setOutdoorManualDest('');
      setOutdoorPurpose(OUTDOOR_PURPOSE_OPTIONS[0]);
      setOutdoorDate(getActionSheetTodayIso());
      setOutdoorStartTime('');
      setOutdoorEndTime('');
      setOutdoorOfd(false);
    } else if (activeSheet.type === 'team-roster') {
      setRosterFilter(normalizeRosterFilterValue(activeSheet.initialFilter));
    } else if (activeSheet.type === 'review-approval') {
      setHodNote('');
    } else if (activeSheet.type === 'task-detail') {
      setTaskComment('');
      setTaskUploadError(null);
      setShowTaskCompletionForm(false);
      setCompletionWorkDone('');
      setCompletionResult('');
      setCompletionNextSteps('');
      setCompletionError(null);
    } else if (activeSheet.type === 'new-task') {
      const defaultAssignee = state.me.name || assigneeOptions[0]?.name || '';
      setNewTaskAssignee((prev) => prev || defaultAssignee);
      setNewTaskDept((prev) => prev || (state.me.sdept || state.me.dept || '').trim());
      setNewTaskDue((prev) => prev || getActionSheetTodayIso());
      setTaskUploadError(null);
    }
  }, [activeSheet, state.me.name, state.me.sdept, state.me.dept, assigneeOptions, loadLocations, locations]);

  useEffect(() => {
    if (
      activeSheet.type === 'request-outdoor' &&
      locations.length > 0 &&
      outdoorSelectedLoc === '__manual__' &&
      !outdoorManualDest.trim()
    ) {
      setOutdoorSelectedLoc(locations[0]);
    }
  }, [activeSheet.type, locations, outdoorSelectedLoc, outdoorManualDest]);

  const handleTaskSheetFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setTaskUploadError(null);
    setIsUploadingTaskFile(true);
    try {
      await uploadDocument(file, 'task');
    } catch (err) {
      setTaskUploadError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setIsUploadingTaskFile(false);
    }
  };

  if (activeSheet.type === 'none') return null;

  if (activeSheet.type === 'policy') {
    const policy =
      (activeSheet.policyId
        ? state.policies.find((p) => p.id === activeSheet.policyId)
        : state.policies[0]) ?? null;

    if (!policy) {
      return (
        <SheetContainer title="Policies" onClose={closeSheet}>
          <div className="py-4 text-center">
            <p className="font-body text-body-md font-semibold text-on-card">
              No policy documents available
            </p>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              Policies published by your organization will appear here.
            </p>
          </div>
        </SheetContainer>
      );
    }

    return (
      <SheetContainer
        title={policy.title}
        subtitle={[policy.version, state.me.dept].filter(Boolean).join(' · ') || undefined}
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          {policy.content ? (
            <p className="font-body text-body-md text-on-card whitespace-pre-line">
              {policy.content}
            </p>
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">
              No additional summary provided for this policy.
            </p>
          )}

          {policy.url && (
            <a
              href={policy.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-label text-label-md text-primary underline self-start"
            >
              Open policy document
            </a>
          )}

          {policy.acknowledged ? (
            <div className="bg-success-container text-on-success-container rounded-md p-3 flex items-center justify-between">
              <span className="font-label text-label-md">
                Acknowledged{policy.acknowledgedAt ? ` (${policy.acknowledgedAt})` : ''}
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
              onClick={() => acknowledgeHandbook(policy.id)}
              className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              Acknowledge policy
            </button>
          )}
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'file-report') {
    return (
      <SheetContainer
        title="File site report"
        subtitle="Sent directly to your HOD for verification"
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
              Site / Client
            </span>
            <input
              type="text"
              placeholder="Enter site or client location"
              value={reportLocation}
              onChange={(e) => setReportLocation(e.target.value)}
              required
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Key observations &amp; discussion notes
            </span>
            <textarea
              rows={3}
              required
              placeholder="Summarize client feedback, site inspection observations, or follow-up requirements..."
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
              <option value="Visit objectives completed">Visit objectives completed</option>
              <option value="Follow-up visit scheduled">Follow-up visit scheduled</option>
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
          onSubmit={async (e) => {
            e.preventDefault();
            const trimmedReason = approvalReason.trim();
            if (!trimmedReason || !approvalDate) return;
            const effectiveEndDate =
              approvalKind === 'leave' ? approvalEndDate || approvalDate : approvalDate;
            const ok = await submitApprovalRequest({
              kind: approvalKind,
              dateLabel: approvalDate,
              endDate: effectiveEndDate,
              reason: trimmedReason,
            });
            if (ok) {
              setApprovalReason('');
            }
          }}
        >
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => setApprovalKind('late')}
              className={`flex-1 min-h-10 rounded-md font-label text-label-md transition-colors disabled:opacity-50 ${
                approvalKind === 'late'
                  ? 'bg-primary text-on-primary'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              Late arrival
            </button>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => {
                setApprovalKind('leave');
                if (!approvalEndDate || approvalEndDate < approvalDate) {
                  setApprovalEndDate(approvalDate);
                }
              }}
              className={`flex-1 min-h-10 rounded-md font-label text-label-md transition-colors disabled:opacity-50 ${
                approvalKind === 'leave'
                  ? 'bg-primary text-on-primary'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              Absence / Leave
            </button>
          </div>
          <div
            className={`grid gap-3 ${approvalKind === 'leave' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
          >
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">
                {approvalKind === 'leave' ? 'Start Date' : 'Date'}
              </span>
              <input
                type="date"
                required
                disabled={isSyncing}
                value={approvalDate}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setApprovalDate(nextStart);
                  if (!approvalEndDate || approvalEndDate < nextStart) {
                    setApprovalEndDate(nextStart);
                  }
                }}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            {approvalKind === 'leave' && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">End Date</span>
                <input
                  type="date"
                  required
                  min={approvalDate}
                  disabled={isSyncing}
                  value={approvalEndDate}
                  onChange={(e) => setApprovalEndDate(e.target.value)}
                  className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            )}
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Reason</span>
            <textarea
              rows={3}
              required
              disabled={isSyncing}
              placeholder="Provide a brief explanation for your HOD..."
              value={approvalReason}
              onChange={(e) => setApprovalReason(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
            />
          </label>
          <button
            type="submit"
            disabled={isSyncing}
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity mt-1 disabled:opacity-50"
          >
            {isSyncing ? 'Sending...' : 'Send to HOD'}
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'request-outdoor') {
    const showManualDestinationInput =
      outdoorSelectedLoc === '__manual__' || locations.length === 0;
    const resolvedDestination = showManualDestinationInput
      ? outdoorManualDest.trim()
      : outdoorSelectedLoc.trim();
    const combinedTimeWindow =
      outdoorStartTime && outdoorEndTime
        ? `${outdoorStartTime} - ${outdoorEndTime}`
        : outdoorStartTime
          ? `From ${outdoorStartTime}`
          : outdoorEndTime
            ? `Until ${outdoorEndTime}`
            : '';

    return (
      <SheetContainer
        title="Outdoor work request"
        subtitle="Site inspection, field marketing, or client meeting clearance"
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resolvedDestination || !outdoorDate) return;
            const ok = await submitOutdoorRequest({
              destination: resolvedDestination,
              purpose: outdoorPurpose,
              date: outdoorDate,
              timeWindow: combinedTimeWindow,
              ofd: outdoorOfd,
            });
            if (ok) {
              setOutdoorManualDest('');
              setOutdoorStartTime('');
              setOutdoorEndTime('');
            }
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Destination / Site
            </span>
            <select
              value={outdoorSelectedLoc}
              disabled={isSyncing || isLoadingLocations}
              onChange={(e) => setOutdoorSelectedLoc(e.target.value)}
              className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
            >
              {isLoadingLocations && locations.length === 0 && (
                <option value="__manual__">Loading sites...</option>
              )}
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
              <option value="__manual__">Other (Enter manually)</option>
            </select>
          </label>

          {showManualDestinationInput && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">
                Custom Destination / Site
              </span>
              <input
                type="text"
                required
                disabled={isSyncing}
                placeholder="Enter estate, site, or client location"
                value={outdoorManualDest}
                onChange={(e) => setOutdoorManualDest(e.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Purpose</span>
            <select
              value={outdoorPurpose}
              disabled={isSyncing}
              onChange={(e) => setOutdoorPurpose(e.target.value)}
              className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
            >
              {OUTDOOR_PURPOSE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Date of Visit
            </span>
            <input
              type="date"
              required
              disabled={isSyncing}
              value={outdoorDate}
              onChange={(e) => setOutdoorDate(e.target.value)}
              className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">
                Start Time (optional)
              </span>
              <input
                type="time"
                disabled={isSyncing}
                value={outdoorStartTime}
                onChange={(e) => setOutdoorStartTime(e.target.value)}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">
                End Time (optional)
              </span>
              <input
                type="time"
                disabled={isSyncing}
                value={outdoorEndTime}
                onChange={(e) => setOutdoorEndTime(e.target.value)}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={outdoorOfd}
              disabled={isSyncing}
              onChange={(e) => setOutdoorOfd(e.target.checked)}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-on-card">
              Out for the day (not returning to office)
            </span>
          </label>
          <button
            type="submit"
            disabled={isSyncing || !resolvedDestination}
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity mt-1 disabled:opacity-50"
          >
            {isSyncing ? 'Submitting...' : 'Request outdoor approval'}
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'new-lead') {
    return (
      <SheetContainer
        title="New client lead"
        subtitle={state.me.dept || 'Client leads'}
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
              placeholder="Enter contact name"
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
              placeholder="Enter organization"
              value={leadOrg}
              onChange={(e) => setLeadOrg(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Phone number</span>
            <input
              type="tel"
              placeholder="Enter phone number"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">
              Property / Estate interest
            </span>
            <input
              type="text"
              placeholder="Enter estate, plot, or property interest"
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
        subtitle={
          state.me.dept
            ? `${state.leads.length} logged contacts · ${state.me.dept}`
            : `${state.leads.length} logged contacts`
        }
        onClose={closeSheet}
      >
        {state.leads.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant py-3 text-center">
            No client leads logged yet.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-outline-variant">
            {state.leads.map((lead) => (
              <div key={lead.id} className="py-3 first:pt-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-title text-title-sm text-on-card">{lead.contactName}</p>
                  {lead.loggedAt && (
                    <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                      {lead.loggedAt}
                    </span>
                  )}
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {[lead.organization, lead.phone].filter(Boolean).join(' · ')}
                </p>
                {lead.interest && (
                  <p className="font-body text-body-sm text-primary mt-1">
                    Interest: {lead.interest}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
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
    const effectiveAssigneeName = canAssignOthers
      ? newTaskAssignee
      : state.me.name || newTaskAssignee;
    const matchedAssignee = assigneeOptions.find(
      (opt) => opt.name.trim().toLowerCase() === effectiveAssigneeName.trim().toLowerCase()
    );
    const resolvedAid =
      matchedAssignee?.id ||
      (effectiveAssigneeName.trim().toLowerCase() === state.me.name.trim().toLowerCase()
        ? state.me.id
        : '');
    const resolvedDept =
      newTaskDept.trim() ||
      matchedAssignee?.dept ||
      (state.me.sdept || state.me.dept || '').trim();
    const calendarHref = buildTaskGoogleCalendarUrl(newTaskTitle, newTaskDue);

    return (
      <SheetContainer
        title={canAssignOthers ? 'New task' : 'Request task'}
        subtitle={
          canAssignOthers
            ? state.me.dept
              ? `${state.me.dept} Work Board`
              : 'Work Board'
            : 'Proposed for your Work Board · supervisor guidance'
        }
        onClose={closeSheet}
      >
        <form
          className="flex flex-col gap-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newTaskTitle.trim()) return;
            const ok = await createTask({
              dept: resolvedDept,
              title: newTaskTitle.trim(),
              desc: newTaskDesc.trim(),
              aid: resolvedAid,
              prio: newTaskPriority,
              due: newTaskDue.trim(),
              project: newTaskProject.trim(),
              milestone: newTaskMilestone,
            });
            if (ok) {
              setNewTaskTitle('');
              setNewTaskDue(getActionSheetTodayIso());
              setNewTaskProject('');
              setNewTaskMilestone(false);
              setNewTaskDesc('');
            }
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Task title</span>
            <input
              type="text"
              required
              placeholder="Enter task title"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              disabled={isSyncing}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
            />
          </label>
          <div className={`grid gap-3 ${canAssignOthers ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {canAssignOthers && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Assignee</span>
                <select
                  value={newTaskAssignee}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setNewTaskAssignee(nextName);
                    const opt = assigneeOptions.find((a) => a.name === nextName);
                    if (opt?.dept) setNewTaskDept(opt.dept);
                  }}
                  disabled={isSyncing}
                  className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                >
                  {assigneeOptions.length === 0 ? (
                    <option value="">Unassigned</option>
                  ) : (
                    assigneeOptions.map((person) => (
                      <option key={`${person.id}-${person.name}`} value={person.name}>
                        {person.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Priority</span>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                disabled={isSyncing}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              >
                <option value="Normal">Normal</option>
                <option value="High">High</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {roleTier === 'management' && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Department
                </span>
                <input
                  type="text"
                  placeholder="Department"
                  value={newTaskDept}
                  onChange={(e) => setNewTaskDept(e.target.value)}
                  disabled={isSyncing}
                  className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            )}
            <label
              className={`flex flex-col gap-1 ${roleTier === 'management' ? '' : 'sm:col-span-2'}`}
            >
              <span className="font-label text-label-md text-on-surface-variant">
                Project / Estate
              </span>
              <input
                type="text"
                placeholder="Project or estate (optional)"
                value={newTaskProject}
                onChange={(e) => setNewTaskProject(e.target.value)}
                disabled={isSyncing}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Due date</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
                disabled={isSyncing}
                aria-label="Task due date"
                className="flex-1 min-w-[160px] min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
              />
              <a
                href={calendarHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center min-h-10 rounded-md px-3.5 py-2 bg-secondary-container text-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
              >
                Add to Calendar
              </a>
            </div>
          </div>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={newTaskMilestone}
              onChange={(e) => setNewTaskMilestone(e.target.checked)}
              disabled={isSyncing}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-on-card">Mark as milestone</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-variant">Notes</span>
            <textarea
              rows={2}
              placeholder="Optional notes..."
              value={newTaskDesc}
              onChange={(e) => setNewTaskDesc(e.target.value)}
              disabled={isSyncing}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
            />
          </label>
          <div className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-on-surface-variant">
                Supporting Document
              </span>
              <input
                ref={taskSheetFileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => void handleTaskSheetFileSelected(e)}
              />
              <button
                type="button"
                disabled={isUploadingTaskFile || isSyncing}
                onClick={() => taskSheetFileInputRef.current?.click()}
                className="min-h-8 rounded-md px-3 py-1.5 bg-secondary-container text-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 disabled:opacity-50"
              >
                {isUploadingTaskFile ? 'Uploading...' : 'Upload Document'}
              </button>
            </div>
            {taskUploadError && (
              <p role="alert" className="font-body text-body-sm text-error">
                {taskUploadError}
              </p>
            )}
            {uploadedTaskDocs.length > 0 && (
              <ul className="flex flex-col gap-1">
                {uploadedTaskDocs.slice(0, 3).map((doc, i) => (
                  <li key={`${doc.url}-${i}`} className="text-body-sm truncate">
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-label text-label-md text-primary underline hover:opacity-80"
                    >
                      {doc.name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="submit"
            disabled={isSyncing}
            className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {isSyncing ? 'Saving...' : canAssignOthers ? 'Create task' : 'Submit task request'}
          </button>
        </form>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'review-approval') {
    const item = state.inbox.find((a) => a.id === activeSheet.approvalId);
    if (!item) return null;

    return (
      <SheetContainer
        title={item.title}
        subtitle={[item.who || item.staffName, item.submittedAt].filter(Boolean).join(' · ') || undefined}
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          <div className="bg-surface rounded-md p-3.5 border border-outline-variant flex flex-col gap-1.5">
            <p className="font-label text-label-md text-on-surface-variant">
              {item.kind === 'report' ? 'Submitted report' : 'Request details'}
            </p>
            <p className="font-body text-body-md text-on-surface">{item.what || item.details}</p>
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
              disabled={isSyncing}
              onClick={() => void decideApproval(item.id, 'declined', hodNote.trim())}
              className="flex-1 min-h-11 bg-error-container text-on-error-container rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {item.kind === 'report' ? 'Request revision' : 'Decline'}
            </button>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void decideApproval(item.id, 'approved', hodNote.trim())}
              className="flex-1 min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {item.kind === 'report' ? 'Verify report' : 'Approve'}
            </button>
          </div>
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'team-roster') {
    return (
      <TeamRosterModal
        teamRoster={state.teamRoster}
        dept={state.me.dept}
        dateLabel={state.dateLabel}
        rosterFilter={rosterFilter}
        onFilterChange={setRosterFilter}
        onClose={closeSheet}
      />
    );
  }

  if (activeSheet.type === 'task-detail') {
    const task = state.tasks.find((t) => t.id === activeSheet.taskId);
    if (!task) return null;

    const statuses: TaskStatus[] = [
      'To do',
      'In progress',
      'Blocked',
      'Pending review',
      'Done',
    ];

    return (
      <SheetContainer
        title={task.title}
        subtitle={[task.milestoneName, task.dueLabel].filter(Boolean).join(' · ') || undefined}
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          {task.description && (
            <p className="font-body text-body-md text-on-card">{task.description}</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Status</span>
              <select
                value={showTaskCompletionForm ? 'Done' : task.status}
                disabled={isSyncing}
                onChange={(e) => {
                  const nextStatus = e.target.value as TaskStatus;
                  if (nextStatus === 'Done') {
                    setCompletionError(null);
                    setShowTaskCompletionForm(true);
                    return;
                  }
                  setShowTaskCompletionForm(false);
                  setCompletionError(null);
                  void updateTask({
                    tid: task.id,
                    note: 'Status changed to ' + nextStatus,
                    newStatus: nextStatus,
                  });
                }}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              >
                {statuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            {canAssignOthers ? (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Assignee</span>
                <select
                  value={task.assignee}
                  disabled={isSyncing}
                  onChange={(e) =>
                    void updateTask({
                      tid: task.id,
                      note: `Reassigned to ${e.target.value}`,
                      assignee: e.target.value,
                    })
                  }
                  className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                >
                  {Array.from(
                    new Set([task.assignee, ...assigneeOptions.map((o) => o.name)].filter(Boolean))
                  ).map((person) => (
                    <option key={person} value={person}>
                      {person}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Assignee</span>
                <div className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface-variant">
                  {task.assignee || state.me.name || 'Unassigned'}
                </div>
              </div>
            )}
          </div>

          {showTaskCompletionForm && (
            <form
              className="rounded-md border border-primary/25 bg-surface p-3.5 flex flex-col gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setCompletionError(null);
                const workDone = completionWorkDone.trim();
                const result = completionResult.trim();
                const nextSteps = completionNextSteps.trim();
                if (!workDone || !result || !nextSteps) {
                  setCompletionError('Work Done, Result, and Next Steps are all required.');
                  return;
                }
                const ok = await updateTask({
                  tid: task.id,
                  done: true,
                  rw: workDone,
                  rr: result,
                  rn: nextSteps,
                  newStatus: 'Pending review',
                });
                if (ok) {
                  setCompletionWorkDone('');
                  setCompletionResult('');
                  setCompletionNextSteps('');
                  setShowTaskCompletionForm(false);
                }
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-sm text-on-card">Submit Task Completion</h3>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Moves to Pending review
                </span>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Work Done
                </span>
                <textarea
                  rows={2}
                  required
                  disabled={isSyncing}
                  placeholder="Describe the work completed..."
                  value={completionWorkDone}
                  onChange={(e) => setCompletionWorkDone(e.target.value)}
                  className="w-full rounded-md border border-outline bg-card px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Result</span>
                <textarea
                  rows={2}
                  required
                  disabled={isSyncing}
                  placeholder="What was the outcome or deliverable?"
                  value={completionResult}
                  onChange={(e) => setCompletionResult(e.target.value)}
                  className="w-full rounded-md border border-outline bg-card px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Next Steps
                </span>
                <textarea
                  rows={2}
                  required
                  disabled={isSyncing}
                  placeholder="Any follow-up actions or handover notes..."
                  value={completionNextSteps}
                  onChange={(e) => setCompletionNextSteps(e.target.value)}
                  className="w-full rounded-md border border-outline bg-card px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              {completionError && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {completionError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => {
                    setShowTaskCompletionForm(false);
                    setCompletionError(null);
                  }}
                  className="min-h-9 rounded-md px-3.5 py-2 bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-85 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="min-h-9 rounded-md px-4 py-2 bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
                >
                  {isSyncing ? 'Submitting...' : 'Submit for Review'}
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {task.status !== 'Done' && !showTaskCompletionForm && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => {
                  setCompletionError(null);
                  setShowTaskCompletionForm(true);
                }}
                className="flex-1 min-h-10 bg-success-container text-on-success-container rounded-md px-4 py-2 font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap disabled:opacity-50"
              >
                Mark task as Done
              </button>
            )}
            <a
              href={buildTaskGoogleCalendarUrl(task.title, task.dueLabel)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center min-h-10 rounded-md px-3.5 py-2 bg-secondary-container text-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
            >
              Add to Calendar
            </a>
            <input
              ref={taskSheetFileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => void handleTaskSheetFileSelected(e)}
            />
            <button
              type="button"
              disabled={isUploadingTaskFile}
              onClick={() => taskSheetFileInputRef.current?.click()}
              className="min-h-10 rounded-md px-3.5 py-2 bg-surface border border-outline text-on-card font-label text-label-md whitespace-nowrap shrink-0 hover:bg-secondary-container transition-colors disabled:opacity-50"
            >
              {isUploadingTaskFile ? 'Uploading...' : 'Upload Document'}
            </button>
          </div>

          {taskUploadError && (
            <p role="alert" className="font-body text-body-sm text-error">
              {taskUploadError}
            </p>
          )}

          {uploadedTaskDocs.length > 0 && (
            <div className="bg-surface rounded-md border border-outline-variant p-3 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface-variant">
                Uploaded Documents ({uploadedTaskDocs.length})
              </span>
              {uploadedTaskDocs.map((doc, idx) => (
                <div key={`${doc.url}-${idx}`} className="flex items-center justify-between gap-2 text-body-sm">
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-label text-label-md text-primary underline truncate hover:opacity-80"
                  >
                    {doc.name}
                  </a>
                  <span className="text-label-sm text-on-surface-variant tabular-nums shrink-0">
                    {doc.uploadedAt}
                  </span>
                </div>
              ))}
            </div>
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
              onSubmit={async (e) => {
                e.preventDefault();
                if (!taskComment.trim()) return;
                const ok = await updateTask({
                  tid: task.id,
                  note: taskComment.trim(),
                });
                if (ok) {
                  setTaskComment('');
                }
              }}
            >
              <input
                type="text"
                disabled={isSyncing}
                placeholder="Post a progress update..."
                value={taskComment}
                onChange={(e) => setTaskComment(e.target.value)}
                className="flex-1 rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isSyncing}
                className="shrink-0 bg-primary text-on-primary rounded-md px-3.5 py-2 font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                {isSyncing ? 'Posting...' : 'Post'}
              </button>
            </form>
          </div>
        </div>
      </SheetContainer>
    );
  }

  if (activeSheet.type === 'kpi-detail') {
    const fmtPct = (v: number | string | null | undefined) => {
      if (v === null || v === undefined || v === '') return '--';
      const s = String(v).trim();
      return s.endsWith('%') ? s : `${s}%`;
    };

    const kpiDetails: Record<
      string,
      { title: string; target: string; value: string; summary: string }
    > = {
      punctuality: {
        title: 'Punctuality',
        target: 'Target: ≥ 90%',
        value: fmtPct(state.metrics.punctuality),
        summary:
          fmtPct(state.metrics.punctuality) === '--'
            ? 'No punctuality metric returned yet.'
            : `${state.me.dept || 'Your team'} punctuality reported at ${fmtPct(state.metrics.punctuality)}.`,
      },
      attendance: {
        title: 'Attendance',
        target: 'Target: ≥ 95%',
        value: fmtPct(state.metrics.attendance),
        summary:
          fmtPct(state.metrics.attendance) === '--'
            ? 'No attendance metric returned yet.'
            : `Attendance rate: ${fmtPct(state.metrics.attendance)}. Today: ${state.teamToday.present} present, ${state.teamToday.late} late, ${state.teamToday.out} out on site.`,
      },
      'tasks-on-time': {
        title: 'Tasks on time',
        target: 'Target: ≥ 85%',
        value: fmtPct(state.metrics.tasksOnTime),
        summary:
          fmtPct(state.metrics.tasksOnTime) === '--'
            ? 'No tasks-on-time metric returned yet.'
            : `${fmtPct(state.metrics.tasksOnTime)} of tracked deliverables completed on schedule.`,
      },
      'overdue-tasks': {
        title: 'Overdue tasks',
        target: 'Target: 0 overdue',
        value: String(state.metrics.overdueTasks ?? 0),
        summary: `${state.metrics.overdueTasks ?? 0} overdue ${(state.metrics.overdueTasks ?? 0) === 1 ? 'task' : 'tasks'} currently flagged.`,
      },
    };

    const info = kpiDetails[activeSheet.kpiKey] ?? kpiDetails.punctuality;

    return (
      <SheetContainer title={info.title} subtitle={info.target} onClose={closeSheet}>
        <div className="flex flex-col gap-4">
          <div className="bg-surface rounded-md p-4 border border-outline-variant flex items-baseline justify-between">
            <span className="font-label text-label-md text-on-surface-variant">Current metric</span>
            <span className="font-metric text-metric-md text-on-card tabular-nums">
              {info.value}
            </span>
          </div>
          <p className="font-body text-body-md text-on-card">{info.summary}</p>
        </div>
      </SheetContainer>
    );
  }

  return null;
};
