export type NavTab =
  | 'home'
  | 'work'
  | 'approvals'
  | 'requisitions'
  | 'pharmacies'
  | 'skincare'
  | 'inventory'
  | 'insights';

export type BranchLocationFilter = 'All Branches' | 'Jabi HQ' | 'Hutu Outlet';

export const BRANCH_LOCATION_OPTIONS: readonly ('Jabi HQ' | 'Hutu Outlet')[] = [
  'Jabi HQ',
  'Hutu Outlet',
];

export function normalizeBranchLocationLabel(raw?: string): string {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('jabi')) return 'Jabi HQ';
  if (s.includes('hutu')) return 'Hutu Outlet';
  return String(raw ?? '').trim();
}

export function matchesBranchLocation(
  itemLocation: string | undefined,
  selectedLocation: BranchLocationFilter,
  hasAnyLocationInList = true
): boolean {
  if (selectedLocation === 'All Branches') return true;
  const normalizedItem = normalizeBranchLocationLabel(itemLocation);
  if (!normalizedItem) {
    return !hasAnyLocationInList;
  }
  return normalizedItem.toLowerCase() === selectedLocation.toLowerCase();
}

export type WorkFilter = 'open' | 'mine' | 'milestone' | 'done';

export type TaskStatus =
  | 'To do'
  | 'In progress'
  | 'Pending review'
  | 'Blocked'
  | 'Done'
  | 'Cancelled';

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
  aid?: string;
  dept?: string;
  location?: string;
  mine?: boolean;
  dueLabel: string;
  isOverdue: boolean;
  overdueDays?: number;
  noUpdateDays?: number;
  isMilestone: boolean;
  milestoneName: string;
  project?: string;
  description: string;
  comments: TaskComment[];
}

export interface CreateTaskSafePayload {
  dept: string;
  title: string;
  desc: string;
  aid: string;
  prio: TaskPriority | string;
  due: string;
  project: string;
  location?: string;
  milestone: boolean;
}

export interface UploadedDocument {
  name: string;
  url: string;
  mimeType: string;
  uploadedAt: string;
}

export interface HubNotification {
  id: string;
  title: string;
  msg: string;
  link?: string;
  createdAt?: string;
  read: boolean;
}

export type ApprovalKind = 'late' | 'outdoor' | 'leave' | 'report';

export interface InboxItem {
  id: string;
  kind: ApprovalKind;
  title: string;
  subtitle: string;
  actionLabel: string;
  variant: 'primary' | 'secondary';
  staffName: string;
  who?: string;
  what?: string;
  submittedAt: string;
  details: string;
  location?: string;
}

export interface MyActivityItem {
  id: string;
  type: string;
  kind?: string;
  status: string;
  date: string;
  endDate: string;
  reason?: string;
  loc?: string;
  location?: string;
  title?: string;
  subtitle?: string;
  note?: string;
  ofd?: boolean;
}

export type OutdoorPurposeOption =
  | 'Pharmacy Visit'
  | 'Skincare Consultation'
  | 'Distributor Meeting'
  | 'Inventory Audit'
  | 'Regulatory Meeting';

export const OUTDOOR_PURPOSE_OPTIONS: OutdoorPurposeOption[] = [
  'Pharmacy Visit',
  'Skincare Consultation',
  'Distributor Meeting',
  'Inventory Audit',
  'Regulatory Meeting',
];

export function normalizeOutdoorActivityTerm(raw?: string | null): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  const exactNew = OUTDOOR_PURPOSE_OPTIONS.find((opt) => opt.toLowerCase() === lower);
  if (exactNew) return exactNew;

  if (lower === 'site inspection' || lower === 'pharmacy / clinic visit') {
    return 'Pharmacy Visit';
  }
  if (lower === 'field marketing' || lower === 'b2b pharmacy meeting') {
    return 'Distributor Meeting';
  }
  if (lower === 'stock & branch audit') {
    return 'Inventory Audit';
  }

  return trimmed
    .replace(/\bSite\s+Inspection\b/gi, 'Pharmacy Visit')
    .replace(/\bField\s+Marketing\b/gi, 'Distributor Meeting')
    .replace(/Pharmacy\s*\/\s*Clinic\s+visit/gi, 'Pharmacy Visit')
    .replace(/B2B\s+Pharmacy\s+meeting/gi, 'Distributor Meeting')
    .replace(/Stock\s*&\s*branch\s+audit/gi, 'Inventory Audit');
}

export interface TeamTodayCounts {
  present: number;
  late: number;
  out: number;
}

export interface HubMetrics {
  punctuality: number | string | null;
  attendance: number | string | null;
  tasksOnTime: number | string | null;
  overdueTasks: number;
}

export interface BusinessInsights {
  totalClients: number | string | null;
  totalPipeline: number | string | null;
  totalCollected: number | string | null;
  outstanding: number | string | null;
  totalExpenditure: number | string | null;
  revenueCollected: number | string | null;
  outstandingBalance: number | string | null;
  companyExpenditure: number | string | null;
  attendanceRate: number | string | null;
  taskSuccessRate: number | string | null;
  repeatClientLtv: number | string | null;
}

export type RequisitionType =
  | 'Petty Cash'
  | 'Major Payment'
  | 'Payroll'
  | 'Asset Purchase';

export type RequisitionCategory =
  | 'Raw Materials'
  | 'Packaging'
  | 'Logistics'
  | 'Marketing'
  | 'Office Supplies';

export interface RequisitionItem {
  id: string;
  reqId: string;
  type: string;
  category: string;
  amount: number | string;
  purpose: string;
  notes?: string;
  status: string;
  requestedBy?: string;
  dept?: string;
  location?: string;
  createdAt?: string;
}

