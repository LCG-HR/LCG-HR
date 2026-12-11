import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { callGasApi } from '../lib/gasApi';
import type {
  ActiveSheet,
  ApprovalKind,
  BranchLocationFilter,
  BusinessInsights,
  ClientLead,
  CreateSkincarePayload,
  CreateTaskSafePayload,
  CrmActivityItem,
  CrmActivityPayload,
  CrmClient,
  CrmCreatePayload,
  CrmPaymentPayload,
  HubNotification,
  HubState,
  InboxItem,
  InventoryItem,
  MyActivityItem,
  NavTab,
  OutdoorVisit,
  PolicyItem,
  PropertyItem,
  RequisitionCategory,
  RequisitionItem,
  RequisitionType,
  ServerHubData,
  SkincareRecord,
  StaffOption,
  TaskPriority,
  TaskStatus,
  TeamMember,
  TeamTodayCounts,
  UploadedDocument,
  UserProfile,
  UserSession,
  WorkFilter,
  WorkTask,
} from '../types/hub';
import {
  getUserRoleTier,
  isSupervisorOrManagement,
  normalizeOutdoorActivityTerm,
} from '../types/hub';

function formatTodayLabel(): string {
  try {
    return new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  } catch {
    return 'Today';
  }
}

const EMPTY_ME: UserProfile = {
  id: '',
  name: '',
  firstName: '',
  role: '',
  dept: '',
  sdept: '',
  isHod: false,
};

const EMPTY_STATE: HubState = {
  activeTab: 'home',
  workFilter: 'open',
  digestPersona: 'Staff',
  dateLabel: formatTodayLabel(),
  me: EMPTY_ME,
  signInTime: '',
  attendanceStatus: '',
  outdoorVisit: null,
  policies: [],
  handbookAcknowledged: false,
  inbox: [],
  teamToday: {
    present: 0,
    late: 0,
    out: 0,
  },
  metrics: {
    punctuality: null,
    attendance: null,
    tasksOnTime: null,
    overdueTasks: 0,
  },
  tasks: [],
  teamRoster: [],
  leads: [],
  myItems: [],
};

function normalizeStaffList(raw: unknown): StaffOption[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object' && raw !== null
      ? ((raw as Record<string, unknown>).staff ??
          (raw as Record<string, unknown>).data ??
          (raw as Record<string, unknown>).items ??
          [])
      : [];

  if (!Array.isArray(arr)) return [];

  return arr
    .map((entry, idx): StaffOption | null => {
      if (typeof entry === 'string') {
        return { id: entry, name: entry, role: '', dept: '' };
      }
      if (typeof entry === 'object' && entry !== null) {
        const obj = entry as Record<string, unknown>;
        const name = String(
          obj.name ?? obj.fullName ?? obj.Name ?? obj.staffName ?? obj.label ?? ''
        ).trim();
        const id = String(
          obj.id ?? obj.staffId ?? obj.ID ?? obj.empId ?? obj.email ?? name ?? idx
        ).trim();
        const role = String(obj.role ?? obj.Role ?? obj.title ?? '').trim();
        const dept = String(obj.dept ?? obj.department ?? obj.Department ?? '').trim();
        if (!name && !id) return null;
        return {
          id: id || name,
          name: name || id,
          role,
          dept,
        };
      }
      return null;
    })
    .filter((item): item is StaffOption => item !== null);
}

function formatKindTitle(rawKind: string, kind: ApprovalKind): string {
  const trimmed = rawKind.trim();
  if (trimmed && !['late', 'outdoor', 'leave', 'report'].includes(trimmed.toLowerCase())) {
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }
  switch (kind) {
    case 'report':
      return 'Field report';
    case 'outdoor':
      return 'Outdoor work';
    case 'leave':
      return 'Leave request';
    default:
      return 'Late arrival';
  }
}

function normalizeInboxItem(entry: unknown, idx: number): InboxItem | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const item = entry as Record<string, unknown>;
  const rawKindOriginal = String(item.kind ?? item.type ?? item.category ?? '').trim();
  const rawKind = (rawKindOriginal || 'late').toLowerCase();
  const kind: ApprovalKind = rawKind.includes('report')
    ? 'report'
    : rawKind.includes('outdoor') || rawKind.includes('site')
      ? 'outdoor'
      : rawKind.includes('leave') || rawKind.includes('absen')
        ? 'leave'
        : 'late';

  const who = String(
    item.who ?? item.staffName ?? item.staff ?? item.from ?? item.requester ?? item.name ?? ''
  ).trim();
  const what = String(
    item.what ??
      item.details ??
      item.detail ??
      item.reason ??
      item.notes ??
      item.desc ??
      item.description ??
      item.summary ??
      ''
  ).trim();
  const explicitTitle = String(
    item.title ?? item.subject ?? item.heading ?? item.label ?? ''
  ).trim();
  const title = explicitTitle || (rawKindOriginal ? formatKindTitle(rawKindOriginal, kind) : who || 'Pending item');
  const rawSubtitle = String(
    item.subtitle ?? item.desc ?? item.description ?? item.summary ?? ''
  ).trim();
  const subtitle =
    rawSubtitle ||
    [who, item.when ? String(item.when).trim() : '', !explicitTitle ? what : '']
      .filter(Boolean)
      .join(' · ');

  const actionLabel = String(
    item.actionLabel ??
      item.cta ??
      item.buttonText ??
      item.action ??
      (kind === 'report' ? 'Verify' : 'Review')
  ).trim();
  const variant: 'primary' | 'secondary' =
    item.variant === 'primary' || actionLabel.toLowerCase() === 'verify'
      ? 'primary'
      : 'secondary';

  return {
    id: String(item.id ?? item.rowId ?? item.key ?? `inbox-${idx}`),
    kind,
    title,
    subtitle,
    actionLabel,
    variant,
    staffName: who,
    who,
    what: what || rawSubtitle || title,
    submittedAt: String(item.submittedAt ?? item.when ?? item.date ?? item.createdAt ?? '').trim(),
    details: what || rawSubtitle || title,
    location: typeof item.location === 'string' ? item.location : undefined,
  };
}

function normalizeTaskStatus(raw: unknown): TaskStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'done' || s === 'completed' || s === 'complete') return 'Done';
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s.includes('progress')) return 'In progress';
  if (s.includes('review')) return 'Pending review';
  if (s.includes('block')) return 'Blocked';
  return 'To do';
}

function normalizeTaskItem(entry: unknown, idx: number): WorkTask | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const t = entry as Record<string, unknown>;
  const title = String(t.title ?? t.name ?? t.task ?? t.subject ?? '').trim();
  if (!title) return null;
  const rawPriority = String(t.priority ?? '').trim().toLowerCase();
  const priority: TaskPriority = rawPriority === 'high' ? 'High' : 'Normal';
  const overdueDays =
    typeof t.overdueDays === 'number'
      ? t.overdueDays
      : typeof t.overdueDays === 'string' && t.overdueDays.trim()
        ? Number(t.overdueDays) || undefined
        : undefined;
  const noUpdateDays =
    typeof t.noUpdateDays === 'number'
      ? t.noUpdateDays
      : typeof t.noUpdateDays === 'string' && t.noUpdateDays.trim()
        ? Number(t.noUpdateDays) || undefined
        : undefined;

  const parseOptionalBoolean = (val: unknown): boolean | undefined => {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'true' || lower === 'yes' || lower === '1') return true;
      if (lower === 'false' || lower === 'no' || lower === '0') return false;
    }
    return undefined;
  };

  const aid = String(t.aid ?? t.assigneeId ?? t.assignedToId ?? t.ownerId ?? '').trim();
  const dept = String(t.dept ?? t.sdept ?? t.department ?? '').trim();
  const location = String(t.location ?? t.branch ?? t.outlet ?? '').trim();
  const project = String(t.project ?? t.projectName ?? t.estate ?? '').trim();

  return {
    id: String(t.id ?? t.taskId ?? t.key ?? `task-${idx}`),
    title,
    status: normalizeTaskStatus(t.status),
    priority,
    assignee: String(t.assignee ?? t.owner ?? t.who ?? t.assignedTo ?? '').trim(),
    aid: aid || undefined,
    dept: dept || undefined,
    location: location || undefined,
    mine: parseOptionalBoolean(t.mine ?? t.isMine),
    dueLabel: String(t.dueLabel ?? t.due ?? t.dueDate ?? '').trim(),
    isOverdue: Boolean(t.isOverdue ?? t.overdue),
    overdueDays,
    noUpdateDays,
    isMilestone: Boolean(t.isMilestone ?? t.milestone),
    milestoneName: String(t.milestoneName ?? (typeof t.milestone === 'string' ? t.milestone : '')).trim(),
    project: project || undefined,
    description: String(t.description ?? t.notes ?? t.details ?? '').trim(),
    comments: Array.isArray(t.comments)
      ? t.comments
          .map((c, cIdx) => {
            if (typeof c === 'string') {
              const text = c.trim();
              return text
                ? { id: `c-${idx}-${cIdx}`, author: 'Staff', text, timestamp: '' }
                : null;
            }
            if (typeof c !== 'object' || c === null) return null;
            const co = c as Record<string, unknown>;
            const text = String(
              co.text ?? co.comment ?? co.note ?? co.notes ?? co.body ?? co.msg ?? ''
            ).trim();
            if (!text) return null;
            return {
              id: String(co.id ?? `c-${idx}-${cIdx}`),
              author:
                String(
                  co.author ?? co.staffName ?? co.staff ?? co.who ?? co.by ?? 'Staff'
                ).trim() || 'Staff',
              text,
              timestamp: String(
                co.timestamp ?? co.createdAt ?? co.date ?? co.time ?? ''
              ).trim(),
            };
          })
          .filter((item): item is WorkTask['comments'][number] => item !== null)
      : [],
  };
}

function normalizePolicyItem(entry: unknown, idx: number): PolicyItem | null {
  if (typeof entry === 'string') {
    const title = entry.trim();
    if (!title) return null;
    return {
      id: `policy-${idx}`,
      title,
      version: '',
      summary: '',
      content: '',
      acknowledged: false,
    };
  }
  if (typeof entry !== 'object' || entry === null) return null;
  const p = entry as Record<string, unknown>;
  const title = String(p.title ?? p.name ?? p.policy ?? p.heading ?? '').trim();
  if (!title) return null;
  const version = String(p.version ?? p.ver ?? '').trim();
  const summary = String(p.summary ?? p.subtitle ?? p.desc ?? p.description ?? '').trim();
  const content = String(p.content ?? p.body ?? p.text ?? p.details ?? summary).trim();
  const acknowledged = Boolean(p.acknowledged ?? p.ack ?? p.isAcknowledged ?? p.read);
  const acknowledgedAt =
    typeof p.acknowledgedAt === 'string'
      ? p.acknowledgedAt.trim()
      : typeof p.ackAt === 'string'
        ? p.ackAt.trim()
        : undefined;
  const url = typeof p.url === 'string' ? p.url.trim() : typeof p.link === 'string' ? p.link.trim() : undefined;

  return {
    id: String(p.id ?? p.policyId ?? p.key ?? `policy-${idx}`),
    title,
    version,
    summary,
    content,
    url: url || undefined,
    acknowledged,
    acknowledgedAt: acknowledgedAt || undefined,
  };
}

function normalizeLeadItem(entry: unknown, idx: number): ClientLead | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const l = entry as Record<string, unknown>;
  const contactName = String(l.contactName ?? l.name ?? l.contact ?? '').trim();
  const organization = String(l.organization ?? l.org ?? l.company ?? '').trim();
  if (!contactName && !organization) return null;
  return {
    id: String(l.id ?? l.leadId ?? `lead-${idx}`),
    contactName: contactName || organization,
    organization,
    phone: String(l.phone ?? l.tel ?? '').trim(),
    interest: String(l.interest ?? l.notes ?? '').trim(),
    loggedBy: String(l.loggedBy ?? l.owner ?? '').trim(),
    loggedAt: String(l.loggedAt ?? l.date ?? l.createdAt ?? '').trim(),
  };
}

function normalizeTeamRosterStatus(raw: unknown): string {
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
  return s;
}

function normalizeTeamMember(entry: unknown, idx: number): TeamMember | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const m = entry as Record<string, unknown>;
  const name = String(m.name ?? m.staffName ?? m.fullName ?? '').trim();
  const id = String(m.id ?? m.staffId ?? m.empId ?? name ?? `roster-${idx}`).trim();
  if (!name && !id) return null;
  const dept = String(m.dept ?? m.department ?? m.sdept ?? '').trim();
  const role = String(m.role ?? m.title ?? '').trim();
  const location = String(m.location ?? m.branch ?? m.outlet ?? '').trim();
  const status = normalizeTeamRosterStatus(m.status ?? m.attendanceStatus ?? m.state);
  const timeLabel = String(m.timeLabel ?? m.signInTime ?? m.signedInAt ?? m.time ?? '').trim();
  const note = String(m.note ?? m.notes ?? m.reason ?? m.details ?? '').trim();
  return {
    id: id || `roster-${idx}`,
    name: name || id,
    dept: dept || undefined,
    role: role || undefined,
    location: location || undefined,
    status,
    note,
    timeLabel,
  };
}

