import React, { useEffect, useMemo, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  BRANCH_LOCATION_OPTIONS,
  matchesBranchLocation,
  normalizeBranchLocationLabel,
  type SkincareRecord,
} from '../types/hub';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatAppointmentLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'unscheduled') return 'Unscheduled';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return trimmed;
}

function isUpcomingOrToday(rawDate: string, todayIso: string): boolean {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate.trim());
  if (!isoMatch) return false;
  const iso = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  return iso >= todayIso;
}

export const SkincareScreen: React.FC = () => {
  const {
    skincareRecords,
    isLoadingSkincare,
    skincareError,
    isSavingSkincare,
    selectedLocation,
    loadSkincareData,
    createSkincareRecord,
  } = useHubStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [clientName, setClientName] = useState('');
  const [age, setAge] = useState('');
  const [condition, setCondition] = useState('');
  const [nextAppointment, setNextAppointment] = useState(() => getTodayIso());
  const [location, setLocation] = useState<string>(
    selectedLocation !== 'All Branches' ? selectedLocation : BRANCH_LOCATION_OPTIONS[0]
  );
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    void loadSkincareData(false);
  }, [loadSkincareData]);

  useEffect(() => {
    if (!showCreateModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSavingSkincare) {
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreateModal, isSavingSkincare]);

  const todayIso = getTodayIso();

  const hasAnyLocation = useMemo(
    () => skincareRecords.some((r) => Boolean(normalizeBranchLocationLabel(r.location))),
    [skincareRecords]
  );

  const branchScopedRecords = useMemo(
    () =>
      skincareRecords.filter((rec) =>
        matchesBranchLocation(rec.location, selectedLocation, hasAnyLocation)
      ),
    [skincareRecords, selectedLocation, hasAnyLocation]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return branchScopedRecords;
    return branchScopedRecords.filter(
      (rec) =>
        rec.clientName.toLowerCase().includes(q) ||
        rec.condition.toLowerCase().includes(q) ||
        (rec.phone ?? '').toLowerCase().includes(q) ||
        (rec.location ?? '').toLowerCase().includes(q)
    );
  }, [branchScopedRecords, searchQuery]);

  const upcomingCount = useMemo(
    () =>
      branchScopedRecords.filter((rec) => isUpcomingOrToday(rec.nextAppointment, todayIso)).length,
    [branchScopedRecords, todayIso]
  );

  const resetForm = () => {
    setClientName('');
    setAge('');
    setCondition('');
    setNextAppointment(getTodayIso());
    setLocation(
      selectedLocation !== 'All Branches' ? selectedLocation : BRANCH_LOCATION_OPTIONS[0]
    );
    setPhone('');
    setNotes('');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!clientName.trim()) {
      setFormError('Client Name is required.');
      return;
    }
    if (!condition.trim()) {
      setFormError('Condition is required.');
      return;
    }
    if (!nextAppointment.trim()) {
      setFormError('Next Appointment date is required.');
      return;
    }

    const ok = await createSkincareRecord({
      clientName: clientName.trim(),
      age: age.trim(),
      condition: condition.trim(),
      nextAppointment: nextAppointment.trim(),
      location,
      phone: phone.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    if (ok) {
      resetForm();
      setShowCreateModal(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface text-balance">
            Skincare Clinic
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            B2C skincare consultations, skin conditions, and upcoming client appointments
            {selectedLocation !== 'All Branches' ? ` · ${selectedLocation}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadSkincareData(true)}
            disabled={isLoadingSkincare}
            className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-2 px-2.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isLoadingSkincare ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowCreateModal(true);
            }}
            className="min-h-10 bg-primary text-on-primary rounded-md px-4 py-2 font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            + New Record
          </button>
        </div>
      </section>

      {/* Summary KPIs */}
      <section aria-label="Skincare overview" className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md">
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">Total Clients</span>
          <span className="font-metric text-metric-sm text-on-card tabular-nums">
            {branchScopedRecords.length}
          </span>
        </div>
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">
            Upcoming Visits
          </span>
          <span className="font-metric text-metric-sm text-primary tabular-nums">
            {upcomingCount}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">Active Branch</span>
          <span className="font-title text-title-md text-on-card truncate">{selectedLocation}</span>
        </div>
      </section>

      {skincareError && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm">{skincareError}</p>
          <button
            type="button"
            onClick={() => void loadSkincareData(true)}
            disabled={isLoadingSkincare}
            className="shrink-0 font-label text-label-md underline hover:opacity-80 disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">Client Records</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Showing {filteredRecords.length} of {branchScopedRecords.length} consultation records
          </p>
        </div>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search client name, condition, or phone..."
          aria-label="Search skincare records"
          className="w-full sm:w-72 min-h-10 rounded-md border border-outline bg-card px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
        />
      </section>

      {/* Client Records Grid */}
      {isLoadingSkincare && skincareRecords.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md animate-pulse">
          <div className="h-36 rounded-lg bg-card/65 border border-outline-variant" />
          <div className="h-36 rounded-lg bg-card/65 border border-outline-variant" />
        </div>
      ) : branchScopedRecords.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center flex flex-col items-center gap-2">
          <p className="font-title text-title-sm text-on-card">No skincare records found</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {selectedLocation !== 'All Branches'
              ? `No skincare consultations recorded for ${selectedLocation} yet.`
              : 'Create your first B2C skincare client consultation record.'}
          </p>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowCreateModal(true);
            }}
            className="mt-1 min-h-10 bg-primary text-on-primary rounded-md px-4 py-2 font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-90"
          >
            + New Record
          </button>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center">
          <p className="font-title text-title-sm text-on-card">No matching records</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Try clearing your search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {filteredRecords.map((rec: SkincareRecord) => {
            const upcoming = isUpcomingOrToday(rec.nextAppointment, todayIso);
            const branchLabel = normalizeBranchLocationLabel(rec.location);
            return (
              <article
                key={rec.id}
                className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-on-card truncate">
                      {rec.clientName}
                    </h3>
                    {rec.phone && (
                      <p className="font-body text-body-sm text-on-surface-variant tabular-nums mt-0.5">
                        {rec.phone}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                    <span className="inline-block rounded-sm bg-secondary-container text-on-secondary-container px-2.5 py-0.5 font-label text-label-sm tabular-nums">
                      Age: {rec.age || '--'}
                    </span>
                    {branchLabel && (
                      <span className="inline-block rounded-sm bg-surface border border-outline-variant text-on-surface-variant px-2 py-0.5 font-label text-label-sm">
                        {branchLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-md bg-surface/65 p-3 border border-outline-variant/60">
                  <div className="min-w-0">
                    <span className="block font-label text-label-sm text-on-surface-variant">
                      Condition
                    </span>
                    <span className="block font-body text-body-md font-medium text-on-card mt-0.5">
                      {rec.condition}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block font-label text-label-sm text-on-surface-variant">
                      Next Appointment
                    </span>
                    <span
                      className={`inline-block font-body text-body-md font-semibold tabular-nums mt-0.5 ${
                        upcoming ? 'text-primary' : 'text-on-card'
                      }`}
                    >
                      {formatAppointmentLabel(rec.nextAppointment)}
                    </span>
                  </div>
                </div>

                {rec.notes && (
                  <p className="font-body text-body-sm text-on-surface-variant text-pretty">
                    {rec.notes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create Skincare Record Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-primary/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="New Skincare Record"
          onClick={() => {
            if (!isSavingSkincare) setShowCreateModal(false);
          }}
        >
          <div
            className="w-full max-w-md md:max-w-lg max-h-[88vh] overflow-y-auto bg-card text-on-card rounded-t-lg md:rounded-lg shadow-lg p-gutter-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-md text-on-card">
                  New Skincare Record
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  Log a B2C skincare client consultation and follow-up visit
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingSkincare}
                onClick={() => setShowCreateModal(false)}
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

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Client Name
                </span>
                <input
                  type="text"
                  required
                  placeholder="Client full name"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  disabled={isSavingSkincare}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">Age</span>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    placeholder="e.g. 29"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    disabled={isSavingSkincare}
                    className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">Phone</span>
                  <input
                    type="tel"
                    placeholder="Optional phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={isSavingSkincare}
                    className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Condition
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hyperpigmentation, Acne vulgaris, Rosacea"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  disabled={isSavingSkincare}
                  className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Next Appointment
                  </span>
                  <input
                    type="date"
                    required
                    value={nextAppointment}
                    onChange={(e) => setNextAppointment(e.target.value)}
                    disabled={isSavingSkincare}
                    className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-50"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Clinic Branch
                  </span>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    disabled={isSavingSkincare}
                    className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                  >
                    {BRANCH_LOCATION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Treatment Notes (optional)
                </span>
                <textarea
                  rows={2}
                  placeholder="Prescribed regimen, skin type, or follow-up instructions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={isSavingSkincare}
                  className="w-full rounded-md border border-outline bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
                />
              </label>

              {formError && (
                <div
                  role="alert"
                  className="bg-error-container text-on-error-container rounded-md px-3 py-2 font-body text-body-sm"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSavingSkincare}
                  onClick={() => setShowCreateModal(false)}
                  className="min-h-10 rounded-md px-4 py-2 bg-secondary-container text-on-secondary-container font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-85 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingSkincare}
                  className="min-h-10 rounded-md px-4 py-2 bg-primary text-on-primary font-label text-label-lg whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50"
                >
                  {isSavingSkincare ? 'Saving...' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
