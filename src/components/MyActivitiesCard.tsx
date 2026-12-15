import React, { useMemo, useState } from 'react';
import {
  OUTDOOR_PURPOSE_OPTIONS,
  type MyActivityItem,
  type OutdoorPurposeOption,
} from '../types/hub';

function formatActivityCalendarYmd(rawDate: string, addDays = 0): string {
  const trimmed = rawDate.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const utc = new Date(
      Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]) + addDays)
    );
    const y = utc.getUTCFullYear();
    const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
    const d = String(utc.getUTCDate()).padStart(2, '0');
    return `${y}${m}${d}`;
  }

  const compactMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed);
  if (compactMatch) {
    const utc = new Date(
      Date.UTC(
        Number(compactMatch[1]),
        Number(compactMatch[2]) - 1,
        Number(compactMatch[3]) + addDays
      )
    );
    const y = utc.getUTCFullYear();
    const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
    const d = String(utc.getUTCDate()).padStart(2, '0');
    return `${y}${m}${d}`;
  }

  if (trimmed) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const utc = new Date(
        Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + addDays)
      );
      const y = utc.getUTCFullYear();
      const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
      const d = String(utc.getUTCDate()).padStart(2, '0');
      return `${y}${m}${d}`;
    }
  }

  const now = new Date();
  const utc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + addDays));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function buildMyActivityGoogleCalendarUrl(item: MyActivityItem): string {
  const typeText = (item.type || item.title || item.kind || 'Activity').trim();
  const locText = (item.loc || '').trim();
  const purposeText = (item.reason || item.subtitle || '').trim();
  const timeWindowText = (item.timeWindow || '').trim();

  const isExceptionType =
    /\b(late|leave|absence)\b/i.test(typeText) ||
    item.kind === 'late' ||
    item.kind === 'leave';

  const titleText =
    isExceptionType && !locText
      ? `Time Off: ${typeText}`
      : locText
        ? `Outdoor Visit: ${typeText} at ${locText}`
        : `Outdoor Visit: ${typeText}`;

  const detailsText = [purposeText, timeWindowText].filter(Boolean).join(' ');
  const startRaw = item.date || '';
  const endRaw = item.endDate || startRaw;

  const startYmd = formatActivityCalendarYmd(startRaw, 0);
  const endYmd = formatActivityCalendarYmd(endRaw, 1);

  const textParam = new URLSearchParams({ text: titleText }).toString();
  const detailsParam = new URLSearchParams({ details: detailsText }).toString();
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&${textParam}&dates=${startYmd}/${endYmd}&${detailsParam}`;
}

function getStatusBadgeClasses(status: string): string {
  const lower = status.trim().toLowerCase();
  if (lower === 'approved') {
    return 'bg-success-container text-on-success-container';
  }
  if (lower === 'declined' || lower === 'rejected') {
    return 'bg-error-container text-on-error-container';
  }
  if (lower === 'pending' || lower === 'awaiting' || lower === 'awaiting approval') {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-secondary-container text-on-secondary-container';
}

function matchesActivityTypeFilter(
  item: MyActivityItem,
  filter: 'All' | OutdoorPurposeOption
): boolean {
  if (filter === 'All') return true;
  const target = filter.toLowerCase();
  const candidates = [item.type, item.title, item.kind, item.reason, item.subtitle]
    .map((val) => String(val ?? '').trim().toLowerCase())
    .filter(Boolean);
  return candidates.some((text) => text === target || text.includes(target));
}

export const MyActivitiesCard: React.FC<{
  items: MyActivityItem[];
  showEmpty?: boolean;
}> = ({ items, showEmpty = true }) => {
  const [activityFilter, setActivityFilter] = useState<'All' | OutdoorPurposeOption>('All');

  const filteredItems = useMemo(
    () => items.filter((item) => matchesActivityTypeFilter(item, activityFilter)),
    [items, activityFilter]
  );

  if (!showEmpty && items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="My Activities"
      className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-sm text-on-card">My Activities</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Outdoor visits and leave or exception requests
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter activities by type"
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as 'All' | OutdoorPurposeOption)}
            className="min-h-8 rounded-md border border-outline bg-surface px-2.5 py-1 font-label text-label-sm text-on-surface focus:border-primary focus:outline-none"
          >
            <option value="All">All Activities</option>
            {OUTDOOR_PURPOSE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {items.length > 0 && (
            <span className="inline-flex items-center justify-center min-w-[24px] h-[24px] px-2 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-md tabular-nums">
              {filteredItems.length}
            </span>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-4 border-t border-outline-variant text-center">
          <p className="font-body text-body-sm text-on-surface-variant">
            No recent outdoor activities or exception requests yet.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-4 border-t border-outline-variant text-center flex flex-col items-center gap-2">
          <p className="font-body text-body-sm text-on-surface-variant">
            No {activityFilter} records found.
          </p>
          <button
            type="button"
            onClick={() => setActivityFilter('All')}
            className="font-label text-label-md text-primary underline"
          >
            Show all activities
          </button>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
          {filteredItems.map((item, idx) => {
            const isApproved = item.status.trim().toLowerCase() === 'approved';
            const titleText = (item.type || item.title || item.kind || 'Activity').trim();
            const locText = (item.loc || '').trim();
            const reasonText = (item.reason || item.subtitle || '').trim();
            const timeWindowText = (item.timeWindow || '').trim();
            const dateDisplay =
              item.date && item.endDate && item.endDate !== item.date
                ? `${item.date} – ${item.endDate}`
                : item.date;

            return (
              <div
                key={item.id || `my-activity-${idx}`}
                className="py-3 last:pb-0 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-body text-body-md font-semibold text-on-card">
                        {titleText}
                        {locText && !titleText.toLowerCase().includes(locText.toLowerCase())
                          ? ` — ${locText}`
                          : ''}
                      </p>
                    </div>
                    {(dateDisplay || timeWindowText) && (
                      <p className="font-label text-label-sm text-on-surface-variant tabular-nums mt-0.5">
                        {[dateDisplay, timeWindowText].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {reasonText && (
                      <p className="font-body text-body-sm text-on-surface-variant mt-1 text-pretty">
                        {reasonText}
                      </p>
                    )}
                    {item.note && (
                      <p className="font-body text-body-sm text-on-card mt-1">
                        Note: {item.note}
                      </p>
                    )}
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-sm ${getStatusBadgeClasses(
                      item.status
                    )}`}
                  >
                    {item.status || 'Pending'}
                  </span>
                </div>

                {isApproved && (
                  <div className="flex justify-end">
                    <a
                      href={buildMyActivityGoogleCalendarUrl(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-9 rounded-md px-3 py-1.5 bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity"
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
                        <rect width="18" height="18" x="3" y="4" rx="2" />
                        <path d="M16 2v4" />
                        <path d="M8 2v4" />
                        <path d="M3 10h18" />
                      </svg>
                      <span>Add to Calendar</span>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