export type CrmClientStatus = 'Lead' | 'Prospect' | 'Client';

export type CrmPaymentMethod = 'Bank Transfer' | 'Cash' | 'Cheque';

export type CrmActivityType = 'Call' | 'WhatsApp' | 'Meeting' | 'Pharmacy Visit';

export type CrmPaymentType = 'Outright' | 'Installment';

export interface CrmActivityItem {
  id: string;
  clientId?: string;
  clientName?: string;
  type: string;
  notes: string;
  createdAt: string;
  loggedBy?: string;
}

export interface CrmClient {
  id: string;
  name: string;
  pharmacyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  state: string;
  creditTerms: string;
  address?: string;
  location?: string;
  property?: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  status: CrmClientStatus | string;
  paymentType?: CrmPaymentType | string;
  paymentStatus?: string;
  nextDueDate: string;
  nextDueAmount: number;
  notes: string;
  salesRepId?: string;
  salesRepName?: string;
  agentId?: string;
  agentName?: string;
  lastActivityAt?: string;
  createdAt?: string;
  activities: CrmActivityItem[];
}

export interface CrmCreatePayload {
  pharmacyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  state: string;
  creditTerms: string;
  salesRepName?: string;
  location: string;
  address?: string;
  totalAmount: number;
  status: CrmClientStatus | string;
  nextDueDate: string;
  nextDueAmount: number;
  notes?: string;
}

export interface CrmPaymentPayload {
  clientId: string;
  clientName?: string;
  amount: number;
  method: CrmPaymentMethod | string;
  notes: string;
}

export interface CrmActivityPayload {
  clientId: string;
  clientName?: string;
  type: CrmActivityType | string;
  notes: string;
}

export interface SkincareRecord {
  id: string;
  clientName: string;
  age: number | string;
  condition: string;
  nextAppointment: string;
  location?: string;
  phone?: string;
  notes?: string;
  createdAt?: string;
}

export interface CreateSkincarePayload {
  clientName: string;
  age: string;
  condition: string;
  nextAppointment: string;
  location?: string;
  phone?: string;
  notes?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  productName: string;
  quantity: number;
  reorderLevel: number;
  location: string;
  category?: string;
  unit?: string;
  updatedAt?: string;
}

export interface PropertyItem {
  id: string;
  property: string;
  title: string;
  fileNumber: string;
  transactionStatus: string;
  remark: string;
}

export type RosterStatus = 'present' | 'late' | 'out' | 'out-on-site' | 'exceptions' | 'absent';

export type RosterFilter = 'all' | 'present' | 'late' | 'out' | 'exceptions' | 'absent';

export interface TeamMember {
  id: string;
  name: string;
  dept?: string;
  role?: string;
  location?: string;
  status: string;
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

export interface StaffOption {
  id: string;
  name: string;
  role: string;
  dept?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  firstName: string;
  role: string;
  dept: string;
  sdept: string;
  isHod: boolean;
}

export type UserRoleTier = 'management' | 'supervisor' | 'staff';

export function getUserRoleTier(me: UserProfile): UserRoleTier {
  const r = me.role.trim().toLowerCase();
  if (/\b(management|executive|director|admin|ceo|coo|cfo|md)\b/i.test(r)) {
    return 'management';
  }
  if (r === 'staff') {
    return 'staff';
  }
  if (me.isHod || /\b(supervisor|hod|head|manager|lead)\b/i.test(r)) {
    return 'supervisor';
  }
  return 'staff';
}

export function isSupervisorOrManagement(me: UserProfile): boolean {
  return getUserRoleTier(me) !== 'staff';
}

export function isStaffMember(me: UserProfile): boolean {
  if (isSupervisorOrManagement(me)) return false;
  const r = me.role.trim().toLowerCase();
  if (!r || r === 'staff') return true;
  return !/\b(guest|viewer|readonly|read-only)\b/i.test(r);
}

export function canCreateOrRequestTask(me: UserProfile): boolean {
  if (!me.name && !me.role) return false;
  return isSupervisorOrManagement(me) || isStaffMember(me);
}

export interface UserSession {
  id: string;
  pin: string;
}

export interface PolicyItem {
  id: string;
  title: string;
  version: string;
  summary: string;
  content: string;
  url?: string;
  acknowledged: boolean;
  acknowledgedAt?: string;
}

export type ActiveSheet =
  | { type: 'none' }
  | { type: 'policy'; policyId?: string }
  | { type: 'file-report'; location: string }
  | { type: 'request-approval' }
  | { type: 'request-outdoor' }
  | { type: 'new-lead' }
  | { type: 'leads-list' }
  | { type: 'new-task' }
  | { type: 'review-approval'; approvalId: string }
  | { type: 'team-roster'; initialFilter?: RosterFilter | RosterStatus }
  | { type: 'task-detail'; taskId: string }
  | { type: 'kpi-detail'; kpiKey: string };

export interface HubState {
  activeTab: NavTab;
  workFilter: WorkFilter;
  digestPersona: 'Staff' | 'HOD';
  dateLabel: string;
  me: UserProfile;
  signInTime: string;
  attendanceStatus: string;
  outdoorVisit: OutdoorVisit | null;
  policies: PolicyItem[];
  handbookAcknowledged: boolean;
  handbookAcknowledgedAt?: string;
  inbox: InboxItem[];
  teamToday: TeamTodayCounts;
  metrics: HubMetrics;
  tasks: WorkTask[];
  teamRoster: TeamMember[];
  leads: ClientLead[];
  myItems: MyActivityItem[];
}

export type ServerHubData = Omit<HubState, 'activeTab' | 'workFilter' | 'digestPersona'>;