function normalizeMyActivityItem(entry: unknown, idx: number): MyActivityItem | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const obj = entry as Record<string, unknown>;
  const type = String(
    obj.type ?? obj.kind ?? obj.category ?? obj.title ?? obj.label ?? 'Activity'
  ).trim();
  const status = String(obj.status ?? obj.state ?? 'Pending').trim() || 'Pending';
  const date = String(
    obj.date ?? obj.dateLabel ?? obj.startDate ?? obj.visitDate ?? ''
  ).trim();
  const endDate = String(
    obj.endDate ?? obj.end_date ?? obj.toDate ?? date
  ).trim();
  const reason = String(
    obj.reason ?? obj.details ?? obj.purpose ?? obj.description ?? ''
  ).trim();
  const loc = String(
    obj.loc ?? obj.location ?? obj.destination ?? obj.site ?? ''
  ).trim();
  const location = String(obj.location ?? obj.branch ?? obj.outlet ?? obj.loc ?? '').trim();
  const title = String(obj.title ?? '').trim();
  const subtitle = String(obj.subtitle ?? '').trim();
  const note = String(obj.note ?? obj.hodNote ?? obj.reviewerNote ?? '').trim();
  const id = String(obj.id ?? obj.itemId ?? obj.reqId ?? `my-item-${idx}`).trim();

  if (!type && !title && !reason && !loc) return null;

  const normalizedType = normalizeOutdoorActivityTerm(type) || 'Activity';
  const normalizedReason = normalizeOutdoorActivityTerm(reason);
  const normalizedTitle = normalizeOutdoorActivityTerm(title);
  const normalizedSubtitle = normalizeOutdoorActivityTerm(subtitle);

  return {
    id: id || `my-item-${idx}`,
    type: normalizedType,
    kind: typeof obj.kind === 'string' ? normalizeOutdoorActivityTerm(obj.kind) : undefined,
    status,
    date,
    endDate: endDate || date,
    reason: normalizedReason || undefined,
    loc: loc || undefined,
    location: location || undefined,
    title: normalizedTitle || undefined,
    subtitle: normalizedSubtitle || undefined,
    note: note || undefined,
    ofd: typeof obj.ofd === 'boolean' ? obj.ofd : undefined,
  };
}

function normalizeBoardData(
  raw: unknown,
  fallbackMe?: UserProfile
): Partial<ServerHubData> {
  const parsedRaw = parseMaybeJson(raw);
  if (typeof parsedRaw !== 'object' || parsedRaw === null) return {};
  const outer = parsedRaw as Record<string, unknown>;
  const r =
    typeof outer.data === 'object' && outer.data !== null && !Array.isArray(outer.data)
      ? (outer.data as Record<string, unknown>)
      : typeof outer.board === 'object' && outer.board !== null && !Array.isArray(outer.board)
        ? (outer.board as Record<string, unknown>)
        : outer;

  const result: Partial<ServerHubData> = {};

  // 1. r.me -> id, name, role, dept, sdept
  const meRaw = (r.me ?? r.user ?? r.staff ?? r.profile) as Record<string, unknown> | undefined;
  if (meRaw && typeof meRaw === 'object') {
    const id = String(meRaw.id ?? meRaw.staffId ?? meRaw.empId ?? fallbackMe?.id ?? '').trim();
    const name = String(meRaw.name ?? fallbackMe?.name ?? '').trim();
    const role = String(meRaw.role ?? fallbackMe?.role ?? '').trim();
    const dept = String(
      meRaw.dept ?? meRaw.sdept ?? meRaw.department ?? fallbackMe?.dept ?? ''
    ).trim();
    const sdept = String(
      meRaw.sdept ?? meRaw.dept ?? meRaw.department ?? fallbackMe?.sdept ?? dept
    ).trim();
    const isHod =
      typeof meRaw.isHod === 'boolean'
        ? meRaw.isHod
        : /\bhod\b|head of/i.test(role);
    result.me = {
      id,
      name,
      firstName: name.split(/\s+/)[0] || name,
      role,
      dept,
      sdept,
      isHod,
    };
  }

  // 2. r.signInTime
  if (r.signInTime !== undefined && r.signInTime !== null) {
    result.signInTime = String(r.signInTime).trim();
  } else if (typeof r.signedInAt === 'string') {
    result.signInTime = r.signedInAt.trim();
  }

  if (typeof r.attendanceStatus === 'string' && r.attendanceStatus.trim()) {
    result.attendanceStatus = r.attendanceStatus.trim();
  } else if (typeof r.signInStatus === 'string' && r.signInStatus.trim()) {
    result.attendanceStatus = r.signInStatus.trim();
  }

  if (typeof r.dateLabel === 'string' && r.dateLabel.trim()) {
    result.dateLabel = r.dateLabel.trim();
  }

  // 3. r.inbox -> Waiting for you items & badge count
  if (Array.isArray(r.inbox)) {
    result.inbox = r.inbox
      .map((item, idx) => normalizeInboxItem(item, idx))
      .filter((item): item is InboxItem => item !== null);
  }

  // 4. r.teamToday -> present, late, out & r.teamRoster
  const teamTodayRaw = r.teamToday as Record<string, unknown> | undefined;
  if (teamTodayRaw && typeof teamTodayRaw === 'object') {
    const counts: TeamTodayCounts = {
      present: Number(teamTodayRaw.present ?? 0) || 0,
      late: Number(teamTodayRaw.late ?? 0) || 0,
      out: Number(teamTodayRaw.out ?? teamTodayRaw.outOnSite ?? 0) || 0,
    };
    result.teamToday = counts;
  }

  const rawTeamRoster = parseMaybeJson(
    r.teamRoster ??
      outer.teamRoster ??
      r.roster ??
      outer.roster ??
      (teamTodayRaw && typeof teamTodayRaw === 'object' ? teamTodayRaw.members : undefined)
  );
  if (Array.isArray(rawTeamRoster)) {
    result.teamRoster = rawTeamRoster
      .map((item, idx) => normalizeTeamMember(item, idx))
      .filter((item): item is TeamMember => item !== null);
  }

  // 5. r.metrics -> punctuality, attendance, tasksOnTime, overdueTasks
  const metricsRaw = r.metrics as Record<string, unknown> | undefined;
  if (metricsRaw && typeof metricsRaw === 'object') {
    const unwrapMetric = (val: unknown): number | string | null => {
      if (val === null || val === undefined || val === '') return null;
      if (typeof val === 'object' && val !== null && 'value' in val) {
        return unwrapMetric((val as Record<string, unknown>).value);
      }
      if (typeof val === 'number' || typeof val === 'string') return val;
      return String(val);
    };
    const rawOverdue = unwrapMetric(metricsRaw.overdueTasks);
    result.metrics = {
      punctuality: unwrapMetric(metricsRaw.punctuality),
      attendance: unwrapMetric(metricsRaw.attendance),
      tasksOnTime: unwrapMetric(metricsRaw.tasksOnTime),
      overdueTasks:
        typeof rawOverdue === 'number'
          ? rawOverdue
          : Number(String(rawOverdue ?? '0').replace(/[^\d.-]/g, '')) || 0,
    };
  }

  if (typeof r.handbookAcknowledged === 'boolean') {
    result.handbookAcknowledged = r.handbookAcknowledged;
  }
  if (typeof r.handbookAcknowledgedAt === 'string') {
    result.handbookAcknowledgedAt = r.handbookAcknowledgedAt;
  }

  if (Array.isArray(r.policies)) {
    result.policies = r.policies
      .map((item, idx) => normalizePolicyItem(item, idx))
      .filter((item): item is PolicyItem => item !== null);
  }

  const rawOutdoor = r.outdoorVisit ?? r.outdoor ?? r.featuredOutdoor;
  if (rawOutdoor && typeof rawOutdoor === 'object') {
    const visit = rawOutdoor as OutdoorVisit;
    result.outdoorVisit = {
      ...visit,
      title: visit.title ? normalizeOutdoorActivityTerm(visit.title) : visit.title,
    };
  }

  if (Array.isArray(r.tasks)) {
    result.tasks = r.tasks
      .map((item, idx) => normalizeTaskItem(item, idx))
      .filter((item): item is WorkTask => item !== null);
  }
  if (Array.isArray(r.leads)) {
    result.leads = r.leads
      .map((item, idx) => normalizeLeadItem(item, idx))
      .filter((item): item is ClientLead => item !== null);
  }

  const rawMyItems = parseMaybeJson(
    r.myItems ?? outer.myItems ?? r.myActivities ?? outer.myActivities
  );
  if (Array.isArray(rawMyItems)) {
    result.myItems = rawMyItems
      .map((item, idx) => normalizeMyActivityItem(item, idx))
      .filter((item): item is MyActivityItem => item !== null);
  }

  return result;
}

function unwrapInsightValue(val: unknown): number | string | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'object' && val !== null && 'value' in val) {
    return unwrapInsightValue((val as Record<string, unknown>).value);
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
  }
  return String(val);
}

function parseMaybeJson(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return raw;
  try {
    return JSON.parse(trimmed);
  } catch {
    return raw;
  }
}

function normalizeBusinessInsights(raw: unknown): BusinessInsights {
  const parsed = parseMaybeJson(raw);
  if (typeof parsed !== 'object' || parsed === null) {
    return {
      totalClients: null,
      totalPipeline: null,
      totalCollected: null,
      outstanding: null,
      totalExpenditure: null,
      revenueCollected: null,
      outstandingBalance: null,
      companyExpenditure: null,
      attendanceRate: null,
      taskSuccessRate: null,
      repeatClientLtv: null,
    };
  }
  const outer = parsed as Record<string, unknown>;
  const src =
    typeof outer.data === 'object' && outer.data !== null && !Array.isArray(outer.data)
      ? (outer.data as Record<string, unknown>)
      : typeof outer.insights === 'object' && outer.insights !== null && !Array.isArray(outer.insights)
        ? (outer.insights as Record<string, unknown>)
        : typeof outer.businessInsights === 'object' &&
            outer.businessInsights !== null &&
            !Array.isArray(outer.businessInsights)
          ? (outer.businessInsights as Record<string, unknown>)
          : typeof outer.summary === 'object' &&
              outer.summary !== null &&
              !Array.isArray(outer.summary)
            ? (outer.summary as Record<string, unknown>)
            : typeof outer.executiveSummary === 'object' &&
                outer.executiveSummary !== null &&
                !Array.isArray(outer.executiveSummary)
              ? (outer.executiveSummary as Record<string, unknown>)
              : outer;

  const totalClients = unwrapInsightValue(
    src.totalClients ?? src['Total Clients'] ?? src.clientsCount
  );
  const totalPipeline = unwrapInsightValue(
    src.totalPipeline ?? src['Total Pipeline'] ?? src.pipeline
  );
  const totalCollected = unwrapInsightValue(
    src.totalCollected ??
      src['Total Collected'] ??
      src.revenueCollected ??
      src['Revenue Collected'] ??
      src.revenue_collected ??
      src.collectedRevenue ??
      src.totalRevenue ??
      src.revenue
  );
  const outstanding = unwrapInsightValue(
    src.outstanding ??
      src.outstandingBalance ??
      src['Outstanding Balance'] ??
      src.outstanding_balance ??
      src.totalOutstanding ??
      src.outstandingPayments ??
      src['Outstanding Payments'] ??
      src.balance ??
      src.receivables
  );
  const totalExpenditure = unwrapInsightValue(
    src.totalExpenditure ??
      src.companyExpenditure ??
      src['Company Expenditure'] ??
      src.company_expenditure ??
      src.expenditure ??
      src.totalExpenses ??
      src.expenses
  );
  const attendanceRate = unwrapInsightValue(
    src.attendanceRate ??
      src['Attendance Rate'] ??
      src.attendance_rate ??
      src.attendancePct ??
      src.attendance
  );
  const taskSuccessRate = unwrapInsightValue(
    src.taskSuccessRate ??
      src['Task Success Rate'] ??
      src.task_success_rate ??
      src.taskSuccess ??
      src['Task Success'] ??
      src.taskCompletionRate ??
      src.tasksOnTime
  );
  const repeatClientLtv = unwrapInsightValue(
    src.repeatClientLtv ??
      src['Repeat Client LTV'] ??
      src.repeat_client_ltv ??
      src.repeatLtv ??
      src.clientLtv ??
      src.ltv ??
      src.lifetimeValue
  );

  return {
    totalClients,
    totalPipeline,
    totalCollected,
    outstanding,
    totalExpenditure,
    revenueCollected: totalCollected,
    outstandingBalance: outstanding,
    companyExpenditure: totalExpenditure,
    attendanceRate,
    taskSuccessRate,
    repeatClientLtv,
  };
}

function normalizeRequisitionList(raw: unknown): RequisitionItem[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object' && raw !== null
      ? ((raw as Record<string, unknown>).requisitions ??
          (raw as Record<string, unknown>).items ??
          (raw as Record<string, unknown>).data ??
          (raw as Record<string, unknown>).list ??
          (raw as Record<string, unknown>).rows ??
          [])
      : [];

  if (!Array.isArray(arr)) return [];

  return arr
    .map((entry, idx): RequisitionItem | null => {
      if (typeof entry !== 'object' || entry === null) return null;
      const r = entry as Record<string, unknown>;
      const reqId = String(
        r.reqId ?? r.id ?? r.req_id ?? r.requestId ?? r.code ?? r.ref ?? `REQ-${idx + 1}`
      ).trim();
      const type = String(r.type ?? r.reqType ?? r.kind ?? '').trim();
      const category = String(r.category ?? r.reqCategory ?? r.expenseCategory ?? '').trim();
      const rawAmount = r.amount ?? r.total ?? r.value ?? 0;
      const amount =
        typeof rawAmount === 'number'
          ? Number.isFinite(rawAmount)
            ? rawAmount
            : 0
          : typeof rawAmount === 'string'
            ? rawAmount.trim() || 0
            : 0;
      const purpose = String(
        r.purpose ?? r.description ?? r.reason ?? r.details ?? ''
      ).trim();
      const notes = String(
        r.notes ?? r.hodNotes ?? r.hodNote ?? r.note ?? r.approvalNote ?? r.comment ?? ''
      ).trim();
      const status = String(r.status ?? r.state ?? 'Pending').trim() || 'Pending';
      const requestedBy = String(
        r.requestedBy ?? r.staffName ?? r.requester ?? r.name ?? r.who ?? r.createdBy ?? ''
      ).trim();
      const dept = String(r.dept ?? r.sdept ?? r.department ?? '').trim();
      const location = String(r.location ?? r.branch ?? r.outlet ?? '').trim();
      const createdAt = String(
        r.createdAt ?? r.date ?? r.submittedAt ?? r.timestamp ?? ''
      ).trim();

      return {
        id: String(r.id ?? reqId),
        reqId,
        type: type || 'Requisition',
        category,
        amount,
        purpose,
        notes: notes || undefined,
        status,
        requestedBy: requestedBy || undefined,
        dept: dept || undefined,
        location: location || undefined,
        createdAt: createdAt || undefined,
      };
    })
    .filter((item): item is RequisitionItem => item !== null);
}

function parseCrmNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = Number(val.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(cleaned) && val.trim() !== '' ? cleaned : 0;
  }
  return 0;
}

function looksLikeHeaderArray(row: unknown[]): boolean {
  if (row.length === 0) return false;
  const headerTokens = new Set([
    'id',
    'activityid',
    'clientid',
    'clientname',
    'client',
    'name',
    'date',
    'createdat',
    'timestamp',
    'time',
    'loggedat',
    'staff',
    'staffname',
    'loggedby',
    'agent',
    'agentname',
    'type',
    'activitytype',
    'notes',
    'note',
    'details',
    'summary',
    'description',
    'phone',
    'email',
    'status',
    'amount',
    'location',
    'branch',
    'outlet',
    'pharmacyname',
    'pharmacy',
    'contactperson',
    'state',
    'creditterms',
    'salesrep',
    'age',
    'condition',
    'nextappointment',
    'sku',
    'productname',
    'quantity',
    'reorderlevel',
  ]);
  let matches = 0;
  for (const cell of row) {
    if (typeof cell !== 'string') continue;
    const norm = cell.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (headerTokens.has(norm)) matches += 1;
  }
  return matches >= 2;
}

function parseActivityTimestampMs(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    return trimmed.length === 10 ? num * 1000 : num;
  }
  return Date.parse(trimmed);
}

function normalizeCrmActivityItem(entry: unknown, idx: number): CrmActivityItem | null {
  if (typeof entry !== 'object' || entry === null) return null;
  if (Array.isArray(entry)) {
    if (looksLikeHeaderArray(entry)) return null;
    const cells = entry.map((v) => (v == null ? '' : String(v).trim()));
    if (!cells.some(Boolean)) return null;
    if (cells.length >= 4) {
      return {
        id: `act-${idx}`,
        createdAt: cells[0] || '',
        loggedBy: cells[1] || undefined,
        type: cells[2] || 'Call',
        notes: cells.slice(3).filter(Boolean).join(' · '),
      };
    }
    return {
      id: `act-${idx}`,
      type: 'Call',
      notes: cells.filter(Boolean).join(' · '),
      createdAt: '',
    };
  }
  const a = entry as Record<string, unknown>;
  const rawType = getRecordString(
    a,
    [
      'type',
      'Type',
      'activityType',
      'Activity Type',
      'activity_type',
      'activity',
      'Activity',
      'kind',
      'channel',
      'interactionType',
      'method',
    ],
    ['type', 'activitytype', 'activity', 'kind', 'channel', 'interactiontype', 'method']
  );
  const notes = getRecordString(
    a,
    [
      'notes',
      'Notes',
      'note',
      'Note',
      'summary',
      'Summary',
      'details',
      'Details',
      'description',
      'Description',
      'comment',
      'Comment',
      'comments',
      'message',
      'msg',
      'remark',
      'remarks',
    ],
    [
      'notes',
      'note',
      'summary',
      'details',
      'description',
      'comment',
      'comments',
      'message',
      'msg',
      'remark',
      'remarks',
    ]
  );
  const createdAt = getRecordString(
    a,
    [
      'createdAt',
      'Created At',
      'created_at',
      'date',
      'Date',
      'activityDate',
      'Activity Date',
      'timestamp',
      'Timestamp',
      'time',
      'Time',
      'loggedAt',
      'Logged At',
      'when',
    ],
    ['createdat', 'date', 'activitydate', 'timestamp', 'time', 'loggedat', 'when']
  );
  const clientId = getRecordString(
    a,
    ['clientId', 'Client ID', 'client_id', 'cid', 'leadId', 'Lead ID'],
    ['clientid', 'cid', 'leadid']
  );
  const clientName = getRecordString(
    a,
    ['clientName', 'Client Name', 'client_name', 'name', 'client'],
    ['clientname', 'name', 'client']
  );
  const loggedBy = getRecordString(
    a,
    [
      'staffName',
      'Staff Name',
      'staff_name',
      'loggedBy',
      'Logged By',
      'logged_by',
      'staff',
      'Staff',
      'agentName',
      'Agent Name',
      'agent',
      'Agent',
      'author',
      'user',
      'userName',
      'createdBy',
      'Created By',
      'by',
    ],
    [
      'staffname',
      'loggedby',
      'staff',
      'agentname',
      'agent',
      'author',
      'user',
      'username',
      'createdby',
      'by',
    ]
  );

  if (!notes && !createdAt && !rawType && !loggedBy) return null;
  const type = rawType || 'Call';
  return {
    id:
      getRecordString(a, ['id', 'ID', 'activityId', 'Activity ID'], ['id', 'activityid']) ||
      `act-${idx}`,
    clientId: clientId || undefined,
    clientName: clientName || undefined,
    type,
    notes,
    createdAt,
    loggedBy: loggedBy || undefined,
  };
}

function rowsToObjectsIf2D(arr: unknown[]): unknown[] {
  if (arr.length === 1 && Array.isArray(arr[0]) && looksLikeHeaderArray(arr[0])) {
    return [];
  }
  if (
    arr.length >= 2 &&
    Array.isArray(arr[0]) &&
    arr[0].every(
      (h) => h === null || h === undefined || typeof h === 'string' || typeof h === 'number'
    )
  ) {
    const headers = (arr[0] as unknown[]).map((h) => (h == null ? '' : String(h).trim()));
    if (headers.some(Boolean)) {
      return arr.slice(1).map((row) => {
        if (!Array.isArray(row)) return row;
        const obj: Record<string, unknown> = {};
        headers.forEach((h, i) => {
          if (h) obj[h] = row[i];
        });
        return obj;
      });
    }
  }
  return arr;
}

function normalizeRecordKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getRecordValue(
  record: Record<string, unknown>,
  exactKeys: string[],
  normalizedKeys?: string[]
): unknown {
  for (const key of exactKeys) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      const val = record[key];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return val;
      }
    }
  }
  const targets = normalizedKeys ?? exactKeys.map(normalizeRecordKey);
  const recordEntries = Object.entries(record);
  for (const target of targets) {
    for (const [key, val] of recordEntries) {
      if (
        normalizeRecordKey(key) === target &&
        val !== undefined &&
        val !== null &&
        String(val).trim() !== ''
      ) {
        return val;
      }
    }
  }
  return undefined;
}

function getRecordString(
  record: Record<string, unknown>,
  exactKeys: string[],
  normalizedKeys?: string[]
): string {
  const val = getRecordValue(record, exactKeys, normalizedKeys);
  return val !== undefined && val !== null ? String(val).trim() : '';
}

function canonicalizeCrmStatus(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Lead';
  const lower = trimmed.toLowerCase();
  if (lower === 'client' || lower === 'clients') return 'Client';
  if (lower === 'prospect' || lower === 'prospects') return 'Prospect';
  if (lower === 'lead' || lower === 'leads') return 'Lead';
  return trimmed;
}

function normalizeCrmData(raw: unknown): {
  clients: CrmClient[];
  activities: CrmActivityItem[];
} {
  const parsedRaw = parseMaybeJson(raw);
  const outerObj =
    typeof parsedRaw === 'object' && parsedRaw !== null && !Array.isArray(parsedRaw)
      ? (parsedRaw as Record<string, unknown>)
      : null;

  const nestedDataObj =
    outerObj &&
    typeof outerObj.data === 'object' &&
    outerObj.data !== null &&
    !Array.isArray(outerObj.data)
      ? (outerObj.data as Record<string, unknown>)
      : null;

  const sourceObj = nestedDataObj ?? outerObj;

  const rawClientArr = Array.isArray(parsedRaw)
    ? parsedRaw
    : sourceObj
      ? (sourceObj.pharmacies ??
          sourceObj.clients ??
          sourceObj.crmData ??
          sourceObj.crm ??
          sourceObj.crmClients ??
          sourceObj.records ??
          sourceObj.items ??
          sourceObj.data ??
          sourceObj.rows ??
          sourceObj.list ??
          [])
      : [];

  const topActivityArr = sourceObj
    ? (sourceObj.activities ?? sourceObj.crmActivities ?? sourceObj.activityLog ?? sourceObj.logs ?? [])
    : [];

  const normalizedTopActivities: CrmActivityItem[] = Array.isArray(topActivityArr)
    ? topActivityArr
        .map((entry, idx) => normalizeCrmActivityItem(entry, idx))
        .filter((item): item is CrmActivityItem => item !== null)
    : [];

  if (!Array.isArray(rawClientArr)) {
    return { clients: [], activities: normalizedTopActivities };
  }

  const clientArr = rowsToObjectsIf2D(rawClientArr);

  const clients: CrmClient[] = clientArr
    .map((entry, idx): CrmClient | null => {
      if (typeof entry !== 'object' || entry === null) return null;
      const c = entry as Record<string, unknown>;
      const pharmacyName = getRecordString(
        c,
        [
          'Pharmacy Name',
          'pharmacyName',
          'pharmacy_name',
          'Pharmacy',
          'pharmacy',
          'Client Name',
          'clientName',
          'name',
          'fullName',
          'Name',
        ],
        ['pharmacyname', 'pharmacy', 'clientname', 'name', 'fullname', 'companyname']
      );
      const contactPerson = getRecordString(
        c,
        ['Contact Person', 'contactPerson', 'contact_person', 'Contact Name', 'contactName', 'contact'],
        ['contactperson', 'contactname', 'contact']
      );
      const name = pharmacyName || contactPerson;
      const id =
        getRecordString(
          c,
          ['id', 'ID', 'Pharmacy ID', 'pharmacyId', 'Client ID', 'clientId', 'cid', 'leadId'],
          ['id', 'pharmacyid', 'clientid', 'cid', 'leadid', 'recordid']
        ) || `crm-${idx + 1}`;
      const phone = getRecordString(
        c,
        ['Phone', 'Phone No', 'Phone Number', 'phone', 'phoneNo', 'phoneNumber', 'tel', 'mobile'],
        ['phone', 'phoneno', 'phonenumber', 'tel', 'telephone', 'mobile']
      );
      const email = getRecordString(
        c,
        ['Email', 'Email Address', 'email', 'emailAddress'],
        ['email', 'emailaddress']
      );
      const state = getRecordString(
        c,
        ['State', 'state', 'Location State'],
        ['state', 'locationstate']
      );
      const creditTerms = getRecordString(
        c,
        [
          'Credit Terms',
          'creditTerms',
          'credit_terms',
          'Terms',
          'terms',
          'Payment Terms',
          'paymentTerms',
          'Payment Type',
          'paymentType',
        ],
        ['creditterms', 'terms', 'paymentterms', 'paymenttype']
      );
      const rawLocation = getRecordString(
        c,
        ['Location', 'Branch', 'Outlet', 'location', 'branch', 'outlet'],
        ['location', 'branch', 'outlet']
      );
      const combinedProperty = [rawLocation, state, creditTerms].filter(Boolean).join(' · ');

      const totalAmount = parseCrmNumber(
        getRecordValue(
          c,
          [
            'Amount',
            'Total Amount',
            'amount',
            'totalAmount',
            'total',
            'price',
            'contractAmount',
            'dealValue',
          ],
          ['amount', 'totalamount', 'total', 'price', 'contractamount', 'dealvalue']
        ) ?? 0
      );

      if (!name && !combinedProperty && !phone && !email && totalAmount === 0) return null;

      const amountPaid = parseCrmNumber(
        getRecordValue(
          c,
          ['Amount Paid', 'Paid', 'amountPaid', 'paid', 'totalPaid'],
          ['amountpaid', 'paid', 'totalpaid']
        ) ?? 0
      );
      const rawBalance = getRecordValue(c, ['Balance', 'balance'], ['balance']);
      const balance =
        rawBalance !== undefined
          ? parseCrmNumber(rawBalance)
          : Math.max(0, totalAmount - amountPaid);

      const rawStatusPrimary = getRecordString(
        c,
        [
          'Status',
          'status',
          'Client Status',
          'clientStatus',
          'CRM Status',
          'crmStatus',
          'Lead Status',
          'leadStatus',
          'Status (Lead/Prospect/Client)',
          'Customer Status',
          'customerStatus',
          'Client Stage',
          'clientStage',
          'Pipeline Status',
          'pipelineStatus',
          'stage',
          'Stage',
        ],
        [
          'status',
          'clientstatus',
          'crmstatus',
          'leadstatus',
          'statusleadprospectclient',
          'customerstatus',
          'clientstage',
          'pipelinestatus',
          'stage',
        ]
      );
      const fallbackTypeStatus = !rawStatusPrimary
        ? getRecordString(c, ['Category', 'Client Type', 'clientType'], ['category', 'clienttype'])
        : '';
      const rawStatus =
        rawStatusPrimary ||
        (/^(lead|leads|prospect|prospects|client|clients)$/i.test(fallbackTypeStatus)
          ? fallbackTypeStatus
          : '');
      const status = canonicalizeCrmStatus(rawStatus);

      const paymentStatus = getRecordString(
        c,
        ['Payment Status', 'paymentStatus', 'payment_status', 'payStatus'],
        ['paymentstatus', 'paystatus']
      );

      const inlineActivitiesRaw = c.activities ?? c.activityLog ?? c.logs;
      const inlineActivities: CrmActivityItem[] = Array.isArray(inlineActivitiesRaw)
        ? inlineActivitiesRaw
            .map((a, aIdx) => normalizeCrmActivityItem(a, aIdx))
            .filter((a): a is CrmActivityItem => a !== null)
            .map((a) => ({
              ...a,
              clientId: a.clientId ?? id,
              clientName: a.clientName ?? (name || id),
            }))
        : [];

      const matchingTopActivities = normalizedTopActivities.filter(
        (a) =>
          (a.clientId && a.clientId === id) ||
          (a.clientName && name && a.clientName.toLowerCase() === name.toLowerCase())
      );

      const seenActivityIds = new Set<string>();
      const combinedActivities: CrmActivityItem[] = [];
      [...inlineActivities, ...matchingTopActivities].forEach((act) => {
        const dedupKey = `${act.id}|${act.type}|${act.createdAt}|${act.notes}`;
        if (!seenActivityIds.has(dedupKey)) {
          seenActivityIds.add(dedupKey);
          combinedActivities.push({
            ...act,
            clientId: act.clientId ?? id,
            clientName: act.clientName ?? (name || id),
          });
        }
      });

      combinedActivities.sort((a, b) => {
        const ta = Date.parse(a.createdAt);
        const tb = Date.parse(b.createdAt);
        if (Number.isFinite(ta) && Number.isFinite(tb)) return tb - ta;
        return 0;
      });

      const lastActivityAt =
        getRecordString(
          c,
          ['Last Activity', 'lastActivityAt', 'lastContactAt', 'lastActivityDate', 'lastActivity'],
          ['lastactivity', 'lastactivityat', 'lastcontactat', 'lastactivitydate']
        ) || (combinedActivities[0]?.createdAt ?? '');

      const address = getRecordString(
        c,
        ['Address', 'Pharmacy Address', 'Client Address', 'address', 'clientAddress'],
        ['address', 'pharmacyaddress', 'clientaddress']
      );
      const nextDueDate = getRecordString(
        c,
        ['Next Due Date', 'nextDueDate', 'dueDate', 'paymentDueDate'],
        ['nextduedate', 'duedate', 'paymentduedate']
      );
      const nextDueAmount = parseCrmNumber(
        getRecordValue(
          c,
          ['Next Due Amount', 'nextDueAmount', 'dueAmount', 'installmentAmount'],
          ['nextdueamount', 'dueamount', 'installmentamount']
        ) ?? 0
      );
      const notes = getRecordString(
        c,
        ['Notes', 'notes', 'note', 'remarks'],
        ['notes', 'note', 'remarks']
      );
      const salesRepId = getRecordString(
        c,
        ['Sales Rep ID', 'salesRepId', 'Rep ID', 'repId', 'Agent ID', 'agentId', 'Staff ID', 'staffId'],
        ['salesrepid', 'repid', 'agentid', 'staffid']
      );
      const salesRepName = getRecordString(
        c,
        [
          'Sales Rep',
          'salesRep',
          'salesRepName',
          'Sales Rep Name',
          'Rep',
          'rep',
          'Agent Name',
          'agentName',
          'agent_name',
          'Agent',
          'agent',
          'Staff Name',
          'staffName',
          'Created By',
          'createdBy',
        ],
        [
          'salesrep',
          'salesrepname',
          'rep',
          'agentname',
          'agent',
          'salesagent',
          'staffname',
          'createdby',
        ]
      );
      const createdAt = getRecordString(
        c,
        ['Created At', 'createdAt', 'dateCreated', 'loggedAt'],
        ['createdat', 'datecreated', 'loggedat']
      );

      return {
        id,
        name: name || id,
        pharmacyName: pharmacyName || name || id,
        contactPerson,
        phone,
        email,
        state,
        creditTerms,
        address: address || undefined,
        location: rawLocation || undefined,
        property: combinedProperty || undefined,
        totalAmount,
        amountPaid,
        balance,
        status,
        paymentType: creditTerms || undefined,
        paymentStatus: paymentStatus || undefined,
        nextDueDate,
        nextDueAmount,
        notes,
        salesRepId: salesRepId || undefined,
        salesRepName: salesRepName || undefined,
        agentId: salesRepId || undefined,
        agentName: salesRepName || undefined,
        lastActivityAt: lastActivityAt || undefined,
        createdAt: createdAt || undefined,
        activities: combinedActivities,
      };
    })
    .filter((item): item is CrmClient => item !== null);

  const clientActivityList = clients.flatMap((client) => client.activities);
  const allActivitiesMap = new Map<string, CrmActivityItem>();
  [...normalizedTopActivities, ...clientActivityList].forEach((act) => {
    const key = `${act.clientId ?? ''}|${act.clientName ?? ''}|${act.id}|${act.createdAt}|${act.notes}`;
    if (!allActivitiesMap.has(key)) {
      allActivitiesMap.set(key, act);
    }
  });
  const allActivities = Array.from(allActivitiesMap.values()).sort((a, b) => {
    const ta = Date.parse(a.createdAt);
    const tb = Date.parse(b.createdAt);
    if (Number.isFinite(ta) && Number.isFinite(tb)) return tb - ta;
    return 0;
  });

  return { clients, activities: allActivities };
}

