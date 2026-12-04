import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActiveSheet,
  ApprovalDecision,
  ApprovalItem,
  ClientLead,
  HubState,
  NavTab,
  TaskPriority,
  TaskStatus,
  WorkFilter,
  WorkTask,
} from '../types/hub';

const STORAGE_KEY = 'lcg_team_hub_state_v1';

const INITIAL_STATE: HubState = {
  activeTab: 'home',
  workFilter: 'open',
  digestPersona: 'Staff',
  signedInAt: '08:52',
  attendanceStatus: 'On time',
  outdoorVisit: {
    title: 'Site Inspection at Katampe',
    location: 'Katampe',
    approvedBy: 'Julius Falegbe',
    stage: 'approved',
  },
  handbookAcknowledged: false,
  wuseReportFiled: false,
  approvals: [
    {
      id: 'apr-1',
      kind: 'late',
      title: 'Late arrival, 21 Nov',
      subtitle: 'Ene Blessing · Reason given',
      actionLabel: 'Review',
      variant: 'secondary',
      staffName: 'Ene Blessing',
      submittedAt: '21 Nov · 09:20',
      details:
        'Traffic gridlock along Kubwa Expressway near Dutse junction. Signed in at Front Desk at 09:18.',
      status: 'pending',
    },
    {
      id: 'apr-2',
      kind: 'outdoor',
      title: 'Outdoor approval',
      subtitle: 'Peace Olawuyi · Client meeting, Wuse II',
      actionLabel: 'Review',
      variant: 'secondary',
      staffName: 'Peace Olawuyi',
      submittedAt: 'Today · 08:40',
      location: 'Wuse II, Adetokunbo Ademola Crescent',
      details:
        'Follow-up walkthrough and brochure review with Meridian Estates facility team (11:30–13:30).',
      status: 'pending',
    },
    {
      id: 'apr-3',
      kind: 'report',
      title: 'Report to verify',
      subtitle: 'Site Inspection, Katampe',
      actionLabel: 'Verify',
      variant: 'primary',
      staffName: 'Musa Ibrahim',
      submittedAt: 'Yesterday · 16:45',
      location: 'Katampe Extension Plot 14',
      details:
        'Verified perimeter beacon markings, drainage culvert clearance, and access road grading. 14 timestamped photos attached.',
      status: 'pending',
    },
  ],
  tasks: [
    {
      id: 'task-1',
      title: 'Compile the weekly site report',
      status: 'In progress',
      priority: 'High',
      assignee: 'Ene Blessing',
      dueLabel: 'Due today',
      isOverdue: false,
      isMilestone: false,
      milestoneName: 'Q4 lead generation',
      description:
        'Consolidate field inspection notes, client visit logs, and photo references for the Tuesday Field Marketing briefing.',
      comments: [
        {
          id: 'c-1',
          author: 'Ene Blessing',
          text: 'Katampe numbers added; waiting on Wuse II meeting summary.',
          timestamp: 'Today · 09:15',
        },
      ],
    },
    {
      id: 'task-2',
      title: 'Prepare the listing brochure',
      status: 'Blocked',
      priority: 'Normal',
      assignee: 'Peace Olawuyi',
      dueLabel: 'Overdue 6 days',
      isOverdue: true,
      overdueDays: 6,
      isMilestone: true,
      milestoneName: 'Q4 lead generation',
      description:
        'Finalize print-ready brochure copy and unit pricing sheets for the Katampe Terrace listings.',
      comments: [
        {
          id: 'c-2',
          author: 'Peace Olawuyi',
          text: 'Blocked pending revised floor-plan dimensions from studio.',
          timestamp: '18 Nov · 14:20',
        },
      ],
    },
    {
      id: 'task-3',
      title: 'Client presentation sign-off',
      status: 'Waiting for review',
      priority: 'Normal',
      assignee: 'Julius Falegbe',
      dueLabel: 'Due 28 Nov',
      isOverdue: false,
      isMilestone: true,
      milestoneName: 'Q4 lead generation',
      description:
        'HOD review and commercial sign-off for the Q4 corporate investor presentation deck.',
      comments: [],
    },
    {
      id: 'task-4',
      title: 'Update the site photo library',
      status: 'To do',
      priority: 'Normal',
      assignee: 'Faith Akowe',
      dueLabel: 'Due 3 Dec',
      isOverdue: false,
      isMilestone: false,
      milestoneName: 'Q4 lead generation',
      description:
        'Organize and tag November drone and ground inspection photography across Katampe and Guzape folders.',
      comments: [],
    },
    {
      id: 'task-5',
      title: 'Site survey follow-up',
      status: 'In progress',
      priority: 'Normal',
      assignee: 'Peace Olawuyi',
      dueLabel: 'No update for 10 days',
      isOverdue: false,
      noUpdateDays: 10,
      isMilestone: false,
      milestoneName: 'Q4 lead generation',
      description:
        'Confirm receipt of stamped survey plan and soil test addendum from the external surveyor.',
      comments: [],
    },
  ],
  teamRoster: [
    {
      id: 'tm-1',
      name: 'Ene Blessing',
      role: 'Field Marketing Executive',
      status: 'present',
      note: 'Signed in at Front Desk',
      timeLabel: '08:52',
    },
    {
      id: 'tm-2',
      name: 'Julius Falegbe',
      role: 'HOD · Field Marketing',
      status: 'present',
      note: 'In office · Reviewing approvals',
      timeLabel: '08:30',
    },
    {
      id: 'tm-3',
      name: 'Faith Akowe',
      role: 'Marketing Coordinator',
      status: 'present',
      note: 'Signed in at Front Desk',
      timeLabel: '08:44',
    },
    {
      id: 'tm-4',
      name: 'Tunde Adeyemi',
      role: 'Client Relations Officer',
      status: 'present',
      note: 'Signed in at Front Desk',
      timeLabel: '08:48',
    },
    {
      id: 'tm-5',
      name: 'Amaka Nwosu',
      role: 'Field Associate',
      status: 'present',
      note: 'Signed in at Front Desk',
      timeLabel: '08:55',
    },
    {
      id: 'tm-6',
      name: 'Damilola Sanni',
      role: 'Lead Generation Specialist',
      status: 'present',
      note: 'Signed in at Front Desk',
      timeLabel: '08:58',
    },
    {
      id: 'tm-7',
      name: 'Chidi Okafor',
      role: 'Field Associate',
      status: 'late',
      note: 'Arrived 24 mins past cutoff',
      timeLabel: '09:24',
    },
    {
      id: 'tm-8',
      name: 'Peace Olawuyi',
      role: 'Senior Field Executive',
      status: 'out-on-site',
      note: 'Client meeting · Wuse II',
      timeLabel: '09:40',
    },
    {
      id: 'tm-9',
      name: 'Musa Ibrahim',
      role: 'Site Liaison Officer',
      status: 'out-on-site',
      note: 'Site walkthrough · Guzape',
      timeLabel: '09:15',
    },
  ],
  leads: [
    {
      id: 'lead-1',
      contactName: 'Engr. Babatunde Bello',
      organization: 'Horizon Infrastructure Ltd',
      phone: '+234 803 412 8890',
      interest: 'Katampe Commercial Plots',
      loggedBy: 'Ene Blessing',
      loggedAt: '23 Nov · 15:10',
    },
    {
      id: 'lead-2',
      contactName: 'Mrs. Halima Danjuma',
      organization: 'Meridian Estates Group',
      phone: '+234 809 221 4407',
      interest: '4-Bed Terrace Brochure',
      loggedBy: 'Peace Olawuyi',
      loggedAt: '22 Nov · 11:30',
    },
  ],
};

function formatNowTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

interface HubContextValue {
  state: HubState;
  activeSheet: ActiveSheet;
  toastMessage: string | null;
  setActiveTab: (tab: NavTab) => void;
  setWorkFilter: (filter: WorkFilter) => void;
  setDigestPersona: (persona: 'Staff' | 'HOD') => void;
  openSheet: (sheet: ActiveSheet) => void;
  closeSheet: () => void;
  clearToast: () => void;
  departForOutdoorVisit: () => void;
  returnFromOutdoorVisit: () => void;
  acknowledgeHandbook: () => void;
  submitOutdoorReport: (payload: { location: string; summary: string; outcome: string }) => void;
  submitApprovalRequest: (payload: {
    kind: 'late' | 'leave';
    dateLabel: string;
    reason: string;
  }) => void;
  submitOutdoorRequest: (payload: { destination: string; purpose: string; timeWindow: string }) => void;
  addLead: (payload: {
    contactName: string;
    organization: string;
    phone: string;
    interest: string;
  }) => void;
  decideApproval: (id: string, decision: Exclude<ApprovalDecision, 'pending'>, note?: string) => void;
  updateTask: (
    taskId: string,
    updates: Partial<Pick<WorkTask, 'status' | 'priority' | 'assignee' | 'isOverdue' | 'noUpdateDays' | 'dueLabel'>>
  ) => void;
  addTaskComment: (taskId: string, author: string, text: string) => void;
  createTask: (payload: {
    title: string;
    assignee: string;
    priority: TaskPriority;
    dueLabel: string;
    isMilestone: boolean;
    description: string;
  }) => void;
  openTaskOnBoard: (taskId: string) => void;
  resetDemoData: () => void;
}

