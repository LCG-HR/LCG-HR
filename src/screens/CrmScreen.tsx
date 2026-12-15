import React, { useEffect, useMemo, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  type CrmActivityItem,
  type CrmActivityType,
  type CrmClient,
  type CrmClientStatus,
  type CrmPaymentMethod,
  type CrmPaymentType,
} from '../types/hub';

type ClientFilter = 'All' | CrmClientStatus | 'Alerts';
type ActivityTypeFilter = 'All' | CrmActivityType;

const CLIENT_STATUSES: CrmClientStatus[] = ['Lead', 'Prospect', 'Client'];
const PAYMENT_TYPES: CrmPaymentType[] = ['Outright', 'Installment'];
const PAYMENT_METHODS: CrmPaymentMethod[] = ['Bank Transfer', 'Cash', 'Cheque'];
const ACTIVITY_TYPES: CrmActivityType[] = ['Call', 'WhatsApp', 'Meeting', 'Site Visit'];

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function formatCurrencyAmount(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeCalendarDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseTimestampMs(raw?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    return trimmed.length === 10 ? num * 1000 : num;
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function isClientPaymentDue(client: CrmClient, todayIso: string): boolean {
  const dueIso = normalizeCalendarDate(client.nextDueDate);
  if (!dueIso) return false;
  if (client.totalAmount > 0 && client.balance <= 0) return false;
  return dueIso <= todayIso;
}

function getLatestActivityTimestampMs(client: CrmClient): number | null {
  let latestMs: number | null = parseTimestampMs(client.lastActivityAt);
  for (const act of client.activities) {
    const ms = parseTimestampMs(act.createdAt);
    if (ms !== null && (latestMs === null || ms > latestMs)) {
      latestMs = ms;
    }
  }
  return latestMs;
}

function isFollowUpOverdue(client: CrmClient, nowMs: number): boolean {
  const latestActivityMs = getLatestActivityTimestampMs(client);
  if (latestActivityMs !== null) {
    return nowMs - latestActivityMs > SIX_HOURS_MS;
  }
  const createdMs = parseTimestampMs(client.createdAt);
  if (createdMs !== null) {
    return nowMs - createdMs > SIX_HOURS_MS;
  }
  return false;
}

function formatDateLabel(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const cal = normalizeCalendarDate(trimmed);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && cal) {
    const [y, m, d] = cal.split('-').map(Number);
    const localDate = new Date(y, m - 1, d);
    return localDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  const ms = parseTimestampMs(trimmed);
  if (ms !== null) {
    return new Date(ms).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return trimmed;
}

function getCrmStatusBadgeClasses(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === 'client') {
    return 'bg-success-container text-on-success-container';
  }
  if (s === 'prospect') {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-secondary-container text-on-secondary-container';
}

function getPaymentStatusBadgeClasses(paymentStatus: string): string {
  const s = paymentStatus.trim().toLowerCase();
  if (s.includes('paid') && !s.includes('unpaid')) {
    return 'bg-success-container text-on-success-container';
  }
  if (s.includes('partial') || s.includes('pending') || s.includes('installment')) {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-secondary-container text-on-secondary-container';
}

function getActivityTypeClasses(type: string): string {
  const t = type.trim().toLowerCase();
  if (t === 'whatsapp') return 'bg-success-container text-on-success-container';
  if (t === 'meeting') return 'bg-warning-container text-on-warning-container';
  if (t === 'site visit') return 'bg-primary text-on-primary';
  return 'bg-secondary-container text-on-secondary-container';
}

interface CrmModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}

const CrmModal: React.FC<CrmModalProps> = ({
  title,
  subtitle,
  onClose,
  disabled = false,
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disabled) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, disabled]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-primary/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (!disabled) onClose();
      }}
    >
      <div
        className="w-full max-w-md md:max-w-lg max-h-[88vh] overflow-y-auto bg-card text-on-card rounded-t-lg md:rounded-lg shadow-lg p-gutter-xl flex flex-col gap-gutter-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-headline text-headline-md text-on-card text-balance">{title}</h2>
            {subtitle && (
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-surface text-on-surface-variant hover:text-primary flex items-center justify-center shrink-0 disabled:opacity-50"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const CrmScreen: React.FC = () => {
  const {
    state,
    crmClients,
    crmActivities,
    clientActivitiesById,
    isLoadingClientActivities,
    clientActivitiesError,
    isLoadingCrm,
    crmError,
    isSavingCrm,
    loadCrmClients,
    loadClientActivities,
    createCrmClient,
    logCrmPayment,
    logCrmActivity,
  } = useHubStore();

  const [statusFilter, setStatusFilter] = useState<ClientFilter>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activityFilter, setActivityFilter] = useState<ActivityTypeFilter>('All');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [showAddClientModal, setShowAddClientModal] = useState<boolean>(false);
  const [paymentClient, setPaymentClient] = useState<CrmClient | null>(null);
  const [activityClient, setActivityClient] = useState<CrmClient | null>(null);
  const [contactClient, setContactClient] = useState<CrmClient | null>(null);
  const [copiedContactField, setCopiedContactField] = useState<string | null>(null);

  // Add Client form state
  const [clientName, setClientName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [propertyName, setPropertyName] = useState<string>('');
  const [agentName, setAgentName] = useState<string>(state.me.name || '');
  const [totalAmountInput, setTotalAmountInput] = useState<string>('');
  const [leadStatus, setLeadStatus] = useState<CrmClientStatus>('Lead');
  const [paymentType, setPaymentType] = useState<CrmPaymentType>('Installment');
  const [nextDueDate, setNextDueDate] = useState<string>('');
  const [nextDueAmountInput, setNextDueAmountInput] = useState<string>('');
  const [clientNotes, setClientNotes] = useState<string>('');
  const [leadFormError, setLeadFormError] = useState<string | null>(null);

  // Log Payment form state
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<CrmPaymentMethod>('Bank Transfer');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [paymentFormError, setPaymentFormError] = useState<string | null>(null);

  // Activity Log modal form state
  const [activityType, setActivityType] = useState<CrmActivityType>('Call');
  const [activityNotes, setActivityNotes] = useState<string>('');
  const [activityFormError, setActivityFormError] = useState<string | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);

  const todayIso = getLocalTodayIsoDate();

  const clientsWithAlerts = useMemo(() => {
    return crmClients.map((client) => {
      const paymentDue = isClientPaymentDue(client, todayIso);
      const followUpOverdue = isFollowUpOverdue(client, nowMs);
      return {
        client,
        paymentDue,
        followUpOverdue,
      };
    });
  }, [crmClients, todayIso, nowMs]);

  const summaryStats = useMemo(() => {
    let totalOutstanding = 0;
    let paymentDueCount = 0;
    let followUpOverdueCount = 0;

    clientsWithAlerts.forEach(({ client, paymentDue, followUpOverdue }) => {
      if (client.balance > 0) totalOutstanding += client.balance;
      if (paymentDue) paymentDueCount += 1;
      if (followUpOverdue) followUpOverdueCount += 1;
    });

    return {
      totalClients: crmClients.length,
      totalOutstanding,
      paymentDueCount,
      followUpOverdueCount,
    };
  }, [clientsWithAlerts, crmClients.length]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clientsWithAlerts.filter(({ client, paymentDue, followUpOverdue }) => {
      const normalizedStatus = (client.status ?? '').trim().toLowerCase();
      if (statusFilter === 'Alerts') {
        if (!paymentDue && !followUpOverdue) return false;
      } else if (statusFilter === 'Client') {
        if (normalizedStatus !== 'client') return false;
      } else if (statusFilter === 'Lead') {
        if (normalizedStatus !== 'lead') return false;
      } else if (statusFilter === 'Prospect') {
        if (normalizedStatus !== 'prospect') return false;
      }

      if (!q) return true;
      return (
        client.name.toLowerCase().includes(q) ||
        client.property.toLowerCase().includes(q) ||
        (client.agentName || '').toLowerCase().includes(q) ||
        client.phone.toLowerCase().includes(q) ||
        client.email.toLowerCase().includes(q)
      );
    });
  }, [clientsWithAlerts, statusFilter, searchQuery]);

  const activeActivityClient = useMemo(() => {
    if (!activityClient) return null;
    return crmClients.find((c) => c.id === activityClient.id) ?? activityClient;
  }, [activityClient, crmClients]);

  const activeClientPastActivities = useMemo<CrmActivityItem[]>(() => {
    if (!activeActivityClient) return [];
    if (Object.prototype.hasOwnProperty.call(clientActivitiesById, activeActivityClient.id)) {
      return clientActivitiesById[activeActivityClient.id] ?? [];
    }
    return activeActivityClient.activities;
  }, [activeActivityClient, clientActivitiesById]);

  const allActivityItems = useMemo<CrmActivityItem[]>(() => {
    const base = crmActivities.length > 0 ? crmActivities : crmClients.flatMap((c) => c.activities);
    if (activityFilter === 'All') return base;
    return base.filter(
      (act) => act.type.trim().toLowerCase() === activityFilter.toLowerCase()
    );
  }, [crmActivities, crmClients, activityFilter]);

  const resetAddClientForm = () => {
    setClientName('');
    setPhone('');
    setEmail('');
    setPropertyName('');
    setAgentName(state.me.name || '');
    setTotalAmountInput('');
    setLeadStatus('Lead');
    setPaymentType('Installment');
    setNextDueDate('');
    setNextDueAmountInput('');
    setClientNotes('');
    setLeadFormError(null);
  };

  const openPaymentModal = (client: CrmClient) => {
    setPaymentClient(client);
    setPaymentAmount(
      client.nextDueAmount > 0
        ? String(client.nextDueAmount)
        : client.balance > 0
          ? String(client.balance)
          : ''
    );
    setPaymentMethod('Bank Transfer');
    setPaymentNotes('');
    setPaymentFormError(null);
  };

  const activityClientId = activityClient?.id ?? null;

  useEffect(() => {
    if (activityClientId) {
      void loadClientActivities(activityClientId);
    }
  }, [activityClientId, loadClientActivities]);

  const openActivityModal = (client: CrmClient) => {
    setActivityClient(client);
    setActivityType('Call');
    setActivityNotes('');
    setActivityFormError(null);
  };

  const openContactModal = (client: CrmClient) => {
    setCopiedContactField(null);
    setContactClient(client);
  };

  const copyContactText = async (fieldKey: string, value: string) => {
    if (!value) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedContactField(fieldKey);
      window.setTimeout(() => {
        setCopiedContactField((prev) => (prev === fieldKey ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission fallback failure
    }
  };

  const handleAddClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadFormError(null);

    if (!clientName.trim()) {
      setLeadFormError('Client Name is required.');
      return;
    }

    const totalAmount = totalAmountInput.trim() ? Number(totalAmountInput) : 0;
    const nextDueAmount = nextDueAmountInput.trim() ? Number(nextDueAmountInput) : 0;

    if (!Number.isFinite(totalAmount) || totalAmount < 0) {
      setLeadFormError('Please enter a valid Total Amount.');
      return;
    }
    if (!Number.isFinite(nextDueAmount) || nextDueAmount < 0) {
      setLeadFormError('Please enter a valid Next Due Amount.');
      return;
    }

    const ok = await createCrmClient({
      name: clientName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      property: propertyName.trim(),
      agentName: agentName.trim() || state.me.name || '',
      totalAmount,
      status: leadStatus,
      paymentType,
      nextDueDate: nextDueDate.trim(),
      nextDueAmount,
      notes: clientNotes.trim() || undefined,
    });

    if (ok) {
      resetAddClientForm();
      setShowAddClientModal(false);
    }
  };

  const handleLogPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentClient) return;
    setPaymentFormError(null);

    const parsedAmount = Number(paymentAmount);
    if (!paymentAmount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setPaymentFormError('Please enter a valid payment amount greater than 0.');
      return;
    }

    const ok = await logCrmPayment({
      clientId: paymentClient.id,
      clientName: paymentClient.name,
      amount: parsedAmount,
      method: paymentMethod,
      notes: paymentNotes.trim(),
    });

    if (ok) {
      setPaymentClient(null);
    }
  };

  const handleLogActivitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeActivityClient) return;
    setActivityFormError(null);

    if (!activityNotes.trim()) {
      setActivityFormError('Please enter notes for this interaction.');
      return;
    }

    const ok = await logCrmActivity({
      clientId: activeActivityClient.id,
      clientName: activeActivityClient.name,
      type: activityType,
      notes: activityNotes.trim(),
    });

    if (ok) {
      setActivityNotes('');
    }
  };

  const leadCount = crmClients.filter((c) => c.status.trim().toLowerCase() === 'lead').length;
  const prospectCount = crmClients.filter(
    (c) => c.status.trim().toLowerCase() === 'prospect'
  ).length;
  const clientCount = crmClients.filter((c) => c.status.trim().toLowerCase() === 'client').length;
  const alertsCount = clientsWithAlerts.filter((x) => x.paymentDue || x.followUpOverdue).length;

  const clientFilterTabs: { id: ClientFilter; label: string }[] = [
    { id: 'All', label: `All (${crmClients.length})` },
    { id: 'Lead', label: `Lead (${leadCount})` },
    { id: 'Prospect', label: `Prospect (${prospectCount})` },
    { id: 'Client', label: `Client (${clientCount})` },
    { id: 'Alerts', label: `Alerts (${alertsCount})` },
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface text-balance">
            Client / CRM
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Client pipeline, property deals, payments, and agent follow-ups
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadCrmClients()}
            disabled={isLoadingCrm}
            className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-2 px-2.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isLoadingCrm ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => {
              resetAddClientForm();
              setShowAddClientModal(true);
            }}
            className="min-h-10 bg-primary text-on-primary rounded-md px-4 py-2 font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            + Add Client
          </button>
        </div>
      </section>

      {/* CRM Overview Metrics */}
      <section aria-label="CRM summary" className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">Total Clients</span>
          <span className="font-metric text-metric-sm text-on-card tabular-nums">
            {summaryStats.totalClients}
          </span>
        </div>
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">
            Outstanding Balance
          </span>
          <span className="font-metric text-metric-sm text-on-card tabular-nums">
            {formatCurrencyAmount(summaryStats.totalOutstanding)}
          </span>
        </div>
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">Payment Due</span>
          <span
            className={`font-metric text-metric-sm tabular-nums ${
              summaryStats.paymentDueCount > 0 ? 'text-error' : 'text-on-card'
            }`}
          >
            {summaryStats.paymentDueCount}
          </span>
        </div>
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">
            Follow-up Overdue
          </span>
          <span
            className={`font-metric text-metric-sm tabular-nums ${
              summaryStats.followUpOverdueCount > 0 ? 'text-on-warning-container' : 'text-on-card'
            }`}
          >
            {summaryStats.followUpOverdueCount}
          </span>
        </div>
      </section>

      {crmError && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm">{crmError}</p>
          <button
            type="button"
            onClick={() => void loadCrmClients()}
            disabled={isLoadingCrm}
            className="shrink-0 font-label text-label-md underline hover:opacity-80 disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Section 1: Clients & Deals */}
      <section className="flex flex-col gap-gutter-md" aria-labelledby="crm-clients-heading">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 id="crm-clients-heading" className="font-headline text-headline-md text-on-surface">
              Clients &amp; Property Deals
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Track property allocations, installment plans, balances, and agent follow-ups
            </p>
          </div>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search client, property, agent, or phone..."
            aria-label="Search clients"
            className="w-full md:w-72 min-h-10 rounded-md border border-outline bg-card px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
          />
        </div>

        {/* Filter Bar */}
        <div
          className="flex flex-wrap gap-gutter-sm"
          role="group"
          aria-label="Filter clients by status"
        >
          {clientFilterTabs.map((tab) => {
            const isSelected = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center min-h-9 rounded-md px-3.5 py-2 transition-colors duration-120 ease-out whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-card text-on-card shadow-sm hover:bg-secondary-container'
                }`}
              >
                <span className="font-label text-label-md">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {isLoadingCrm && crmClients.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md animate-pulse">
            <div className="h-44 rounded-lg bg-card/65 border border-outline-variant" />
            <div className="h-44 rounded-lg bg-card/65 border border-outline-variant" />
          </div>
        ) : crmClients.length === 0 ? (
          <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center flex flex-col items-center gap-2">
            <p className="font-title text-title-sm text-on-card">No clients yet</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Add a client or lead to track property deals, installment payments, and site visits.
            </p>
            <button
              type="button"
              onClick={() => {
                resetAddClientForm();
                setShowAddClientModal(true);
              }}
              className="mt-1 min-h-10 bg-primary text-on-primary rounded-md px-4 py-2 font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-90"
            >
              + Add Client
            </button>
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center">
            <p className="font-title text-title-sm text-on-card">No matching clients</p>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              Try clearing your search or switching status filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {filteredClients.map(({ client, paymentDue, followUpOverdue }) => {
              const agentLabel = client.agentName || 'Unassigned';
              const dueDateDisplay = formatDateLabel(client.nextDueDate);
              const lastActivityDisplay = formatDateLabel(client.lastActivityAt);

              return (
                <article
                  key={client.id}
                  className={`bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-3 ${
                    paymentDue ? 'border-2 border-error' : 'border border-outline-variant'
                  }`}
                >
                  {/* Top Row: Client Name, Property, Agent & Status */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex flex-col gap-1">
                      <h3 className="font-title text-title-md text-on-card truncate">
                        {client.name}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-variant truncate">
                        <span className="font-label text-label-sm text-on-card">Property:</span>{' '}
                        {client.property || 'Not specified'}
                      </p>
                      <div className="inline-flex items-center self-start rounded-sm bg-secondary-container text-on-secondary-container border border-outline px-2 py-0.5 mt-0.5 max-w-full">
                        <span className="font-label text-label-sm truncate">
                          Agent: {agentLabel}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span
                          className={`inline-block rounded-sm px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap ${getCrmStatusBadgeClasses(
                            client.status
                          )}`}
                        >
                          {client.status}
                        </span>
                        {client.paymentStatus && (
                          <span
                            className={`inline-block rounded-sm px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap ${getPaymentStatusBadgeClasses(
                              client.paymentStatus
                            )}`}
                          >
                            {client.paymentStatus}
                          </span>
                        )}
                      </div>
                      {client.paymentType && (
                        <span className="inline-block rounded-sm bg-surface border border-outline-variant text-on-surface-variant px-2 py-0.5 font-label text-label-sm whitespace-nowrap">
                          {client.paymentType}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Contact Metadata */}
                  <div className="grid grid-cols-2 gap-2.5 rounded-md bg-surface/65 px-3 py-2.5 border border-outline-variant/60">
                    <div className="min-w-0">
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Phone
                      </span>
                      <span className="block font-body text-body-sm text-on-card truncate tabular-nums">
                        {client.phone || '—'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Email
                      </span>
                      <span className="block font-body text-body-sm text-on-card truncate">
                        {client.email || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Alert Badges */}
                  {(paymentDue || followUpOverdue) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {paymentDue && (
                        <span
                          role="status"
                          className="inline-flex items-center rounded-sm px-2.5 py-0.5 bg-error-container text-on-error-container border border-error/30 font-label text-label-sm whitespace-nowrap"
                        >
                          Payment Due
                        </span>
                      )}
                      {followUpOverdue && (
                        <span
                          role="status"
                          className="inline-flex items-center rounded-sm px-2.5 py-0.5 bg-warning-container text-on-warning-container font-label text-label-sm whitespace-nowrap"
                        >
                          Follow-up Overdue
                        </span>
                      )}
                    </div>
                  )}

                  {/* Financial Totals */}
                  <div className="grid grid-cols-3 gap-2 pt-2 pb-2 border-y border-outline-variant">
                    <div className="min-w-0">
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Total Amount
                      </span>
                      <span className="block font-metric text-title-sm text-on-card tabular-nums mt-0.5">
                        {formatCurrencyAmount(client.totalAmount)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Amount Paid
                      </span>
                      <span className="block font-metric text-title-sm text-success tabular-nums mt-0.5">
                        {formatCurrencyAmount(client.amountPaid)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Balance
                      </span>
                      <span
                        className={`block font-metric text-title-sm tabular-nums mt-0.5 ${
                          client.balance > 0 ? 'text-error' : 'text-on-card'
                        }`}
                      >
                        {formatCurrencyAmount(client.balance)}
                      </span>
                    </div>
                  </div>

                  {(dueDateDisplay ||
                    client.nextDueAmount > 0 ||
                    lastActivityDisplay ||
                    client.notes) && (
                    <div className="flex flex-col gap-1 text-body-sm text-on-surface-variant">
                      {(dueDateDisplay || client.nextDueAmount > 0) && (
                        <p className="tabular-nums">
                          <span className="font-label text-label-md text-on-card">Next Due:</span>{' '}
                          {dueDateDisplay || 'Scheduled'}
                          {client.nextDueAmount > 0
                            ? ` (${formatCurrencyAmount(client.nextDueAmount)})`
                            : ''}
                        </p>
                      )}
                      {lastActivityDisplay && (
                        <p className="tabular-nums">
                          <span className="font-label text-label-md text-on-card">
                            Last Activity:
                          </span>{' '}
                          {lastActivityDisplay}
                        </p>
                      )}
                      {client.notes && (
                        <p className="text-on-card line-clamp-2 text-pretty">{client.notes}</p>
                      )}
                    </div>
                  )}

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 mt-auto pt-1">
                    <button
                      type="button"
                      onClick={() => openContactModal(client)}
                      aria-label={`View contact details for ${client.name}`}
                      className="inline-flex items-center gap-1.5 min-h-9 rounded-md px-3 py-2 bg-surface text-on-card border border-outline font-label text-label-md whitespace-nowrap shrink-0 hover:bg-secondary-container transition-colors"
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      <span>Contact</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openActivityModal(client)}
                      className="min-h-9 rounded-md px-3.5 py-2 bg-secondary-container text-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
                    >
                      View/Log Activity
                    </button>
                    {client.balance > 0 && (
                      <button
                        type="button"
                        onClick={() => openPaymentModal(client)}
                        className="min-h-9 rounded-md px-3.5 py-2 bg-primary text-on-primary font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
                      >
                        Log Payment
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Activity Log */}
      <section className="flex flex-col gap-gutter-md" aria-labelledby="crm-activity-heading">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 id="crm-activity-heading" className="font-headline text-headline-md text-on-surface">
              Client Activity Log
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Recent calls, WhatsApp check-ins, meetings, and site visits
            </p>
          </div>
          <div
            className="flex flex-wrap gap-gutter-xs"
            role="group"
            aria-label="Filter activity log by type"
          >
            {(['All', ...ACTIVITY_TYPES] as ActivityTypeFilter[]).map((type) => {
              const selected = activityFilter === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActivityFilter(type)}
                  className={`inline-flex items-center min-h-8 rounded-md px-3 py-1.5 font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? 'bg-primary text-on-primary'
                      : 'bg-card text-on-card shadow-sm hover:bg-secondary-container'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        {allActivityItems.length === 0 ? (
          <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center">
            <p className="font-title text-title-sm text-on-card">No client activities logged yet</p>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              Use View/Log Activity on any client card to record calls, WhatsApp updates, or site
              visits.
            </p>
          </div>
        ) : (
          <div className="bg-card text-on-card rounded-lg shadow-sm border border-outline-variant divide-y divide-outline-variant overflow-hidden">
            {allActivityItems.map((act) => {
              const matchedClient = crmClients.find(
                (c) =>
                  (act.clientId && c.id === act.clientId) ||
                  (act.clientName && c.name.toLowerCase() === act.clientName.toLowerCase())
              );
              return (
                <div
                  key={`${act.clientId ?? 'c'}-${act.id}-${act.createdAt}`}
                  className="p-gutter-lg flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block rounded-sm px-2 py-0.5 font-label text-label-sm whitespace-nowrap ${getActivityTypeClasses(
                          act.type
                        )}`}
                      >
                        {act.type}
                      </span>
                      {act.clientName && (
                        <span className="font-title text-title-sm text-on-card">
                          {act.clientName}
                        </span>
                      )}
                      {act.loggedBy && (
                        <span className="font-body text-body-sm text-on-surface-variant">
                          by {act.loggedBy}
                        </span>
                      )}
                    </div>
                    {act.notes && (
                      <p className="font-body text-body-sm text-on-card text-pretty">{act.notes}</p>
                    )}
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    {act.createdAt && (
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatDateLabel(act.createdAt)}
                      </span>
                    )}
                    {matchedClient && (
                      <button
                        type="button"
                        onClick={() => openActivityModal(matchedClient)}
                        className="font-label text-label-md text-primary hover:underline whitespace-nowrap shrink-0"
                      >
                        Log follow-up
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Client Modal */}
      {showAddClientModal && (
        <CrmModal
          title="Add Client"
          subtitle="Register a new property lead, prospect, or client"
          disabled={isSavingCrm}
          onClose={() => setShowAddClientModal(false)}
        >
          <form onSubmit={handleAddClientSubmit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Client Name</span>
              <input
                type="text"
                required
                placeholder="Full name or organization"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                disabled={isSavingCrm}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Phone</span>
                <input
                  type="tel"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Email</span>
                <input
                  type="email"
                  placeholder="client@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Property / Estate
                </span>
                <input
                  type="text"
                  placeholder="e.g. Plot 14 Guzape Phase II"
                  value={propertyName}
                  onChange={(e) => setPropertyName(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Agent</span>
                <input
                  type="text"
                  placeholder="Assigned agent"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Status</span>
                <select
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value as CrmClientStatus)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                >
                  {CLIENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Payment Type
                </span>
                <select
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value as CrmPaymentType)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                >
                  {PAYMENT_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Total Amount
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={totalAmountInput}
                  onChange={(e) => setTotalAmountInput(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Next Due Date
                </span>
                <input
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Next Due Amount
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={nextDueAmountInput}
                  onChange={(e) => setNextDueAmountInput(e.target.value)}
                  disabled={isSavingCrm}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">
                Notes (optional)
              </span>
              <textarea
                rows={2}
                placeholder="Client preferences, site inspection summary, or deal terms..."
                value={clientNotes}
                onChange={(e) => setClientNotes(e.target.value)}
                disabled={isSavingCrm}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>

            {leadFormError && (
              <div
                role="alert"
                className="bg-error-container text-on-error-container rounded-md px-3 py-2 font-body text-body-sm"
              >
                {leadFormError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isSavingCrm}
                onClick={() => setShowAddClientModal(false)}
                className="min-h-10 rounded-md px-4 py-2 bg-secondary-container text-on-secondary-container font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-85 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingCrm}
                className="min-h-10 rounded-md px-4 py-2 bg-primary text-on-primary font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50"
              >
                {isSavingCrm ? 'Saving...' : 'Save Client'}
              </button>
            </div>
          </form>
        </CrmModal>
      )}

      {/* Log Payment Modal */}
      {paymentClient && (
        <CrmModal
          title="Log Payment"
          subtitle={`${paymentClient.name} · Outstanding balance: ${formatCurrencyAmount(
            paymentClient.balance
          )}`}
          disabled={isSavingCrm}
          onClose={() => setPaymentClient(null)}
        >
          <form onSubmit={handleLogPaymentSubmit} className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Amount</span>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                placeholder="Enter payment amount"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                disabled={isSavingCrm}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Method</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as CrmPaymentMethod)}
                disabled={isSavingCrm}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Notes</span>
              <textarea
                rows={3}
                placeholder="Receipt number, bank transfer reference, or payment note..."
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                disabled={isSavingCrm}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>

            {paymentFormError && (
              <div
                role="alert"
                className="bg-error-container text-on-error-container rounded-md px-3 py-2 font-body text-body-sm"
              >
                {paymentFormError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isSavingCrm}
                onClick={() => setPaymentClient(null)}
                className="min-h-10 rounded-md px-4 py-2 bg-secondary-container text-on-secondary-container font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-85 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingCrm}
                className="min-h-10 rounded-md px-4 py-2 bg-primary text-on-primary font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50"
              >
                {isSavingCrm ? 'Recording...' : 'Submit Payment'}
              </button>
            </div>
          </form>
        </CrmModal>
      )}

      {/* View / Log Activity Modal */}
      {activeActivityClient && (
        <CrmModal
          title="Client Activity Log"
          subtitle={`${activeActivityClient.name}${
            activeActivityClient.property ? ` · ${activeActivityClient.property}` : ''
          }`}
          disabled={isSavingCrm}
          onClose={() => setActivityClient(null)}
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-on-surface-variant">
                Past Activities ({activeClientPastActivities.length})
              </span>
              <button
                type="button"
                disabled={isLoadingClientActivities}
                onClick={() => void loadClientActivities(activeActivityClient.id)}
                className="font-label text-label-sm text-primary hover:underline disabled:opacity-50"
              >
                {isLoadingClientActivities ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            {clientActivitiesError && (
              <div
                role="alert"
                className="rounded-md bg-error-container text-on-error-container px-3 py-2 font-body text-body-sm flex items-center justify-between gap-2"
              >
                <span>{clientActivitiesError}</span>
                <button
                  type="button"
                  onClick={() => void loadClientActivities(activeActivityClient.id)}
                  className="font-label text-label-sm underline shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {isLoadingClientActivities && activeClientPastActivities.length === 0 ? (
              <div className="rounded-md bg-surface border border-outline-variant p-3 text-body-sm text-on-surface-variant">
                Loading past activities...
              </div>
            ) : activeClientPastActivities.length === 0 ? (
              <div className="rounded-md bg-surface border border-outline-variant p-3 text-body-sm text-on-surface-variant">
                No past interactions recorded for this client yet.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-md border border-outline-variant divide-y divide-outline-variant bg-surface">
                {activeClientPastActivities.map((act, idx) => (
                  <div key={`${act.id}-${idx}`} className="p-3 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-block rounded-sm px-2 py-0.5 font-label text-label-sm whitespace-nowrap ${getActivityTypeClasses(
                            act.type
                          )}`}
                        >
                          {act.type}
                        </span>
                        <span className="font-label text-label-sm text-on-card">
                          Agent: {act.loggedBy || '—'}
                        </span>
                      </div>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {act.createdAt ? formatDateLabel(act.createdAt) : '—'}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-card text-pretty">
                      {act.notes || 'No notes provided.'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleLogActivitySubmit}
            className="flex flex-col gap-3 pt-2 border-t border-outline-variant"
          >
            <h3 className="font-title text-title-sm text-on-card">Log New Activity</h3>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Type</span>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as CrmActivityType)}
                disabled={isSavingCrm}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Notes</span>
              <textarea
                rows={3}
                required
                placeholder="Summarize call outcome, site inspection feedback, or next steps..."
                value={activityNotes}
                onChange={(e) => setActivityNotes(e.target.value)}
                disabled={isSavingCrm}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>

            {activityFormError && (
              <div
                role="alert"
                className="bg-error-container text-on-error-container rounded-md px-3 py-2 font-body text-body-sm"
              >
                {activityFormError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isSavingCrm}
                onClick={() => setActivityClient(null)}
                className="min-h-10 rounded-md px-4 py-2 bg-secondary-container text-on-secondary-container font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-85 disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSavingCrm}
                className="min-h-10 rounded-md px-4 py-2 bg-primary text-on-primary font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50"
              >
                {isSavingCrm ? 'Saving...' : 'Log Activity'}
              </button>
            </div>
          </form>
        </CrmModal>
      )}

      {/* Client Contact Modal */}
      {contactClient && (
        <CrmModal
          title="Client Contact"
          subtitle={[contactClient.property, contactClient.paymentType].filter(Boolean).join(' · ') || 'Copy contact details'}
          onClose={() => setContactClient(null)}
        >
          <div className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant bg-surface">
            {[
              { key: 'name', label: 'Client Name', value: contactClient.name, tabular: false },
              { key: 'phone', label: 'Phone', value: contactClient.phone, tabular: true },
              { key: 'email', label: 'Email', value: contactClient.email, tabular: false },
              { key: 'property', label: 'Property', value: contactClient.property, tabular: false },
              {
                key: 'paymentType',
                label: 'Payment Type',
                value: contactClient.paymentType ?? '',
                tabular: false,
              },
              {
                key: 'agent',
                label: 'Agent',
                value: contactClient.agentName ?? '',
                tabular: false,
              },
            ].map((field) => {
              const hasValue = Boolean(field.value && field.value.trim());
              const isCopied = copiedContactField === field.key;
              return (
                <div key={field.key} className="p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="block font-label text-label-sm text-on-surface-variant">
                      {field.label}
                    </span>
                    <p
                      className={`font-body text-body-md mt-0.5 break-words ${
                        hasValue ? 'text-on-card select-all' : 'text-on-surface-variant'
                      } ${field.tabular ? 'tabular-nums' : ''}`}
                    >
                      {hasValue ? field.value : 'Not provided'}
                    </p>
                  </div>
                  {hasValue && (
                    <button
                      type="button"
                      onClick={() => void copyContactText(field.key, field.value)}
                      className={`min-h-8 rounded-md px-3 py-1.5 font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
                        isCopied
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-card text-on-card border border-outline hover:bg-secondary-container'
                      }`}
                    >
                      {isCopied ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const summaryLines = [
                  `Client: ${contactClient.name}`,
                  contactClient.phone ? `Phone: ${contactClient.phone}` : '',
                  contactClient.email ? `Email: ${contactClient.email}` : '',
                  contactClient.property ? `Property: ${contactClient.property}` : '',
                  contactClient.paymentType ? `Payment Type: ${contactClient.paymentType}` : '',
                  contactClient.agentName ? `Agent: ${contactClient.agentName}` : '',
                ]
                  .filter(Boolean)
                  .join('\n');
                void copyContactText('all', summaryLines);
              }}
              className={`min-h-10 rounded-md px-4 py-2 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors ${
                copiedContactField === 'all'
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-secondary-container text-on-secondary-container hover:opacity-85'
              }`}
            >
              {copiedContactField === 'all' ? 'Copied All' : 'Copy All'}
            </button>
            <button
              type="button"
              onClick={() => setContactClient(null)}
              className="min-h-10 rounded-md px-4 py-2 bg-primary text-on-primary font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90"
            >
              Close
            </button>
          </div>
        </CrmModal>
      )}
    </div>
  );
};