function normalizePropertiesList(raw: unknown): PropertyItem[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'object' && raw !== null
      ? ((raw as Record<string, unknown>).properties ??
          (raw as Record<string, unknown>).data ??
          (raw as Record<string, unknown>).items ??
          (raw as Record<string, unknown>).rows ??
          (raw as Record<string, unknown>).list ??
          [])
      : [];

  if (!Array.isArray(arr)) return [];

  return arr
    .map((entry, idx): PropertyItem | null => {
      if (typeof entry !== 'object' || entry === null) return null;
      const p = entry as Record<string, unknown>;
      const property = String(
        p.property ??
          p.Property ??
          p.propertyName ??
          p.name ??
          p.estate ??
          p.project ??
          ''
      ).trim();
      const title = String(
        p.title ?? p.Title ?? p.docTitle ?? p.landTitle ?? p.documentTitle ?? ''
      ).trim();
      const fileNumber = String(
        p.fileNumber ??
          p['File Number'] ??
          p.fileNo ??
          p.file_number ??
          p.file ??
          p.ref ??
          ''
      ).trim();
      const transactionStatus = String(
        p.transactionStatus ??
          p['Transaction Status'] ??
          p.status ??
          p.txStatus ??
          p.transaction_status ??
          p.state ??
          ''
      ).trim();
      const remark = String(
        p.remark ?? p.Remark ?? p.remarks ?? p.notes ?? p.note ?? p.comment ?? ''
      ).trim();

      if (!property && !title && !fileNumber && !transactionStatus && !remark) {
        return null;
      }

      return {
        id: String(p.id ?? fileNumber ?? `prop-${idx + 1}`),
        property,
        title,
        fileNumber,
        transactionStatus,
        remark,
      };
    })
    .filter((item): item is PropertyItem => item !== null);
}

function normalizeSkincareRecords(raw: unknown): SkincareRecord[] {
  const parsedRaw = parseMaybeJson(raw);
  const obj =
    typeof parsedRaw === 'object' && parsedRaw !== null && !Array.isArray(parsedRaw)
      ? (parsedRaw as Record<string, unknown>)
      : null;
  const nestedData =
    obj && typeof obj.data === 'object' && obj.data !== null && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : null;
  const src = nestedData ?? obj;
  const rawArr = Array.isArray(parsedRaw)
    ? parsedRaw
    : src
      ? (src.records ??
          src.clients ??
          src.skincare ??
          src.skincareData ??
          src.data ??
          src.items ??
          src.rows ??
          src.list ??
          [])
      : [];

  if (!Array.isArray(rawArr)) return [];
  const rows = rowsToObjectsIf2D(rawArr);

  return rows
    .map((entry, idx): SkincareRecord | null => {
      if (typeof entry !== 'object' || entry === null) return null;
      const s = entry as Record<string, unknown>;
      const clientName = getRecordString(
        s,
        ['Client Name', 'clientName', 'client_name', 'name', 'Name', 'patientName'],
        ['clientname', 'name', 'patientname']
      );
      const condition = getRecordString(
        s,
        ['Condition', 'condition', 'Skin Condition', 'skinCondition', 'diagnosis', 'issue'],
        ['condition', 'skincondition', 'diagnosis', 'issue']
      );
      const nextAppointment = getRecordString(
        s,
        [
          'Next Appointment',
          'nextAppointment',
          'next_appointment',
          'appointmentDate',
          'Appointment Date',
          'appointment',
          'nextVisit',
        ],
        ['nextappointment', 'appointmentdate', 'appointment', 'nextvisit']
      );
      const rawAge = getRecordValue(s, ['Age', 'age'], ['age']);
      const age =
        rawAge !== undefined && rawAge !== null && String(rawAge).trim() !== ''
          ? String(rawAge).trim()
          : '';
      const location = getRecordString(
        s,
        ['Location', 'Branch', 'Outlet', 'location', 'branch', 'outlet'],
        ['location', 'branch', 'outlet']
      );
      const phone = getRecordString(
        s,
        ['Phone', 'Phone No', 'phone', 'phoneNo', 'tel'],
        ['phone', 'phoneno', 'tel']
      );
      const notes = getRecordString(s, ['Notes', 'notes', 'note', 'remarks'], ['notes', 'note', 'remarks']);
      const createdAt = getRecordString(
        s,
        ['Created At', 'createdAt', 'dateCreated'],
        ['createdat', 'datecreated']
      );
      if (!clientName && !condition && !nextAppointment) return null;
      return {
        id:
          getRecordString(s, ['id', 'ID', 'recordId', 'clientId'], ['id', 'recordid', 'clientid']) ||
          `skin-${idx + 1}`,
        clientName: clientName || `Client ${idx + 1}`,
        age: age || '--',
        condition: condition || 'General consultation',
        nextAppointment: nextAppointment || 'Unscheduled',
        location: location || undefined,
        phone: phone || undefined,
        notes: notes || undefined,
        createdAt: createdAt || undefined,
      };
    })
    .filter((item): item is SkincareRecord => item !== null);
}

function normalizeInventoryList(raw: unknown): InventoryItem[] {
  const parsedRaw = parseMaybeJson(raw);
  const obj =
    typeof parsedRaw === 'object' && parsedRaw !== null && !Array.isArray(parsedRaw)
      ? (parsedRaw as Record<string, unknown>)
      : null;
  const nestedData =
    obj && typeof obj.data === 'object' && obj.data !== null && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : null;
  const src = nestedData ?? obj;
  const rawArr = Array.isArray(parsedRaw)
    ? parsedRaw
    : src
      ? (src.inventory ??
          src.items ??
          src.products ??
          src.stock ??
          src.records ??
          src.data ??
          src.rows ??
          src.list ??
          [])
      : [];

  if (!Array.isArray(rawArr)) return [];
  const rows = rowsToObjectsIf2D(rawArr);

  return rows
    .map((entry, idx): InventoryItem | null => {
      if (typeof entry !== 'object' || entry === null) return null;
      const item = entry as Record<string, unknown>;
      const sku = getRecordString(
        item,
        ['SKU', 'sku', 'Item Code', 'itemCode', 'code', 'productCode'],
        ['sku', 'itemcode', 'code', 'productcode']
      );
      const productName = getRecordString(
        item,
        ['Product Name', 'productName', 'product_name', 'Product', 'product', 'name', 'Name', 'itemName'],
        ['productname', 'product', 'name', 'itemname']
      );
      if (!sku && !productName) return null;

      const rawQty = getRecordValue(
        item,
        ['Quantity', 'quantity', 'Qty', 'qty', 'Stock', 'stock', 'inStock', 'onHand'],
        ['quantity', 'qty', 'stock', 'instock', 'onhand']
      );
      const quantity = parseCrmNumber(rawQty ?? 0);

      const rawReorder = getRecordValue(
        item,
        ['Reorder Level', 'reorderLevel', 'reorder_level', 'reorder', 'minStock', 'minLevel'],
        ['reorderlevel', 'reorder', 'minstock', 'minlevel']
      );
      const reorderLevel = rawReorder !== undefined ? parseCrmNumber(rawReorder) : 0;

      const location = getRecordString(
        item,
        ['Location', 'Branch', 'Outlet', 'location', 'branch', 'outlet', 'warehouse'],
        ['location', 'branch', 'outlet', 'warehouse']
      );
      const category = getRecordString(
        item,
        ['Category', 'category', 'type'],
        ['category', 'type']
      );
      const unit = getRecordString(item, ['Unit', 'unit', 'uom'], ['unit', 'uom']);
      const updatedAt = getRecordString(
        item,
        ['Updated At', 'updatedAt', 'lastUpdated'],
        ['updatedat', 'lastupdated']
      );

      return {
        id:
          getRecordString(item, ['id', 'ID', 'itemId'], ['id', 'itemid']) ||
          sku ||
          `inv-${idx + 1}`,
        sku: sku || `SKU-${idx + 1}`,
        productName: productName || sku || `Product ${idx + 1}`,
        quantity,
        reorderLevel,
        location: location || 'Jabi HQ',
        category: category || undefined,
        unit: unit || undefined,
        updatedAt: updatedAt || undefined,
      };
    })
    .filter((item): item is InventoryItem => item !== null);
}