const HubContext = createContext<HubContextValue | null>(null);

export const HubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<HubState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as HubState;
      }
    } catch {
      // Fall back to default seed state
    }
    return INITIAL_STATE;
  });

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>({ type: 'none' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const value = useMemo<HubContextValue>(
    () => ({
      state,
      activeSheet,
      toastMessage,
      setActiveTab: (tab) => setState((prev) => ({ ...prev, activeTab: tab })),
      setWorkFilter: (workFilter) => setState((prev) => ({ ...prev, workFilter })),
      setDigestPersona: (digestPersona) => setState((prev) => ({ ...prev, digestPersona })),
      openSheet: (sheet) => setActiveSheet(sheet),
      closeSheet: () => setActiveSheet({ type: 'none' }),
      clearToast: () => setToastMessage(null),
      departForOutdoorVisit: () => {
        const now = formatNowTime();
        setState((prev) => ({
          ...prev,
          outdoorVisit: {
            ...prev.outdoorVisit,
            stage: 'on-site',
            departedAt: now,
          },
          teamRoster: prev.teamRoster.map((member) =>
            member.name === 'Ene Blessing'
              ? {
                  ...member,
                  status: 'out-on-site',
                  note: prev.outdoorVisit.title,
                  timeLabel: now,
                }
              : member
          ),
        }));
        showToast(`Departure logged at ${now}. Team roster updated.`);
      },
      returnFromOutdoorVisit: () => {
        const now = formatNowTime();
        setState((prev) => ({
          ...prev,
          outdoorVisit: {
            ...prev.outdoorVisit,
            stage: 'returned',
            returnedAt: now,
          },
          teamRoster: prev.teamRoster.map((member) =>
            member.name === 'Ene Blessing'
              ? {
                  ...member,
                  status: 'present',
                  note: 'Returned from Katampe inspection',
                  timeLabel: now,
                }
              : member
          ),
        }));
        showToast(`Return logged at ${now}.`);
      },
      acknowledgeHandbook: () => {
        const now = formatNowTime();
        setState((prev) => ({
          ...prev,
          handbookAcknowledged: true,
          handbookAcknowledgedAt: `Today · ${now}`,
        }));
        setActiveSheet({ type: 'none' });
        showToast('Staff Policy Handbook v1.0 acknowledged.');
      },
      submitOutdoorReport: ({ location, summary, outcome }) => {
        const now = formatNowTime();
        const newApproval: ApprovalItem = {
          id: `apr-${Date.now()}`,
          kind: 'report',
          title: 'Report to verify',
          subtitle: `${location} · Ene Blessing`,
          actionLabel: 'Verify',
          variant: 'primary',
          staffName: 'Ene Blessing',
          submittedAt: `Today · ${now}`,
          location,
          details: `${summary} Outcome: ${outcome}`,
          status: 'pending',
        };
        setState((prev) => ({
          ...prev,
          wuseReportFiled: location.toLowerCase().includes('wuse') ? true : prev.wuseReportFiled,
          approvals: [newApproval, ...prev.approvals],
        }));
        setActiveSheet({ type: 'none' });
        showToast('Field report filed and queued for HOD verification.');
      },
      submitApprovalRequest: ({ kind, dateLabel, reason }) => {
        const now = formatNowTime();
        const title = kind === 'late' ? `Late arrival, ${dateLabel}` : `Leave request, ${dateLabel}`;
        const newApproval: ApprovalItem = {
          id: `apr-${Date.now()}`,
          kind,
          title,
          subtitle: 'Ene Blessing · Reason given',
          actionLabel: 'Review',
          variant: 'secondary',
          staffName: 'Ene Blessing',
          submittedAt: `Today · ${now}`,
          details: reason,
          status: 'pending',
        };
        setState((prev) => ({
          ...prev,
          approvals: [newApproval, ...prev.approvals],
        }));
        setActiveSheet({ type: 'none' });
        showToast('Approval request sent to Julius Falegbe.');
      },
      submitOutdoorRequest: ({ destination, purpose, timeWindow }) => {
        const now = formatNowTime();
        const newApproval: ApprovalItem = {
          id: `apr-${Date.now()}`,
          kind: 'outdoor',
          title: 'Outdoor approval',
          subtitle: `Ene Blessing · ${purpose}, ${destination}`,
          actionLabel: 'Review',
          variant: 'secondary',
          staffName: 'Ene Blessing',
          submittedAt: `Today · ${now}`,
          location: destination,
          details: `${purpose} at ${destination} (${timeWindow}).`,
          status: 'pending',
        };
        setState((prev) => ({
          ...prev,
          approvals: [newApproval, ...prev.approvals],
        }));
        setActiveSheet({ type: 'none' });
        showToast('Outdoor work request submitted for HOD approval.');
      },
      addLead: ({ contactName, organization, phone, interest }) => {
        const now = formatNowTime();
        const newLead: ClientLead = {
          id: `lead-${Date.now()}`,
          contactName,
          organization,
          phone,
          interest,
          loggedBy: 'Ene Blessing',
          loggedAt: `Today · ${now}`,
        };
        setState((prev) => ({
          ...prev,
          leads: [newLead, ...prev.leads],
        }));
        setActiveSheet({ type: 'none' });
        showToast(`Lead logged for ${contactName}.`);
      },
      decideApproval: (id, decision, note) => {
        setState((prev) => {
          const target = prev.approvals.find((item) => item.id === id);
          let nextRoster = prev.teamRoster;
          if (target && decision === 'approved' && target.kind === 'outdoor') {
            nextRoster = prev.teamRoster.map((m) =>
              m.name === target.staffName
                ? {
                    ...m,
                    status: 'out-on-site',
                    note: target.location || target.subtitle,
                    timeLabel: formatNowTime(),
                  }
                : m
            );
          }
          return {
            ...prev,
            teamRoster: nextRoster,
            approvals: prev.approvals.map((item) =>
              item.id === id ? { ...item, status: decision, hodNote: note } : item
            ),
          };
        });
        setActiveSheet({ type: 'none' });
        showToast(decision === 'approved' ? 'Item approved.' : 'Item declined with note.');
      },
      updateTask: (taskId, updates) => {
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((task) => {
            if (task.id !== taskId) return task;
            const nextStatus: TaskStatus = updates.status ?? task.status;
            const resolved = nextStatus === 'Done';
            return {
              ...task,
              ...updates,
              isOverdue: resolved ? false : (updates.isOverdue ?? task.isOverdue),
              noUpdateDays: resolved ? 0 : (updates.noUpdateDays ?? task.noUpdateDays),
              dueLabel: resolved ? 'Completed' : (updates.dueLabel ?? task.dueLabel),
            };
          }),
        }));
        showToast('Task updated.');
      },
      addTaskComment: (taskId, author, text) => {
        const now = formatNowTime();
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  noUpdateDays: 0,
                  dueLabel: task.noUpdateDays ? 'Updated today' : task.dueLabel,
                  comments: [
                    ...task.comments,
                    {
                      id: `c-${Date.now()}`,
                      author,
                      text,
                      timestamp: `Today · ${now}`,
                    },
                  ],
                }
              : task
          ),
        }));
        showToast('Progress note added.');
      },
      createTask: ({ title, assignee, priority, dueLabel, isMilestone, description }) => {
        const newTask: WorkTask = {
          id: `task-${Date.now()}`,
          title,
          status: 'To do',
          priority,
          assignee,
          dueLabel,
          isOverdue: false,
          isMilestone,
          milestoneName: 'Q4 lead generation',
          description,
          comments: [],
        };
        setState((prev) => ({
          ...prev,
          tasks: [newTask, ...prev.tasks],
        }));
        setActiveSheet({ type: 'none' });
        showToast('Task added to Work Board.');
      },
      openTaskOnBoard: (taskId) => {
        setState((prev) => ({ ...prev, activeTab: 'work', workFilter: 'open' }));
        setActiveSheet({ type: 'task-detail', taskId });
      },
      resetDemoData: () => {
        localStorage.removeItem(STORAGE_KEY);
        setState(INITIAL_STATE);
        setActiveSheet({ type: 'none' });
        showToast('Workspace reset to Tuesday 24 November.');
      },
    }),
    [state, activeSheet, toastMessage]
  );

  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
};

export function useHubStore(): HubContextValue {
  const ctx = useContext(HubContext);
  if (!ctx) {
    throw new Error('useHubStore must be used inside HubProvider');
  }
  return ctx;
}
