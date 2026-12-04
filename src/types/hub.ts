export type NavTab = 'home' | 'approvals' | 'work' | 'insights';

export type WorkFilter = 'open' | 'mine' | 'milestone' | 'done';

export type TaskStatus =
  | 'To do'
  | 'In progress'
  | 'Waiting for review'
  | 'Blocked'
  | 'Done';

export type TaskPriority = 'Normal' | 'High';

export interface TaskComment {
  id: string;
  author: string;
  text: string;
  timestamp: string;
}

export interface WorkTask {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string;
  dueLabel: string;
  isOverdue: boolean;
  overdueDays?: number;
  noUpdateDays?: number;
  isMilestone: boolean;
  milestoneName: string;
  description: string;
  comments: TaskComment[];
}

export type ApprovalKind = 'late' | 'outdoor' | 'leave' | 'report';

export type ApprovalDecision = 'pending' | 'approved' | 'declined';

export interface ApprovalItem {
  id: string;
  kind: ApprovalKind;
  title: string;
  subtitle: string;
  actionLabel: 'Review' | 'Verify';
  variant: 'primary' | 'secondary';
  staffName: string;
  submittedAt: string;
  details: string;
  location?: string;
  status: ApprovalDecision;
  hodNote?: string;
}

export type RosterStatus = 'present' | 'late' | 'out-on-site';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  status: RosterStatus;
  note: string;
  timeLabel: string;
}

export interface ClientLead {
  id: string;
  contactName: string;
  organization: string;
  phone: string;
  interest: string;
  loggedBy: string;
  loggedAt: string;
}

export type OutdoorVisitStage = 'approved' | 'on-site' | 'returned';

export interface OutdoorVisit {
  title: string;
  location: string;
  approvedBy: string;
  stage: OutdoorVisitStage;
  departedAt?: string;
  returnedAt?: string;
}

export type ActiveSheet =
  | { type: 'none' }
  | { type: 'handbook' }
  | { type: 'file-report'; location: string }
  | { type: 'request-approval' }
  | { type: 'request-outdoor' }
  | { type: 'new-lead' }
  | { type: 'leads-list' }
  | { type: 'new-task' }
  | { type: 'review-approval'; approvalId: string }
  | { type: 'team-roster'; initialFilter?: RosterStatus | 'all' }
  | { type: 'task-detail'; taskId: string }
  | { type: 'kpi-detail'; kpiKey: string };

export interface HubState {
  activeTab: NavTab;
  workFilter: WorkFilter;
  digestPersona: 'Staff' | 'HOD';
  signedInAt: string;
  attendanceStatus: 'On time' | 'Late';
  outdoorVisit: OutdoorVisit;
  handbookAcknowledged: boolean;
  handbookAcknowledgedAt?: string;
  wuseReportFiled: boolean;
  approvals: ApprovalItem[];
  tasks: WorkTask[];
  teamRoster: TeamMember[];
  leads: ClientLead[];
}