function readDeskKeyFromSearch(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const direct = (params.get('k') ?? '').trim();
    if (direct) return direct;
    const hash = window.location.hash || '';
    const qIndex = hash.indexOf('?');
    if (qIndex !== -1) {
      const hashParams = new URLSearchParams(hash.slice(qIndex + 1));
      return (hashParams.get('k') ?? '').trim();
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeNotificationLink(rawLink: unknown): string | undefined {
  if (typeof rawLink !== 'string') return undefined;
  const trimmed = rawLink.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }
  return undefined;
}

function normalizePollAlertsResponse(raw: unknown): {
  n: number;
  alerts: HubNotification[];
} {
  const parsed = parseMaybeJson(raw);
  if (typeof parsed !== 'object' || parsed === null) {
    return { n: 0, alerts: [] };
  }

  const obj = Array.isArray(parsed) ? null : (parsed as Record<string, unknown>);
  if (obj && (obj.ok === false || obj.success === false || obj.error)) {
    return { n: 0, alerts: [] };
  }

  const nestedData =
    obj && typeof obj.data === 'object' && obj.data !== null && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : null;
  const src = nestedData ?? obj;

  const rawList = Array.isArray(parsed)
    ? parsed
    : src
      ? (src.alerts ??
          src.notifications ??
          src.items ??
          src.list ??
          src.rows ??
          src.data ??
          [])
      : [];

  const alertsArr = Array.isArray(rawList) ? rawList : [];
  const rawCount = src ? (src.n ?? src.count ?? src.unread ?? src.total ?? alertsArr.length) : alertsArr.length;
  const parsedCount =
    typeof rawCount === 'number'
      ? Number.isFinite(rawCount)
        ? rawCount
        : 0
      : Number(String(rawCount ?? '0').replace(/[^\d.-]/g, '')) || 0;

  const normalizedAlerts: HubNotification[] = alertsArr
    .map((entry, idx): HubNotification | null => {
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (!text) return null;
        return {
          id: `alert-${idx}-${text.slice(0, 24)}`,
          title: 'Notification',
          msg: text,
          read: false,
        };
      }
      if (typeof entry !== 'object' || entry === null) return null;
      const a = entry as Record<string, unknown>;
      const title =
        getRecordString(
          a,
          ['title', 'Title', 'subject', 'Subject', 'heading', 'Heading', 'type', 'Type'],
          ['title', 'subject', 'heading', 'type']
        ) || 'Notification';
      const msg = getRecordString(
        a,
        ['msg', 'Msg', 'message', 'Message', 'body', 'Body', 'text', 'Text', 'details', 'summary'],
        ['msg', 'message', 'body', 'text', 'details', 'summary']
      );
      const link = sanitizeNotificationLink(
        getRecordValue(
          a,
          ['link', 'Link', 'url', 'URL', 'href', 'Href'],
          ['link', 'url', 'href']
        )
      );
      const createdAt = getRecordString(
        a,
        ['createdAt', 'time', 'Time', 'timestamp', 'Timestamp', 'date', 'Date', 'when'],
        ['createdat', 'time', 'timestamp', 'date', 'when']
      );
      const explicitId = getRecordString(
        a,
        ['id', 'ID', 'alertId', 'Alert ID', 'notificationId'],
        ['id', 'alertid', 'notificationid']
      );
      if (!title && !msg) return null;
      return {
        id: explicitId || `alert-${idx}-${title}-${msg.slice(0, 24)}-${createdAt}`,
        title,
        msg,
        link,
        createdAt: createdAt || undefined,
        read: Boolean(a.read ?? a.seen),
      };
    })
    .filter((item): item is HubNotification => item !== null);

  if (parsedCount > 0 && normalizedAlerts.length === 0) {
    normalizedAlerts.push({
      id: `alert-summary-${Date.now()}`,
      title: 'New notification',
      msg: `You have ${parsedCount} unread ${parsedCount === 1 ? 'notification' : 'notifications'}.`,
      read: false,
    });
  }

  return {
    n: Math.max(0, parsedCount),
    alerts: normalizedAlerts,
  };
}

interface HubContextValue {
  deskKey: string;
  isKioskMode: boolean;
  staffList: StaffOption[];
  isLoadingStaff: boolean;
  staffError: string | null;
  session: UserSession | null;
  isUnlocking: boolean;
  authError: string | null;
  state: HubState;
  isLoading: boolean;
  isSyncing: boolean;
  errorMessage: string | null;
  activeSheet: ActiveSheet;
  toastMessage: string | null;
  toastTone: 'default' | 'success';
  notifications: HubNotification[];
  unreadAlertCount: number;
  activeAlertToast: HubNotification | null;
  kioskSuccess: string | null;
  businessInsights: BusinessInsights | null;
  isLoadingBusinessInsights: boolean;
  businessInsightsError: string | null;
  requisitions: RequisitionItem[];
  isLoadingRequisitions: boolean;
  requisitionsError: string | null;
  isSubmittingRequisition: boolean;
  decidingReqId: string | null;
  crmClients: CrmClient[];
  crmActivities: CrmActivityItem[];
  clientActivitiesById: Record<string, CrmActivityItem[]>;
  isLoadingClientActivities: boolean;
  clientActivitiesError: string | null;
  isLoadingCrm: boolean;
  crmError: string | null;
  isSavingCrm: boolean;
  properties: PropertyItem[];
  isLoadingProperties: boolean;
  propertiesError: string | null;
  skincareRecords: SkincareRecord[];
  isLoadingSkincare: boolean;
  skincareError: string | null;
  isSavingSkincare: boolean;
  inventoryItems: InventoryItem[];
  isLoadingInventory: boolean;
  inventoryError: string | null;
  selectedLocation: BranchLocationFilter;
  setSelectedLocation: (loc: BranchLocationFilter) => void;
  uploadedTaskDocs: UploadedDocument[];
  loadStaff: () => Promise<void>;
  pollAlertsNow: () => Promise<void>;
  markAlertsSeen: () => Promise<void>;
  dismissAlertToast: () => void;
  clearUnreadBadge: () => void;
  loadBusinessInsights: () => Promise<void>;
  loadRequisitions: (force?: boolean) => Promise<void>;
  createRequisition: (
    type: RequisitionType,
    category: RequisitionCategory,
    amount: number,
    purpose: string,
    notes?: string,
    reqDate?: string
  ) => Promise<boolean>;
  decideRequisition: (
    reqId: string,
    decision: 'approve' | 'reject',
    note?: string
  ) => Promise<void>;
  loadCrmClients: () => Promise<void>;
  loadClientActivities: (clientId: string) => Promise<CrmActivityItem[]>;
  createCrmClient: (payload: CrmCreatePayload) => Promise<boolean>;
  logCrmPayment: (payload: CrmPaymentPayload) => Promise<boolean>;
  logCrmActivity: (payload: CrmActivityPayload) => Promise<boolean>;
  loadProperties: (force?: boolean) => Promise<void>;
  loadSkincareData: (force?: boolean) => Promise<void>;
  createSkincareRecord: (payload: CreateSkincarePayload) => Promise<boolean>;
  loadInventory: (force?: boolean) => Promise<void>;
  uploadDocument: (file: File, target?: 'requisition' | 'task') => Promise<UploadedDocument>;
  login: (staffId: string, pin: string) => Promise<void>;
  logout: () => void;
  setActiveTab: (tab: NavTab) => void;
  setWorkFilter: (filter: WorkFilter) => void;
  setDigestPersona: (persona: 'Staff' | 'HOD') => void;
  openSheet: (sheet: ActiveSheet) => void;
  closeSheet: () => void;
  clearToast: () => void;
  clearKioskFeedback: () => void;
  refreshHubState: (silent?: boolean) => Promise<void>;
  kioskSignIn: (staffId: string, pin: string) => Promise<boolean>;
  kioskSignOut: (staffId: string, pin: string) => Promise<boolean>;
  departForOutdoorVisit: () => Promise<void>;
  returnFromOutdoorVisit: () => Promise<void>;
  acknowledgeHandbook: (policyId?: string) => Promise<void>;
  submitOutdoorReport: (payload: { location: string; summary: string; outcome: string }) => Promise<void>;
  submitApprovalRequest: (payload: {
    kind: 'late' | 'leave';
    dateLabel: string;
    endDate: string;
    reason: string;
  }) => Promise<boolean>;
  submitOutdoorRequest: (payload: {
    destination: string;
    purpose: string;
    date: string;
    ofd: boolean;
  }) => Promise<boolean>;
  addLead: (payload: {
    contactName: string;
    organization: string;
    phone: string;
    interest: string;
  }) => Promise<void>;
  decideApproval: (
    requestId: string,
    decision: 'approved' | 'declined',
    note?: string
  ) => Promise<boolean>;
  updateTask: (payload: {
    tid: string;
    note?: string;
    newStatus?: TaskStatus;
    done?: boolean;
    rw?: string;
    rr?: string;
    rn?: string;
    assignee?: string;
  }) => Promise<boolean>;
  addTaskComment: (taskId: string, commentText: string) => Promise<boolean>;
  createTask: (payload: CreateTaskSafePayload) => Promise<boolean>;
  openTaskOnBoard: (taskId: string) => void;
}

const HubContext = createContext<HubContextValue | null>(null);

