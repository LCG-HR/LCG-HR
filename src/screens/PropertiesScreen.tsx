import React, { useEffect, useMemo, useState } from 'react';
import Papa from 'papaparse';
import { useHubStore } from '../store/useHubStore';

function getTxStatusBadgeClasses(status: string): string {
  const s = status.trim().toLowerCase();
  if (!s || s === 'n/a') {
    return 'bg-slate-100 text-slate-700 border border-slate-300';
  }
  if (
    /\b(sold|completed|complete|paid|closed|allocated|sent|active|verified)\b/.test(s)
  ) {
    return 'bg-emerald-100 text-emerald-800 border border-emerald-300';
  }
  if (/\b(pending|reserved|processing|ongoing|installment|in progress)\b/.test(s)) {
    return 'bg-amber-100 text-amber-800 border border-amber-300';
  }
  if (/\b(cancel|void|revoked|terminated|dispute|overdue)\b/.test(s)) {
    return 'bg-error-container text-on-error-container border border-error/30';
  }
  return 'bg-secondary-container text-on-secondary-container';
}

export const PropertiesScreen: React.FC = () => {
  const {
    properties,
    isLoadingProperties,
    propertiesError,
    loadProperties,
  } = useHubStore();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fileNumberFilter, setFileNumberFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  useEffect(() => {
    void loadProperties(false);
  }, [loadProperties]);

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    properties.forEach((p) => {
      if (p.transactionStatus.trim()) {
        set.add(p.transactionStatus.trim());
      }
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fileQ = fileNumberFilter.trim().toLowerCase();
    const statusQ = statusFilter.trim().toLowerCase();

    return properties.filter((item) => {
      if (
        statusFilter !== 'All' &&
        item.transactionStatus.trim().toLowerCase() !== statusQ
      ) {
        return false;
      }

      if (fileQ && !item.fileNumber.toLowerCase().includes(fileQ)) {
        return false;
      }

      if (!q) return true;
      return (
        item.property.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.fileNumber.toLowerCase().includes(q) ||
        item.transactionStatus.toLowerCase().includes(q) ||
        item.remark.toLowerCase().includes(q)
      );
    });
  }, [properties, statusFilter, fileNumberFilter, searchQuery]);

  const hasActiveFilters =
    statusFilter !== 'All' || fileNumberFilter.trim() !== '' || searchQuery.trim() !== '';

  const clearAllFilters = () => {
    setStatusFilter('All');
    setFileNumberFilter('');
    setSearchQuery('');
  };

  const handleExportCsv = () => {
    if (filteredProperties.length === 0) return;
    const rows = filteredProperties.map((item) => ({
      Property: item.property || '',
      Title: item.title || '',
      'File Number': item.fileNumber || '',
      'Transaction Status': item.transactionStatus || '',
      Remark: item.remark || '',
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `properties-database-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface text-balance">
            Property Database
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Estate records, title documentation, file numbers, and transaction statuses
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoadingProperties || filteredProperties.length === 0}
            className="min-h-10 rounded-md px-3.5 py-2 bg-primary text-on-primary font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            Export to CSV
          </button>
          <button
            type="button"
            onClick={() => void loadProperties()}
            disabled={isLoadingProperties}
            className="min-h-10 rounded-md px-3.5 py-2 bg-secondary-container text-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity disabled:opacity-50"
          >
            {isLoadingProperties ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </section>

      {propertiesError && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm">{propertiesError}</p>
          <button
            type="button"
            onClick={() => void loadProperties()}
            disabled={isLoadingProperties}
            className="shrink-0 font-label text-label-md underline hover:opacity-80 disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <section
        className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-gutter-md"
        aria-label="Filter properties"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-label text-label-md text-on-surface-variant tabular-nums">
            Showing {filteredProperties.length} of {properties.length}{' '}
            {properties.length === 1 ? 'property' : 'properties'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="font-label text-label-md text-primary hover:underline whitespace-nowrap shrink-0"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              Transaction Status
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by transaction status"
              className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All Statuses' : st}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              File Number
            </span>
            <input
              type="search"
              value={fileNumberFilter}
              onChange={(e) => setFileNumberFilter(e.target.value)}
              placeholder="Filter by file number..."
              aria-label="Filter by file number"
              className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              General Search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search property, title, or remark..."
              aria-label="Search property database"
              className="w-full min-h-10 rounded-md border border-outline bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Content */}
      {isLoadingProperties && properties.length === 0 ? (
        <div className="flex flex-col gap-3 animate-pulse">
          <div className="h-14 rounded-lg bg-card/65 border border-outline-variant" />
          <div className="h-14 rounded-lg bg-card/65 border border-outline-variant" />
          <div className="h-14 rounded-lg bg-card/65 border border-outline-variant" />
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center flex flex-col items-center gap-2">
          <p className="font-title text-title-sm text-on-card">No property records found</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Property records returned from the database will appear here.
          </p>
        </div>
      ) : filteredProperties.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center">
          <p className="font-title text-title-sm text-on-card">No matching properties</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Try adjusting or clearing your transaction status, file number, or search filters.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Clean Table */}
          <div className="hidden md:block bg-card text-on-card rounded-lg shadow-sm border border-outline-variant overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface">
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap">
                      Property
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap">
                      Title
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap">
                      File Number
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap">
                      Transaction Status
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant whitespace-nowrap">
                      Remark
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filteredProperties.map((item) => (
                    <tr key={item.id} className="hover:bg-surface/60 transition-colors">
                      <td className="py-3.5 px-4 font-title text-title-sm text-on-card">
                        {item.property || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-body text-body-sm text-on-card">
                        {item.title || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-body text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                        {item.fileNumber || '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-sm px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap ${getTxStatusBadgeClasses(
                            item.transactionStatus
                          )}`}
                        >
                          {item.transactionStatus || 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-body text-body-sm text-on-surface-variant max-w-xs text-pretty">
                        {item.remark || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Grid */}
          <div className="grid grid-cols-1 gap-gutter-md md:hidden">
            {filteredProperties.map((item) => (
              <article
                key={item.id}
                className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-title text-title-md text-on-card">
                      {item.property || 'Unnamed Property'}
                    </h2>
                    {item.fileNumber && (
                      <p className="font-body text-body-sm text-on-surface-variant tabular-nums mt-0.5">
                        File No: {item.fileNumber}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-block rounded-sm px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap shrink-0 ${getTxStatusBadgeClasses(
                      item.transactionStatus
                    )}`}
                  >
                    {item.transactionStatus || 'N/A'}
                  </span>
                </div>

                <div className="pt-2 border-t border-outline-variant flex flex-col gap-1 text-body-sm">
                  <p>
                    <span className="font-label text-label-md text-on-surface-variant">
                      Title:
                    </span>{' '}
                    <span className="text-on-card">{item.title || '—'}</span>
                  </p>
                  {item.remark && (
                    <p>
                      <span className="font-label text-label-md text-on-surface-variant">
                        Remark:
                      </span>{' '}
                      <span className="text-on-card text-pretty">{item.remark}</span>
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
