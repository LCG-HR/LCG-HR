import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  matchesBranchLocation,
  normalizeBranchLocationLabel,
  type RequisitionCategory,
  type RequisitionItem,
  type RequisitionType,
  type UploadedDocument,
} from '../types/hub';

function getRequisitionTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

type ReqFilter = 'all' | 'pending' | 'approved' | 'rejected';

const REQUISITION_TYPES: RequisitionType[] = [
  'Petty Cash',
  'Major Payment',
  'Payroll',
  'Asset Purchase',
];

const REQUISITION_CATEGORIES: RequisitionCategory[] = [
  'Raw Materials',
  'Packaging',
  'Logistics',
  'Marketing',
  'Office Supplies',
];

function formatAmount(amount: number | string): string {
  if (typeof amount === 'number') {
    return Number.isFinite(amount)
      ? amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '0.00';
  }
  const str = String(amount).trim();
  if (!str) return '0.00';
  const cleaned = Number(str.replace(/,/g, ''));
  if (Number.isFinite(cleaned) && /^[0-9.,\s-]+$/.test(str)) {
    return cleaned.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return str;
}

function getStatusClasses(status: string): string {
  const s = status.trim().toLowerCase();
  if (s.includes('approve') || s === 'paid' || s === 'completed' || s === 'disbursed') {
    return 'bg-success-container text-on-success-container';
  }
  if (s.includes('reject') || s.includes('declin') || s.includes('cancel')) {
    return 'bg-error-container text-on-error-container';
  }
  if (s.includes('pending') || s.includes('review')) {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-secondary-container text-on-secondary-container';
}

function matchesFilter(item: RequisitionItem, filter: ReqFilter): boolean {
  if (filter === 'all') return true;
  const s = item.status.trim().toLowerCase();
  if (filter === 'pending') return s.includes('pending') || s.includes('review');
  if (filter === 'approved') {
    return s.includes('approve') || s === 'paid' || s === 'completed' || s === 'disbursed';
  }
  if (filter === 'rejected') {
    return s.includes('reject') || s.includes('declin') || s.includes('cancel');
  }
  return true;
}

export const RequisitionsScreen: React.FC = () => {
  const {
    state,
    selectedLocation,
    requisitions,
    isLoadingRequisitions,
    requisitionsError,
    isSubmittingRequisition,
    decidingReqId,
    loadRequisitions,
    createRequisition,
    decideRequisition,
    uploadDocument,
  } = useHubStore();

  const [reqType, setReqType] = useState<RequisitionType>('Petty Cash');
  const [reqCategory, setReqCategory] = useState<RequisitionCategory>('Raw Materials');
  const [reqDate, setReqDate] = useState<string>(() => getRequisitionTodayIso());
  const [amountInput, setAmountInput] = useState<string>('');
  const [purposeInput, setPurposeInput] = useState<string>('');
  const [notesInput, setNotesInput] = useState<string>('');
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocument[]>([]);
  const [isUploadingDoc, setIsUploadingDoc] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ReqFilter>('all');

  useEffect(() => {
    void loadRequisitions(false);
  }, [loadRequisitions]);

  const roleLower = state.me.role.trim().toLowerCase();
  const isStaff = roleLower === 'staff';
  const isSupervisor = roleLower === 'supervisor';
  const isDirector = roleLower === 'director';
  const isGM = state.me.name.includes('GM') || /\bgm\b/i.test(state.me.name);

  const canApproveItem = useCallback(
    (item: RequisitionItem): boolean => {
      if (isStaff) return false;
      const statusLower = item.status.trim().toLowerCase();
      if (isSupervisor && statusLower === 'pending hod') {
        return true;
      }
      if (isGM && statusLower === 'pending gm') {
        return true;
      }
      if (isDirector && statusLower === 'pending directors') {
        return true;
      }
      return false;
    },
    [isStaff, isSupervisor, isGM, isDirector]
  );

  const hasAnyBranchLocation = useMemo(
    () => requisitions.some((item) => Boolean(normalizeBranchLocationLabel(item.location))),
    [requisitions]
  );

  const branchScopedRequisitions = useMemo(
    () =>
      requisitions.filter((item) =>
        matchesBranchLocation(item.location, selectedLocation, hasAnyBranchLocation)
      ),
    [requisitions, selectedLocation, hasAnyBranchLocation]
  );

  const pendingActionCount = useMemo(
    () => branchScopedRequisitions.filter((item) => canApproveItem(item)).length,
    [branchScopedRequisitions, canApproveItem]
  );

  const filteredRequisitions = useMemo(
    () => branchScopedRequisitions.filter((item) => matchesFilter(item, statusFilter)),
    [branchScopedRequisitions, statusFilter]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsUploadingDoc(true);
    try {
      const doc = await uploadDocument(file, 'requisition');
      setUploadedDocs((prev) => [doc, ...prev]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Number(amountInput);
    if (!amountInput.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid amount greater than 0.');
      return;
    }
    if (!purposeInput.trim()) {
      setFormError('Please provide the purpose for this requisition.');
      return;
    }

    const baseNotes = isSupervisor ? notesInput.trim() : '';
    const docLinksNote =
      uploadedDocs.length > 0
        ? uploadedDocs.map((d) => `Document (${d.name}): ${d.url}`).join('\n')
        : '';
    const combinedNotes = [baseNotes, docLinksNote].filter(Boolean).join('\n');

    const ok = await createRequisition(
      reqType,
      reqCategory,
      parsedAmount,
      purposeInput.trim(),
      combinedNotes || undefined,
      reqDate.trim() || undefined
    );
    if (ok) {
      setAmountInput('');
      setPurposeInput('');
      setNotesInput('');
      setReqDate(getRequisitionTodayIso());
      setReqType('Petty Cash');
      setReqCategory('Raw Materials');
    }
  };

  const handleDecision = async (reqId: string, decision: 'approve' | 'reject') => {
    const note = (decisionNotes[reqId] ?? '').trim();
    await decideRequisition(reqId, decision, note);
    setDecisionNotes((prev) => {
      if (!(reqId in prev)) return prev;
      const next = { ...prev };
      delete next[reqId];
      return next;
    });
  };

  const filterTabs: { id: ReqFilter; label: string }[] = [
    { id: 'all', label: `All (${branchScopedRequisitions.length})` },
    { id: 'pending', label: 'Pending' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
  ];

  const subtitle = isDirector
    ? pendingActionCount > 0
      ? `${pendingActionCount} awaiting Directors approval`
      : 'Expense requests and Director approvals'
    : isGM
      ? pendingActionCount > 0
        ? `${pendingActionCount} awaiting GM approval`
        : 'Expense requests and GM approvals'
      : isSupervisor
        ? pendingActionCount > 0
          ? `${pendingActionCount} awaiting HOD approval`
          : 'Expense requests and HOD approvals'
        : 'Submit and track your expense requisitions';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <section className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface text-balance">
            Requisitions
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadRequisitions()}
          disabled={isLoadingRequisitions}
          className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-1.5 px-2 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {isLoadingRequisitions ? 'Refreshing...' : 'Refresh'}
        </button>
      </section>

      <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-12 md:items-start">
        {/* Create Requisition Form */}
        <section className="md:col-span-5 bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-sm text-on-card">New requisition</h2>
            <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
              Submit an expense request for approval
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Type</span>
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as RequisitionType)}
                disabled={isSubmittingRequisition}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              >
                {REQUISITION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Category</span>
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as RequisitionCategory)}
                disabled={isSubmittingRequisition}
                className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              >
                {REQUISITION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Amount</span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  placeholder="Enter amount"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  disabled={isSubmittingRequisition}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">Date</span>
                <input
                  type="date"
                  value={reqDate}
                  onChange={(e) => setReqDate(e.target.value)}
                  disabled={isSubmittingRequisition}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">Purpose</span>
              <textarea
                rows={3}
                required
                placeholder="Describe what this requisition covers..."
                value={purposeInput}
                onChange={(e) => setPurposeInput(e.target.value)}
                disabled={isSubmittingRequisition}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
              />
            </label>

            {isSupervisor && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Notes (HOD)
                </span>
                <textarea
                  rows={2}
                  placeholder="Optional HOD notes or budget context..."
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  disabled={isSubmittingRequisition}
                  className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>
            )}

            {/* Supporting Document Upload */}
            <div className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Supporting Document
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e)}
                />
                <button
                  type="button"
                  disabled={isUploadingDoc || isSubmittingRequisition}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-8 rounded-md px-3 py-1.5 bg-secondary-container text-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 disabled:opacity-50"
                >
                  {isUploadingDoc ? 'Uploading...' : 'Upload Document'}
                </button>
              </div>
              {uploadError && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {uploadError}
                </p>
              )}
              {uploadedDocs.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {uploadedDocs.map((doc, idx) => (
                    <li key={`${doc.url}-${idx}`} className="flex items-center justify-between gap-2 text-body-sm">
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
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="bg-error-container text-on-error-container rounded-md px-3 py-2 font-body text-body-sm"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingRequisition || isUploadingDoc}
              className="w-full min-h-11 bg-primary text-on-primary rounded-md px-4 py-2.5 font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {isSubmittingRequisition ? 'Submitting...' : 'Submit requisition'}
            </button>
          </form>
        </section>

        {/* Requisitions List */}
        <section className="md:col-span-7 flex flex-col gap-gutter-md">
          {/* Status Filter Bar */}
          <div
            className="flex flex-wrap gap-gutter-sm"
            role="group"
            aria-label="Filter requisitions by status"
          >
            {filterTabs.map((tab) => {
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

          {requisitionsError && (
            <div
              role="alert"
              className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3"
            >
              <p className="font-body text-body-sm">{requisitionsError}</p>
              <button
                type="button"
                onClick={() => void loadRequisitions()}
                disabled={isLoadingRequisitions}
                className="shrink-0 font-label text-label-md underline hover:opacity-80 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {isLoadingRequisitions && requisitions.length === 0 ? (
            <div className="bg-card/65 border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-3 animate-pulse">
              <div className="h-5 w-40 rounded-sm bg-secondary-container" />
              <div className="h-14 w-full rounded-md bg-secondary-container/70" />
              <div className="h-14 w-full rounded-md bg-secondary-container/70" />
            </div>
          ) : branchScopedRequisitions.length === 0 ? (
            <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm text-center">
              <p className="font-title text-title-sm text-on-card">No requisitions yet</p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Submitted expense requisitions will appear here.
              </p>
            </div>
          ) : filteredRequisitions.length === 0 ? (
            <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm text-center">
              <p className="font-title text-title-sm text-on-card">
                No requisitions match this filter
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Switch status filters to view other requisitions.
              </p>
            </div>
          ) : (
            <div className="bg-card text-on-card rounded-lg shadow-sm border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              {filteredRequisitions.map((item) => {
                const showDecisionActions = canApproveItem(item);
                const isDecidingThis = decidingReqId === item.reqId;
                const metadataParts = [
                  item.requestedBy,
                  item.dept,
                  item.createdAt,
                ].filter(Boolean);
                const showNotesOnCard =
                  isSupervisor || ((isGM || isDirector) && Boolean(item.notes));

                return (
                  <article
                    key={item.id}
                    className="p-gutter-lg flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-label text-label-md text-on-surface-variant tabular-nums">
                            {item.reqId}
                          </span>
                          <span aria-hidden="true" className="text-on-surface-variant">
                            ·
                          </span>
                          <span className="font-title text-title-sm text-on-card">
                            {item.type}
                          </span>
                          {item.category && (
                            <>
                              <span aria-hidden="true" className="text-on-surface-variant">
                                ·
                              </span>
                              <span className="font-body text-body-sm font-medium text-on-surface-variant">
                                {item.category}
                              </span>
                            </>
                          )}
                        </div>
                        {metadataParts.length > 0 && (
                          <p className="font-body text-body-sm text-on-surface-variant">
                            {metadataParts.join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="font-metric text-title-md text-on-card tabular-nums">
                          {formatAmount(item.amount)}
                        </span>
                        <span
                          role="status"
                          className={`inline-block rounded-sm px-2 py-0.5 font-label text-label-sm whitespace-nowrap ${getStatusClasses(item.status)}`}
                        >
                          {item.status}
                        </span>
                      </div>
                    </div>

                    {item.purpose && (
                      <p className="font-body text-body-sm text-on-card text-pretty">
                        {item.purpose}
                      </p>
                    )}

                    {showNotesOnCard && (
                      <p className="font-body text-body-sm text-on-surface-variant text-pretty">
                        <span className="font-label text-label-md text-on-card">Notes:</span>{' '}
                        {item.notes || 'None'}
                      </p>
                    )}

                    {showDecisionActions && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                        <input
                          type="text"
                          aria-label={`Approval note for ${item.reqId}`}
                          placeholder="Add approval note (optional)"
                          value={decisionNotes[item.reqId] ?? ''}
                          onChange={(e) =>
                            setDecisionNotes((prev) => ({
                              ...prev,
                              [item.reqId]: e.target.value,
                            }))
                          }
                          disabled={isDecidingThis}
                          className="flex-1 min-w-0 min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                        />
                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isDecidingThis}
                            onClick={() => void handleDecision(item.reqId, 'reject')}
                            className="min-h-10 rounded-md px-3.5 py-2 bg-error-container text-on-error-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity disabled:opacity-50"
                          >
                            {isDecidingThis ? 'Processing...' : 'Reject'}
                          </button>
                          <button
                            type="button"
                            disabled={isDecidingThis}
                            onClick={() => void handleDecision(item.reqId, 'approve')}
                            className="min-h-10 rounded-md px-3.5 py-2 bg-primary text-on-primary font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity disabled:opacity-50"
                          >
                            {isDecidingThis ? 'Processing...' : 'Approve'}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