export const HubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deskKey, setDeskKey] = useState<string>(() => readDeskKeyFromSearch());
  const [isKioskMode, setIsKioskMode] = useState<boolean>(false);

  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [isLoadingStaff, setIsLoadingStaff] = useState<boolean>(true);
  const [staffError, setStaffError] = useState<string | null>(null);

  const [session, setSession] = useState<UserSession | null>(null);
  const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [state, setState] = useState<HubState>(EMPTY_STATE);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>({ type: 'none' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'default' | 'success'>('default');
  const [notifications, setNotifications] = useState<HubNotification[]>([]);
  const [unreadAlertCount, setUnreadAlertCount] = useState<number>(0);
  const [activeAlertToast, setActiveAlertToast] = useState<HubNotification | null>(null);
  const seenAlertKeysRef = useRef<Set<string>>(new Set());
  const markingAlertsSeenRef = useRef<boolean>(false);
  const hasLoadedCrmRef = useRef<boolean>(false);
  const hasLoadedBusinessInsightsRef = useRef<boolean>(false);
  const hasLoadedRequisitionsRef = useRef<boolean>(false);
  const hasLoadedPropertiesRef = useRef<boolean>(false);
  const hasLoadedSkincareRef = useRef<boolean>(false);
  const hasLoadedInventoryRef = useRef<boolean>(false);
  const [selectedLocation, setSelectedLocation] = useState<BranchLocationFilter>('All Branches');
  const [kioskSuccess, setKioskSuccess] = useState<string | null>(null);
  const [businessInsights, setBusinessInsights] = useState<BusinessInsights | null>(null);
  const [isLoadingBusinessInsights, setIsLoadingBusinessInsights] = useState<boolean>(false);
  const [businessInsightsError, setBusinessInsightsError] = useState<string | null>(null);
  const [requisitions, setRequisitions] = useState<RequisitionItem[]>([]);
  const [isLoadingRequisitions, setIsLoadingRequisitions] = useState<boolean>(false);
  const [requisitionsError, setRequisitionsError] = useState<string | null>(null);
  const [isSubmittingRequisition, setIsSubmittingRequisition] = useState<boolean>(false);
  const [decidingReqId, setDecidingReqId] = useState<string | null>(null);
  const [crmClients, setCrmClients] = useState<CrmClient[]>([]);
  const [crmActivities, setCrmActivities] = useState<CrmActivityItem[]>([]);
  const [clientActivitiesById, setClientActivitiesById] = useState<
    Record<string, CrmActivityItem[]>
  >({});
  const [isLoadingClientActivities, setIsLoadingClientActivities] = useState<boolean>(false);
  const [clientActivitiesError, setClientActivitiesError] = useState<string | null>(null);
  const [isLoadingCrm, setIsLoadingCrm] = useState<boolean>(false);
  const [crmError, setCrmError] = useState<string | null>(null);
  const [isSavingCrm, setIsSavingCrm] = useState<boolean>(false);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [isLoadingProperties, setIsLoadingProperties] = useState<boolean>(false);
  const [propertiesError, setPropertiesError] = useState<string | null>(null);
  const [skincareRecords, setSkincareRecords] = useState<SkincareRecord[]>([]);
  const [isLoadingSkincare, setIsLoadingSkincare] = useState<boolean>(false);
  const [skincareError, setSkincareError] = useState<string | null>(null);
  const [isSavingSkincare, setIsSavingSkincare] = useState<boolean>(false);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [isLoadingInventory, setIsLoadingInventory] = useState<boolean>(false);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [uploadedTaskDocs, setUploadedTaskDocs] = useState<UploadedDocument[]>([]);

  const showToast = useCallback((message: string, tone: 'default' | 'success' = 'default') => {
    setToastTone(tone);
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!activeAlertToast) return;
    const timer = window.setTimeout(() => setActiveAlertToast(null), 9000);
    return () => window.clearTimeout(timer);
  }, [activeAlertToast]);

  useEffect(() => {
    if (!kioskSuccess) return;
    const timer = window.setTimeout(() => setKioskSuccess(null), 4000);
    return () => window.clearTimeout(timer);
  }, [kioskSuccess]);

  useEffect(() => {
    if (!deskKey) {
      setIsKioskMode(false);
      return;
    }
    let cancelled = false;
    callGasApi<unknown>('deskInfo', { deskKey, key: deskKey })
      .then((res) => {
        if (cancelled) return;
        const ok =
          typeof res === 'object' &&
          res !== null &&
          (res as Record<string, unknown>).ok === true;
        setIsKioskMode(ok);
      })
      .catch(() => {
        if (!cancelled) {
          setIsKioskMode(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deskKey]);

  const loadStaff = useCallback(async () => {
    setIsLoadingStaff(true);
    setStaffError(null);
    try {
      const rawStaff = await callGasApi<unknown>('getStaff');
      setStaffList(normalizeStaffList(rawStaff));
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : 'Unable to load staff list from backend.'
      );
    } finally {
      setIsLoadingStaff(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const mergeServerData = useCallback((raw: unknown, applyDefaultTab = false) => {
    setState((prev) => {
      const normalized = normalizeBoardData(raw, prev.me);
      const nextMe = normalized.me ?? prev.me;
      const roleTier = getUserRoleTier(nextMe);
      const isNonStaffRole = nextMe.role.trim().toLowerCase() !== 'staff';
      const canViewApprovals =
        roleTier !== 'staff' && isSupervisorOrManagement(nextMe);
      const nextTab = applyDefaultTab
        ? 'home'
        : !canViewApprovals && prev.activeTab === 'approvals'
          ? 'home'
          : prev.activeTab;
      const nextWorkFilter = applyDefaultTab
        ? roleTier === 'staff'
          ? 'mine'
          : 'open'
        : prev.workFilter;
      const nextDigest = applyDefaultTab
        ? canViewApprovals
          ? 'HOD'
          : 'Staff'
        : prev.digestPersona;

      return {
        ...prev,
        ...normalized,
        me: nextMe,
        activeTab: nextTab,
        workFilter: nextWorkFilter,
        digestPersona: nextDigest,
        outdoorVisit:
          normalized.outdoorVisit !== undefined ? normalized.outdoorVisit : prev.outdoorVisit,
        policies: normalized.policies ?? prev.policies,
        inbox: normalized.inbox ?? prev.inbox,
        teamToday: normalized.teamToday ?? prev.teamToday,
        metrics: normalized.metrics ?? prev.metrics,
        tasks: normalized.tasks ?? prev.tasks,
        teamRoster: normalized.teamRoster !== undefined ? normalized.teamRoster : prev.teamRoster,
        leads: normalized.leads ?? prev.leads,
        myItems: normalized.myItems !== undefined ? normalized.myItems : prev.myItems,
      };
    });
  }, []);

  const fetchBoard = useCallback(
    async (id: string, pin: string, applyDefaultTab = false, silent = false) => {
      if (silent) {
        setIsSyncing(true);
      } else {
        setIsLoading(true);
        setErrorMessage(null);
      }
      try {
        const rawRes = await callGasApi<unknown>('boardOpen', { id, pin });
        const boardRaw = parseMaybeJson(rawRes);
        if (
          typeof boardRaw === 'object' &&
          boardRaw !== null &&
          ((boardRaw as Record<string, unknown>).ok === false ||
            (boardRaw as Record<string, unknown>).error)
        ) {
          const errObj = boardRaw as Record<string, unknown>;
          throw new Error(String(errObj.error ?? errObj.message ?? 'Unable to open board.'));
        }
        mergeServerData(boardRaw, applyDefaultTab);
        if (!hasLoadedCrmRef.current && typeof boardRaw === 'object' && boardRaw !== null) {
          const outer = boardRaw as Record<string, unknown>;
          const inner =
            typeof outer.data === 'object' && outer.data !== null && !Array.isArray(outer.data)
              ? (outer.data as Record<string, unknown>)
              : typeof outer.board === 'object' && outer.board !== null && !Array.isArray(outer.board)
                ? (outer.board as Record<string, unknown>)
                : outer;
          if (
            Array.isArray(inner.crm) ||
            Array.isArray(inner.crmClients) ||
            Array.isArray(inner.clients)
          ) {
            const parsedCrm = normalizeCrmData({
              clients: inner.crm ?? inner.crmClients ?? inner.clients,
              activities: inner.crmActivities ?? inner.activities ?? [],
            });
            setCrmClients(parsedCrm.clients);
            setCrmActivities(parsedCrm.activities);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load dashboard via boardOpen.';
        if (silent) {
          showToast(msg);
        } else {
          setErrorMessage(msg);
        }
      } finally {
        if (silent) {
          setIsSyncing(false);
        } else {
          setIsLoading(false);
        }
      }
    },
    [mergeServerData, showToast]
  );

  const fetchBusinessInsights = useCallback(async (id: string, pin: string) => {
    setIsLoadingBusinessInsights(true);
    setBusinessInsightsError(null);
    try {
      const res = await callGasApi<unknown>('getBusinessInsights', { id, pin });
      const parsedRes = parseMaybeJson(res);
      if (
        typeof parsedRes === 'object' &&
        parsedRes !== null &&
        ((parsedRes as Record<string, unknown>).ok === false ||
          (parsedRes as Record<string, unknown>).error)
      ) {
        const errObj = parsedRes as Record<string, unknown>;
        throw new Error(
          String(errObj.error ?? errObj.message ?? 'Unable to load business insights.')
        );
      }
      hasLoadedBusinessInsightsRef.current = true;
      setBusinessInsights(normalizeBusinessInsights(parsedRes));
    } catch (err) {
      setBusinessInsightsError(
        err instanceof Error ? err.message : 'Unable to load business insights.'
      );
    } finally {
      setIsLoadingBusinessInsights(false);
    }
  }, []);

  const fetchCrmData = useCallback(async (id: string, pin: string) => {
    setIsLoadingCrm(true);
    setCrmError(null);
    try {
      const res = await callGasApi<unknown>('getCrmData', { id, pin });
      const parsedRes = parseMaybeJson(res);
      if (
        typeof parsedRes === 'object' &&
        parsedRes !== null &&
        !Array.isArray(parsedRes) &&
        ((parsedRes as Record<string, unknown>).ok === false ||
          (parsedRes as Record<string, unknown>).error)
      ) {
        const errObj = parsedRes as Record<string, unknown>;
        throw new Error(String(errObj.error ?? errObj.message ?? 'Unable to load CRM clients.'));
      }
      const parsed = normalizeCrmData(parsedRes);
      hasLoadedCrmRef.current = true;
      setCrmClients(parsed.clients);
      setCrmActivities(parsed.activities);
    } catch (err) {
      setCrmError(err instanceof Error ? err.message : 'Unable to load CRM data.');
    } finally {
      setIsLoadingCrm(false);
    }
  }, []);

  const login = useCallback(
    async (staffId: string, pin: string) => {
      setIsUnlocking(true);
      setAuthError(null);
      try {
        const unlockRes = await callGasApi<unknown>('unlock', { id: staffId, pin });
        if (unlockRes === false || unlockRes === null) {
          throw new Error('Invalid PIN. Please try again.');
        }
        if (typeof unlockRes === 'object') {
          const obj = unlockRes as Record<string, unknown>;
          if (obj.ok === false || obj.success === false || obj.unlocked === false || obj.error) {
            throw new Error(String(obj.error ?? obj.message ?? 'Invalid PIN. Please try again.'));
          }
        }

        const staffMatch = staffList.find((s) => s.id === staffId);
        const unlockObj =
          typeof unlockRes === 'object' && unlockRes !== null
            ? (unlockRes as Record<string, unknown>)
            : {};
        const unlockUser =
          typeof unlockObj.me === 'object' && unlockObj.me !== null
            ? (unlockObj.me as Record<string, unknown>)
            : typeof unlockObj.user === 'object' && unlockObj.user !== null
              ? (unlockObj.user as Record<string, unknown>)
              : typeof unlockObj.staff === 'object' && unlockObj.staff !== null
                ? (unlockObj.staff as Record<string, unknown>)
                : unlockObj;

        const name = String(unlockUser.name ?? staffMatch?.name ?? staffId).trim();
        const role = String(unlockUser.role ?? staffMatch?.role ?? 'Staff').trim();
        const dept = String(
          unlockUser.dept ?? unlockUser.sdept ?? unlockUser.department ?? staffMatch?.dept ?? ''
        ).trim();
        const sdept = String(
          unlockUser.sdept ?? unlockUser.dept ?? unlockUser.department ?? dept
        ).trim();
        const isHod =
          typeof unlockUser.isHod === 'boolean'
            ? unlockUser.isHod
            : /\bhod\b|head of/i.test(role);

        const initialMe: UserProfile = {
          id: String(unlockUser.id ?? staffId).trim(),
          name,
          firstName: name.split(/\s+/)[0] || name,
          role,
          dept,
          sdept,
          isHod,
        };
        const initialRoleTier = getUserRoleTier(initialMe);

        setSession({ id: staffId, pin });
        setState({
          ...EMPTY_STATE,
          dateLabel: formatTodayLabel(),
          me: initialMe,
          activeTab: 'home',
          workFilter: initialRoleTier === 'staff' ? 'mine' : 'open',
          digestPersona: isHod ? 'HOD' : 'Staff',
        });

        await fetchBoard(staffId, pin, true);
        void fetchCrmData(staffId, pin);
        void fetchBusinessInsights(staffId, pin);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to unlock account.');
      } finally {
        setIsUnlocking(false);
      }
    },
    [staffList, fetchBoard, fetchCrmData, fetchBusinessInsights]
  );

  const logout = useCallback(() => {
    setSession(null);
    setState(EMPTY_STATE);
    setAuthError(null);
    setErrorMessage(null);
    setNotifications([]);
    setUnreadAlertCount(0);
    setActiveAlertToast(null);
    seenAlertKeysRef.current.clear();
    markingAlertsSeenRef.current = false;
    hasLoadedCrmRef.current = false;
    hasLoadedBusinessInsightsRef.current = false;
    hasLoadedRequisitionsRef.current = false;
    hasLoadedPropertiesRef.current = false;
    hasLoadedSkincareRef.current = false;
    hasLoadedInventoryRef.current = false;
    setSelectedLocation('All Branches');
    setBusinessInsights(null);
    setIsLoadingBusinessInsights(false);
    setBusinessInsightsError(null);
    setRequisitions([]);
    setIsLoadingRequisitions(false);
    setRequisitionsError(null);
    setIsSubmittingRequisition(false);
    setDecidingReqId(null);
    setCrmClients([]);
    setCrmActivities([]);
    setClientActivitiesById({});
    setIsLoadingClientActivities(false);
    setClientActivitiesError(null);
    setIsLoadingCrm(false);
    setCrmError(null);
    setIsSavingCrm(false);
    setProperties([]);
    setIsLoadingProperties(false);
    setPropertiesError(null);
    setSkincareRecords([]);
    setIsLoadingSkincare(false);
    setSkincareError(null);
    setIsSavingSkincare(false);
    setInventoryItems([]);
    setIsLoadingInventory(false);
    setInventoryError(null);
    setUploadedTaskDocs([]);
    setActiveSheet({ type: 'none' });
  }, []);

  const markAlertsSeen = useCallback(async () => {
    if (!session || markingAlertsSeenRef.current) return;
    markingAlertsSeenRef.current = true;
    try {
      await callGasApi<unknown>('alertsSeen', { id: session.id, pin: session.pin });
    } catch {
      // Ignore transient poll ack failure; next interaction or poll can retry
    } finally {
      markingAlertsSeenRef.current = false;
    }
  }, [session]);

  const dismissAlertToast = useCallback(() => {
    setActiveAlertToast(null);
  }, []);

  const clearUnreadBadge = useCallback(() => {
    setUnreadAlertCount(0);
    setNotifications((prev) => prev.map((item) => (item.read ? item : { ...item, read: true })));
  }, []);

  const pollAlertsNow = useCallback(async () => {
    if (!session) return;
    try {
      const res = await callGasApi<unknown>('pollAlerts', { id: session.id, pin: session.pin });
      const { n, alerts } = normalizePollAlertsResponse(res);
      if (n > 0) {
        const freshAlerts: HubNotification[] = [];
        alerts.forEach((alert) => {
          const sig = `${alert.id}|${alert.title}|${alert.msg}|${alert.link ?? ''}`;
          if (!seenAlertKeysRef.current.has(sig)) {
            seenAlertKeysRef.current.add(sig);
            freshAlerts.push(alert);
          }
        });

        if (freshAlerts.length > 0) {
          setUnreadAlertCount(n);
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((item) => item.id));
            const uniqueNew = freshAlerts.filter((item) => !existingIds.has(item.id));
            return [...uniqueNew, ...prev].slice(0, 30);
          });
          setActiveAlertToast(freshAlerts[0]);
        }

        await markAlertsSeen();
      }
    } catch {
      // Keep polling silently on transient network/GAS hiccups
    }
  }, [session, markAlertsSeen]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const runPoll = () => {
      if (!cancelled) {
        void pollAlertsNow();
      }
    };
    runPoll();
    const intervalId = window.setInterval(runPoll, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [session, pollAlertsNow]);

  const loadBusinessInsights = useCallback(async () => {
    if (!session) return;
    await fetchBusinessInsights(session.id, session.pin);
  }, [session, fetchBusinessInsights]);

  const loadRequisitions = useCallback(
    async (force = true) => {
      if (!force && hasLoadedRequisitionsRef.current) return;
      setIsLoadingRequisitions(true);
      setRequisitionsError(null);
      try {
        const res = await callGasApi<unknown>(
          'reqList',
          session ? { id: session.id, pin: session.pin } : {}
        );
        if (
          typeof res === 'object' &&
          res !== null &&
          !Array.isArray(res) &&
          ((res as Record<string, unknown>).ok === false ||
            (res as Record<string, unknown>).error)
        ) {
          const errObj = res as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to load requisitions.')
          );
        }
        hasLoadedRequisitionsRef.current = true;
        setRequisitions(normalizeRequisitionList(res));
      } catch (err) {
        setRequisitionsError(
          err instanceof Error ? err.message : 'Unable to load requisitions.'
        );
      } finally {
        setIsLoadingRequisitions(false);
      }
    },
    [session]
  );

  const createRequisition = useCallback(
    async (
      type: RequisitionType,
      category: RequisitionCategory,
      amount: number,
      purpose: string,
      notes?: string,
      reqDate?: string
    ): Promise<boolean> => {
      if (!session) return false;
      setIsSubmittingRequisition(true);
      try {
        const trimmedNotes = (notes ?? '').trim();
        const trimmedDate = (reqDate ?? '').trim();
        const reqPayload: Record<string, unknown> = {
          type,
          category,
          amount,
          purpose,
        };
        if (trimmedNotes) reqPayload.notes = trimmedNotes;
        if (trimmedDate) {
          reqPayload.date = trimmedDate;
          reqPayload.reqDate = trimmedDate;
        }
        const res = await callGasApi<unknown>('reqCreate', {
          id: session.id,
          pin: session.pin,
          ...reqPayload,
          payload: reqPayload,
        });
        if (
          typeof res === 'object' &&
          res !== null &&
          ((res as Record<string, unknown>).ok === false ||
            (res as Record<string, unknown>).success === false ||
            (res as Record<string, unknown>).error)
        ) {
          const errObj = res as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to create requisition.')
          );
        }
        const serverMsg =
          typeof res === 'object' &&
          res !== null &&
          typeof (res as Record<string, unknown>).message === 'string'
            ? String((res as Record<string, unknown>).message).trim()
            : '';
        await loadRequisitions();
        showToast(serverMsg || 'Requisition submitted.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to create requisition.');
        return false;
      } finally {
        setIsSubmittingRequisition(false);
      }
    },
    [session, loadRequisitions, showToast]
  );

  const decideRequisition = useCallback(
    async (reqId: string, decision: 'approve' | 'reject', note = ''): Promise<void> => {
      if (!session) return;
      setDecidingReqId(reqId);
      try {
        const res = await callGasApi<unknown>('reqDecide', {
          id: session.id,
          pin: session.pin,
          reqId,
          decision,
          note,
          payload: { reqId, decision, note },
        });
        if (
          typeof res === 'object' &&
          res !== null &&
          ((res as Record<string, unknown>).ok === false ||
            (res as Record<string, unknown>).success === false ||
            (res as Record<string, unknown>).error)
        ) {
          const errObj = res as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to process requisition decision.')
          );
        }
        const serverMsg =
          typeof res === 'object' &&
          res !== null &&
          typeof (res as Record<string, unknown>).message === 'string'
            ? String((res as Record<string, unknown>).message).trim()
            : '';
        await loadRequisitions();
        showToast(
          serverMsg ||
            (decision === 'approve' ? 'Requisition approved.' : 'Requisition rejected.'),
          'success'
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to process requisition decision.'
        );
      } finally {
        setDecidingReqId(null);
      }
    },
    [session, loadRequisitions, showToast]
  );

  const loadCrmClients = useCallback(async () => {
    if (!session) return;
    await fetchCrmData(session.id, session.pin);
  }, [session, fetchCrmData]);

  const applyCrmResponseIfPresent = useCallback((res: unknown): boolean => {
    const parsedRes = parseMaybeJson(res);
    if (typeof parsedRes !== 'object' || parsedRes === null) return false;
    const obj = parsedRes as Record<string, unknown>;
    if (
      Array.isArray(parsedRes) ||
      Array.isArray(obj.clients) ||
      Array.isArray(obj.crmData) ||
      Array.isArray(obj.crm) ||
      Array.isArray(obj.crmClients) ||
      Array.isArray(obj.records) ||
      Array.isArray(obj.data)
    ) {
      const parsed = normalizeCrmData(parsedRes);
      setCrmClients(parsed.clients);
      setCrmActivities(parsed.activities);
      return true;
    }
    return false;
  }, []);

  const createCrmClient = useCallback(
    async (payload: CrmCreatePayload): Promise<boolean> => {
      if (!session) return false;
      setIsSavingCrm(true);
      try {
        const crmPayload = {
          pharmacyName: payload.pharmacyName,
          name: payload.pharmacyName,
          contactPerson: payload.contactPerson,
          phone: payload.phone,
          email: payload.email,
          state: payload.state,
          creditTerms: payload.creditTerms,
          salesRep: payload.salesRepName || state.me.name || '',
          salesRepName: payload.salesRepName || state.me.name || '',
          location: payload.location,
          address: payload.address || '',
          totalAmount: payload.totalAmount,
          status: payload.status,
          nextDueDate: payload.nextDueDate,
          nextDueAmount: payload.nextDueAmount,
          notes: payload.notes || '',
        };
        const res = await callGasApi<unknown>('crmCreate', {
          id: session.id,
          pin: session.pin,
          ...crmPayload,
          payload: crmPayload,
        });
        if (
          typeof res === 'object' &&
          res !== null &&
          ((res as Record<string, unknown>).ok === false ||
            (res as Record<string, unknown>).success === false ||
            (res as Record<string, unknown>).error)
        ) {
          const errObj = res as Record<string, unknown>;
          throw new Error(String(errObj.error ?? errObj.message ?? 'Unable to create pharmacy record.'));
        }
        const serverMsg =
          typeof res === 'object' &&
          res !== null &&
          typeof (res as Record<string, unknown>).message === 'string'
            ? String((res as Record<string, unknown>).message).trim()
            : '';
        if (!applyCrmResponseIfPresent(res)) {
          await loadCrmClients();
        }
        showToast(serverMsg || `Pharmacy added: ${payload.pharmacyName}.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to create pharmacy record.');
        return false;
      } finally {
        setIsSavingCrm(false);
      }
    },
    [session, state.me.name, applyCrmResponseIfPresent, loadCrmClients, showToast]
  );

  const logCrmPayment = useCallback(
    async (payload: CrmPaymentPayload): Promise<boolean> => {
      if (!session) return false;
      setIsSavingCrm(true);
      try {
        const res = await callGasApi<unknown>('crmLogPayment', {
          id: session.id,
          pin: session.pin,
          ...payload,
          payload,
        });
        if (
          typeof res === 'object' &&
          res !== null &&
          ((res as Record<string, unknown>).ok === false ||
            (res as Record<string, unknown>).success === false ||
            (res as Record<string, unknown>).error)
        ) {
          const errObj = res as Record<string, unknown>;
          throw new Error(String(errObj.error ?? errObj.message ?? 'Unable to log payment.'));
        }
        const serverMsg =
          typeof res === 'object' &&
          res !== null &&
          typeof (res as Record<string, unknown>).message === 'string'
            ? String((res as Record<string, unknown>).message).trim()
            : '';
        if (!applyCrmResponseIfPresent(res)) {
          await loadCrmClients();
        }
        showToast(serverMsg || 'Payment logged.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to log payment.');
        return false;
      } finally {
        setIsSavingCrm(false);
      }
    },
    [session, applyCrmResponseIfPresent, loadCrmClients, showToast]
  );

  const loadClientActivities = useCallback(
    async (clientId: string): Promise<CrmActivityItem[]> => {
      if (!session || !clientId) return [];
      setIsLoadingClientActivities(true);
      setClientActivitiesError(null);
      try {
        const res = await callGasApi<unknown>('getActivities', {
          id: session.id,
          pin: session.pin,
          clientId,
          payload: { clientId },
        });
        const parsedRes = parseMaybeJson(res);
        if (
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          !Array.isArray(parsedRes) &&
          ((parsedRes as Record<string, unknown>).ok === false ||
            (parsedRes as Record<string, unknown>).success === false ||
            (parsedRes as Record<string, unknown>).error)
        ) {
          const errObj = parsedRes as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to load client activities.')
          );
        }

        const extractActivityList = (val: unknown): unknown[] => {
          const parsedVal = parseMaybeJson(val);
          if (Array.isArray(parsedVal)) return parsedVal;
          if (typeof parsedVal === 'object' && parsedVal !== null) {
            const obj = parsedVal as Record<string, unknown>;
            const candidate =
              obj.activities ??
              obj.logs ??
              obj.items ??
              obj.rows ??
              obj.list ??
              obj.records ??
              obj.history ??
              obj.result ??
              obj.data;
            if (candidate !== undefined) {
              const parsedCandidate = parseMaybeJson(candidate);
              if (Array.isArray(parsedCandidate)) return parsedCandidate;
              if (typeof parsedCandidate === 'object' && parsedCandidate !== null) {
                const nestedObj = parsedCandidate as Record<string, unknown>;
                const nestedList =
                  nestedObj.activities ??
                  nestedObj.logs ??
                  nestedObj.items ??
                  nestedObj.rows ??
                  nestedObj.list ??
                  nestedObj.records ??
                  nestedObj.history;
                if (Array.isArray(nestedList)) return nestedList;
              }
            }
          }
          return [];
        };

        const rawArr = extractActivityList(parsedRes);
        const objectRows = rowsToObjectsIf2D(rawArr);
        const normalizedWithIdx = objectRows
          .map((entry, idx) => ({
            item: normalizeCrmActivityItem(entry, idx),
            idx,
          }))
          .filter(
            (entry): entry is { item: CrmActivityItem; idx: number } => entry.item !== null
          )
          .map(({ item, idx }) => ({
            item: {
              ...item,
              clientId: item.clientId ?? clientId,
            },
            idx,
          }));

        normalizedWithIdx.sort((a, b) => {
          const ta = parseActivityTimestampMs(a.item.createdAt);
          const tb = parseActivityTimestampMs(b.item.createdAt);
          if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
            return tb - ta;
          }
          if (Number.isFinite(tb) && !Number.isFinite(ta)) return 1;
          if (Number.isFinite(ta) && !Number.isFinite(tb)) return -1;
          return b.idx - a.idx;
        });

        const normalized = normalizedWithIdx.map((entry) => entry.item);

        setClientActivitiesById((prev) => ({
          ...prev,
          [clientId]: normalized,
        }));
        setCrmClients((prev) =>
          prev.map((c) =>
            c.id === clientId
              ? {
                  ...c,
                  activities: normalized.map((act) => ({
                    ...act,
                    clientName: act.clientName ?? c.name,
                  })),
                  lastActivityAt: normalized[0]?.createdAt || c.lastActivityAt,
                }
              : c
          )
        );
        setCrmActivities((prev) => {
          const otherClients = prev.filter((a) => a.clientId !== clientId);
          const merged = [...normalized, ...otherClients];
          merged.sort((a, b) => {
            const ta = parseActivityTimestampMs(a.createdAt);
            const tb = parseActivityTimestampMs(b.createdAt);
            if (Number.isFinite(ta) && Number.isFinite(tb)) return tb - ta;
            return 0;
          });
          return merged;
        });
        return normalized;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load client activities.';
        setClientActivitiesError(msg);
        return [];
      } finally {
        setIsLoadingClientActivities(false);
      }
    },
    [session]
  );

  const logCrmActivity = useCallback(
    async (payload: CrmActivityPayload): Promise<boolean> => {
      if (!session) return false;
      setIsSavingCrm(true);
      try {
        const res = await callGasApi<unknown>('logActivity', {
          id: session.id,
          pin: session.pin,
          ...payload,
          payload,
        });
        const parsedRes = parseMaybeJson(res);
        if (
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          ((parsedRes as Record<string, unknown>).ok === false ||
            (parsedRes as Record<string, unknown>).success === false ||
            (parsedRes as Record<string, unknown>).error)
        ) {
          const errObj = parsedRes as Record<string, unknown>;
          throw new Error(String(errObj.error ?? errObj.message ?? 'Unable to log activity.'));
        }
        const serverMsg =
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          typeof (parsedRes as Record<string, unknown>).message === 'string'
            ? String((parsedRes as Record<string, unknown>).message).trim()
            : '';
        await loadClientActivities(payload.clientId);
        applyCrmResponseIfPresent(parsedRes);
        showToast(serverMsg || 'Activity logged.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to log activity.');
        return false;
      } finally {
        setIsSavingCrm(false);
      }
    },
    [session, applyCrmResponseIfPresent, loadClientActivities, showToast]
  );

  const uploadDocument = useCallback(
    async (file: File, target: 'requisition' | 'task' = 'requisition'): Promise<UploadedDocument> => {
      if (!session) {
        throw new Error('Please sign in before uploading documents.');
      }

      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const commaIdx = result.indexOf(',');
          const rawBase64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
          if (!rawBase64) {
            reject(new Error('Could not read file contents.'));
            return;
          }
          resolve(rawBase64);
        };
        reader.onerror = () => {
          reject(new Error('Failed to read selected file.'));
        };
        reader.readAsDataURL(file);
      });

      const mimeType = file.type || 'application/octet-stream';
      const res = await callGasApi<unknown>('uploadFile', {
        id: session.id,
        pin: session.pin,
        fileName: file.name,
        name: file.name,
        base64Data,
        data: base64Data,
        mimeType,
      });
      const parsedRes = parseMaybeJson(res);

      if (
        typeof parsedRes === 'object' &&
        parsedRes !== null &&
        ((parsedRes as Record<string, unknown>).ok === false ||
          (parsedRes as Record<string, unknown>).success === false ||
          (parsedRes as Record<string, unknown>).error)
      ) {
        const errObj = parsedRes as Record<string, unknown>;
        throw new Error(String(errObj.error ?? errObj.message ?? 'File upload failed.'));
      }

      let returnedUrl = '';
      if (typeof parsedRes === 'string') {
        returnedUrl = parsedRes.trim();
      } else if (typeof parsedRes === 'object' && parsedRes !== null) {
        const obj = parsedRes as Record<string, unknown>;
        const nested =
          typeof obj.data === 'object' && obj.data !== null
            ? (obj.data as Record<string, unknown>)
            : null;
        returnedUrl = String(
          obj.url ??
            obj.fileUrl ??
            obj.driveUrl ??
            obj.webViewLink ??
            obj.link ??
            obj.alternateLink ??
            nested?.url ??
            nested?.fileUrl ??
            nested?.webViewLink ??
            nested?.link ??
            ''
        ).trim();
      }

      if (!returnedUrl) {
        throw new Error('Upload completed but no Drive URL was returned.');
      }

      const uploaded: UploadedDocument = {
        name: file.name,
        url: returnedUrl,
        mimeType,
        uploadedAt: new Date().toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      if (target === 'task') {
        setUploadedTaskDocs((prev) => [uploaded, ...prev]);
      }
      showToast(`Uploaded ${file.name}`, 'success');
      return uploaded;
    },
    [session, showToast]
  );

  const loadProperties = useCallback(
    async (force = true) => {
      if (!session) return;
      if (!force && hasLoadedPropertiesRef.current) return;
      setIsLoadingProperties(true);
      setPropertiesError(null);
      try {
        const res = await callGasApi<unknown>('getProperties', {
          id: session.id,
          pin: session.pin,
        });
        if (
          typeof res === 'object' &&
          res !== null &&
          !Array.isArray(res) &&
          ((res as Record<string, unknown>).ok === false ||
            (res as Record<string, unknown>).error)
        ) {
          const errObj = res as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to load properties.')
          );
        }
        hasLoadedPropertiesRef.current = true;
        setProperties(normalizePropertiesList(res));
      } catch (err) {
        setPropertiesError(
          err instanceof Error ? err.message : 'Unable to load property database.'
        );
      } finally {
        setIsLoadingProperties(false);
      }
    },
    [session]
  );

  const loadSkincareData = useCallback(
    async (force = true) => {
      if (!session) return;
      if (!force && hasLoadedSkincareRef.current) return;
      setIsLoadingSkincare(true);
      setSkincareError(null);
      try {
        const res = await callGasApi<unknown>('getSkincareData', {
          id: session.id,
          pin: session.pin,
        });
        const parsedRes = parseMaybeJson(res);
        if (
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          !Array.isArray(parsedRes) &&
          ((parsedRes as Record<string, unknown>).ok === false ||
            (parsedRes as Record<string, unknown>).error)
        ) {
          const errObj = parsedRes as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to load skincare records.')
          );
        }
        hasLoadedSkincareRef.current = true;
        setSkincareRecords(normalizeSkincareRecords(parsedRes));
      } catch (err) {
        setSkincareError(
          err instanceof Error ? err.message : 'Unable to load skincare records.'
        );
      } finally {
        setIsLoadingSkincare(false);
      }
    },
    [session]
  );

  const createSkincareRecord = useCallback(
    async (payload: CreateSkincarePayload): Promise<boolean> => {
      if (!session) return false;
      setIsSavingSkincare(true);
      try {
        const res = await callGasApi<unknown>('createSkincareRecord', {
          id: session.id,
          pin: session.pin,
          ...payload,
          payload,
        });
        const parsedRes = parseMaybeJson(res);
        if (
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          ((parsedRes as Record<string, unknown>).ok === false ||
            (parsedRes as Record<string, unknown>).success === false ||
            (parsedRes as Record<string, unknown>).error)
        ) {
          const errObj = parsedRes as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to save skincare record.')
          );
        }
        const serverMsg =
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          typeof (parsedRes as Record<string, unknown>).message === 'string'
            ? String((parsedRes as Record<string, unknown>).message).trim()
            : '';

        if (Array.isArray(parsedRes)) {
          hasLoadedSkincareRef.current = true;
          setSkincareRecords(normalizeSkincareRecords(parsedRes));
        } else if (
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          (Array.isArray((parsedRes as Record<string, unknown>).records) ||
            Array.isArray((parsedRes as Record<string, unknown>).clients) ||
            Array.isArray((parsedRes as Record<string, unknown>).skincare) ||
            Array.isArray((parsedRes as Record<string, unknown>).data))
        ) {
          hasLoadedSkincareRef.current = true;
          setSkincareRecords(normalizeSkincareRecords(parsedRes));
        } else {
          await loadSkincareData(true);
        }
        showToast(serverMsg || `Skincare record created for ${payload.clientName}.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to create skincare record.');
        return false;
      } finally {
        setIsSavingSkincare(false);
      }
    },
    [session, loadSkincareData, showToast]
  );

  const loadInventory = useCallback(
    async (force = true) => {
      if (!session) return;
      if (!force && hasLoadedInventoryRef.current) return;
      setIsLoadingInventory(true);
      setInventoryError(null);
      try {
        const res = await callGasApi<unknown>('getInventory', {
          id: session.id,
          pin: session.pin,
        });
        const parsedRes = parseMaybeJson(res);
        if (
          typeof parsedRes === 'object' &&
          parsedRes !== null &&
          !Array.isArray(parsedRes) &&
          ((parsedRes as Record<string, unknown>).ok === false ||
            (parsedRes as Record<string, unknown>).error)
        ) {
          const errObj = parsedRes as Record<string, unknown>;
          throw new Error(
            String(errObj.error ?? errObj.message ?? 'Unable to load inventory.')
          );
        }
        hasLoadedInventoryRef.current = true;
        setInventoryItems(normalizeInventoryList(parsedRes));
      } catch (err) {
        setInventoryError(
          err instanceof Error ? err.message : 'Unable to load inventory.'
        );
      } finally {
        setIsLoadingInventory(false);
      }
    },
    [session]
  );

  const refreshHubState = useCallback(
    async (silent = false) => {
      if (!session) return;
      await fetchBoard(session.id, session.pin, false, silent);
    },
    [session, fetchBoard]
  );

  const setActiveTab = useCallback((tab: NavTab) => {
    setState((prev) => ({ ...prev, activeTab: tab }));
  }, []);

  const executeMutation = useCallback(
    async (
      fnName: string,
      params: Record<string, unknown>,
      successToast: string,
      closeAfter = false
    ): Promise<boolean> => {
      if (!session) return false;
      setIsSyncing(true);
      try {
        const rawResponse = await callGasApi<unknown>(fnName, {
          ...params,
          id: session.id,
          pin: session.pin,
        });
        const response = parseMaybeJson(rawResponse);
        if (
          typeof response === 'object' &&
          response !== null &&
          ((response as Record<string, unknown>).ok === false ||
            (response as Record<string, unknown>).success === false ||
            (response as Record<string, unknown>).error)
        ) {
          const errObj = response as Record<string, unknown>;
          throw new Error(String(errObj.error ?? errObj.message ?? `Failed to run ${fnName}`));
        }
        const respObj =
          typeof response === 'object' && response !== null
            ? (response as Record<string, unknown>)
            : null;
        const hasBoardPayload =
          respObj !== null &&
          (Array.isArray(respObj.tasks) ||
            Array.isArray(respObj.inbox) ||
            (typeof respObj.data === 'object' && respObj.data !== null) ||
            (typeof respObj.board === 'object' && respObj.board !== null));
        if (hasBoardPayload) {
          mergeServerData(response, false);
        } else {
          const fresh = await callGasApi<unknown>('boardOpen', {
            id: session.id,
            pin: session.pin,
          });
          mergeServerData(fresh, false);
        }
        if (closeAfter) {
          setActiveSheet({ type: 'none' });
        }
        if (successToast) {
          setToastMessage(successToast);
        }
        return true;
      } catch (err) {
        setToastMessage(err instanceof Error ? err.message : `Failed to run ${fnName}`);
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [session, mergeServerData]
  );

  const processKioskAttendance = useCallback(
    async (staffId: string, pin: string, action: 'in' | 'out'): Promise<boolean> => {
      if (!deskKey) {
        setAuthError('Missing desk key (?k=...). Please open the front desk link.');
        return false;
      }
      setIsUnlocking(true);
      setAuthError(null);
      setKioskSuccess(null);
      try {
        const fnName = action === 'in' ? 'signIn' : 'signOut';
        const res = await callGasApi<unknown>(fnName, {
          id: staffId,
          pin,
          deskKey,
          key: deskKey,
        });
        if (res === false || res === null) {
          throw new Error('Unable to record attendance. Please check your PIN and try again.');
        }
        if (typeof res === 'object') {
          const obj = res as Record<string, unknown>;
          if (obj.ok === false || obj.success === false || obj.error) {
            throw new Error(
              String(obj.error ?? obj.message ?? 'Unable to record attendance. Please try again.')
            );
          }
        }

        const staffName = staffList.find((s) => s.id === staffId)?.name;
        const serverMsg =
          typeof res === 'object' && res !== null && typeof (res as Record<string, unknown>).message === 'string'
            ? String((res as Record<string, unknown>).message).trim()
            : '';
        const actionLabel = action === 'in' ? 'Signed in' : 'Signed out';
        const successMsg =
          serverMsg || `Success: ${actionLabel}${staffName ? ` — ${staffName}` : ''}`;

        setKioskSuccess(successMsg);
        showToast(successMsg, 'success');
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to record attendance.');
        return false;
      } finally {
        setIsUnlocking(false);
      }
    },
    [deskKey, staffList, showToast]
  );

  const kioskSignIn = useCallback(
    (staffId: string, pin: string) => processKioskAttendance(staffId, pin, 'in'),
    [processKioskAttendance]
  );

  const kioskSignOut = useCallback(
    (staffId: string, pin: string) => processKioskAttendance(staffId, pin, 'out'),
    [processKioskAttendance]
  );

  const createTask = useCallback(
    async (payload: CreateTaskSafePayload): Promise<boolean> => {
      if (!session) return false;
      const taskPayload = {
        dept: payload.dept,
        title: payload.title,
        desc: payload.desc,
        aid: payload.aid,
        prio: payload.prio,
        due: payload.due,
        project: payload.project,
        ...(payload.location ? { location: payload.location } : {}),
        milestone: payload.milestone,
      };
      return executeMutation(
        'createTaskSafe',
        {
          ...taskPayload,
          payload: taskPayload,
        },
        'Task added to Work Board.',
        true
      );
    },
    [session, executeMutation]
  );

  const value = useMemo<HubContextValue>(
    () => ({
      deskKey,
      isKioskMode,
      staffList,
      isLoadingStaff,
      staffError,
      session,
      isUnlocking,
      authError,
      state,
      isLoading,
      isSyncing,
      errorMessage,
      activeSheet,
      toastMessage,
      toastTone,
      notifications,
      unreadAlertCount,
      activeAlertToast,
      kioskSuccess,
      businessInsights,
      isLoadingBusinessInsights,
      businessInsightsError,
      requisitions,
      isLoadingRequisitions,
      requisitionsError,
      isSubmittingRequisition,
      decidingReqId,
      crmClients,
      crmActivities,
      clientActivitiesById,
      isLoadingClientActivities,
      clientActivitiesError,
      isLoadingCrm,
      crmError,
      isSavingCrm,
      properties,
      isLoadingProperties,
      propertiesError,
      skincareRecords,
      isLoadingSkincare,
      skincareError,
      isSavingSkincare,
      inventoryItems,
      isLoadingInventory,
      inventoryError,
      selectedLocation,
      setSelectedLocation,
      uploadedTaskDocs,
      loadStaff,
      pollAlertsNow,
      markAlertsSeen,
      dismissAlertToast,
      clearUnreadBadge,
      loadBusinessInsights,
      loadRequisitions,
      createRequisition,
      decideRequisition,
      loadCrmClients,
      loadClientActivities,
      createCrmClient,
      logCrmPayment,
      logCrmActivity,
      loadProperties,
      loadSkincareData,
      createSkincareRecord,
      loadInventory,
      uploadDocument,
      login,
      logout,
      setActiveTab,
      setWorkFilter: (workFilter) => setState((prev) => ({ ...prev, workFilter })),
      setDigestPersona: (digestPersona) => setState((prev) => ({ ...prev, digestPersona })),
      openSheet: (sheet) => setActiveSheet(sheet),
      closeSheet: () => setActiveSheet({ type: 'none' }),
      clearToast: () => setToastMessage(null),
      clearKioskFeedback: () => {
        setAuthError(null);
        setKioskSuccess(null);
      },
      refreshHubState,
      kioskSignIn,
      kioskSignOut,
      departForOutdoorVisit: async () => {
        await executeMutation('departForOutdoorVisit', {}, 'Departure logged. Team roster updated.');
      },
      returnFromOutdoorVisit: async () => {
        await executeMutation('returnFromOutdoorVisit', {}, 'Return to office logged.');
      },
      acknowledgeHandbook: async (policyId) => {
        await executeMutation(
          'acknowledgeHandbook',
          policyId ? { policyId, payload: { policyId } } : {},
          'Policy acknowledged.',
          true
        );
      },
      submitOutdoorReport: async (payload) => {
        await executeMutation(
          'submitOutdoorReport',
          { ...payload, payload },
          'Field report filed and queued for HOD verification.',
          true
        );
      },
      submitApprovalRequest: async (payload) => {
        if (!session) return false;
        const reqPayload = {
          kind: payload.kind,
          dateLabel: payload.dateLabel,
          endDate: payload.endDate,
          reason: payload.reason,
        };
        return executeMutation(
          'submitApprovalRequest',
          { ...reqPayload, payload: reqPayload },
          'Request sent. Awaiting approval.',
          true
        );
      },
      submitOutdoorRequest: async (payload) => {
        if (!session) return false;
        const reqPayload = {
          destination: payload.destination,
          purpose: payload.purpose,
          date: payload.date,
          ofd: payload.ofd,
        };
        return executeMutation(
          'submitOutdoorRequest',
          { ...reqPayload, payload: reqPayload },
          'Request sent. Awaiting approval.',
          true
        );
      },
      addLead: async (payload) => {
        await executeMutation(
          'addLead',
          { ...payload, payload },
          `Lead logged for ${payload.contactName}.`,
          true
        );
      },
      decideApproval: async (requestId, decision, note) => {
        if (!session) return false;
        const decisionPayload = {
          id: requestId,
          decision,
          note: note ?? '',
        };
        return executeMutation(
          'decideApproval',
          {
            requestId,
            decision,
            note: note ?? '',
            payload: decisionPayload,
          },
          decision === 'approved' ? 'Item approved.' : 'Item declined with note.',
          true
        );
      },
      updateTask: async (payload) => {
        if (!session) return false;
        const body: Record<string, unknown> = {
          tid: payload.tid,
        };
        if (payload.note !== undefined) body.note = payload.note;
        if (payload.newStatus !== undefined) body.newStatus = payload.newStatus;
        if (payload.done !== undefined) body.done = payload.done;
        if (payload.rw !== undefined) body.rw = payload.rw;
        if (payload.rr !== undefined) body.rr = payload.rr;
        if (payload.rn !== undefined) body.rn = payload.rn;
        if (payload.assignee !== undefined) body.assignee = payload.assignee;

        const toastMsg = payload.done
          ? 'Task completion submitted for review.'
          : payload.newStatus !== undefined || payload.assignee !== undefined
            ? 'Task updated.'
            : payload.note !== undefined
              ? 'Progress note added.'
              : 'Task updated.';

        return executeMutation('updateTask', { ...body, payload: body }, toastMsg);
      },
      addTaskComment: async (taskId, commentText) => {
        if (!session) return false;
        const body = { tid: taskId, note: commentText };
        return executeMutation(
          'updateTask',
          { ...body, payload: body },
          'Progress note added.'
        );
      },
      createTask,
      openTaskOnBoard: (taskId) => {
        setState((prev) => ({
          ...prev,
          activeTab: 'work',
          workFilter: getUserRoleTier(prev.me) === 'staff' ? 'mine' : 'open',
        }));
        setActiveSheet({ type: 'task-detail', taskId });
      },
    }),
    [
      deskKey,
      isKioskMode,
      staffList,
      isLoadingStaff,
      staffError,
      session,
      isUnlocking,
      authError,
      state,
      isLoading,
      isSyncing,
      errorMessage,
      activeSheet,
      toastMessage,
      toastTone,
      notifications,
      unreadAlertCount,
      activeAlertToast,
      kioskSuccess,
      businessInsights,
      isLoadingBusinessInsights,
      businessInsightsError,
      requisitions,
      isLoadingRequisitions,
      requisitionsError,
      isSubmittingRequisition,
      decidingReqId,
      crmClients,
      crmActivities,
      clientActivitiesById,
      isLoadingClientActivities,
      clientActivitiesError,
      isLoadingCrm,
      crmError,
      isSavingCrm,
      properties,
      isLoadingProperties,
      propertiesError,
      skincareRecords,
      isLoadingSkincare,
      skincareError,
      isSavingSkincare,
      inventoryItems,
      isLoadingInventory,
      inventoryError,
      selectedLocation,
      uploadedTaskDocs,
      loadStaff,
      pollAlertsNow,
      markAlertsSeen,
      dismissAlertToast,
      clearUnreadBadge,
      loadBusinessInsights,
      loadRequisitions,
      createRequisition,
      decideRequisition,
      loadCrmClients,
      loadClientActivities,
      createCrmClient,
      logCrmPayment,
      logCrmActivity,
      loadProperties,
      loadSkincareData,
      createSkincareRecord,
      loadInventory,
      uploadDocument,
      login,
      logout,
      setActiveTab,
      refreshHubState,
      kioskSignIn,
      kioskSignOut,
      createTask,
      executeMutation,
    ]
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
