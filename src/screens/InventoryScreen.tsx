import React, { useEffect, useMemo, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import { matchesBranchLocation, normalizeBranchLocationLabel, type InventoryItem } from '../types/hub';

type StockFilter = 'all' | 'low-stock';

function isLowStock(item: InventoryItem): boolean {
  return item.quantity <= item.reorderLevel;
}

export const InventoryScreen: React.FC = () => {
  const {
    inventoryItems,
    isLoadingInventory,
    inventoryError,
    selectedLocation,
    loadInventory,
  } = useHubStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  useEffect(() => {
    void loadInventory(false);
  }, [loadInventory]);

  const hasAnyLocation = useMemo(
    () => inventoryItems.some((item) => Boolean(normalizeBranchLocationLabel(item.location))),
    [inventoryItems]
  );

  const branchScopedItems = useMemo(
    () =>
      inventoryItems.filter((item) =>
        matchesBranchLocation(item.location, selectedLocation, hasAnyLocation)
      ),
    [inventoryItems, selectedLocation, hasAnyLocation]
  );

  const lowStockCount = useMemo(
    () => branchScopedItems.filter(isLowStock).length,
    [branchScopedItems]
  );

  const totalUnits = useMemo(
    () => branchScopedItems.reduce((sum, item) => sum + (Number.isFinite(item.quantity) ? item.quantity : 0), 0),
    [branchScopedItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branchScopedItems.filter((item) => {
      if (stockFilter === 'low-stock' && !isLowStock(item)) {
        return false;
      }
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [branchScopedItems, stockFilter, searchQuery]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface text-balance">Inventory</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Stock levels, SKU tracking, and reorder alerts across pharmacy &amp; skincare branches
            {selectedLocation !== 'All Branches' ? ` · ${selectedLocation}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadInventory(true)}
          disabled={isLoadingInventory}
          className="font-label text-label-md text-on-surface-variant hover:text-primary transition-colors py-2 px-2.5 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {isLoadingInventory ? 'Refreshing...' : 'Refresh'}
        </button>
      </section>

      {/* Summary KPIs */}
      <section aria-label="Inventory overview" className="grid grid-cols-3 gap-gutter-md">
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">Total SKUs</span>
          <span className="font-metric text-metric-sm text-on-card tabular-nums">
            {branchScopedItems.length}
          </span>
        </div>
        <div
          className={`rounded-lg p-gutter-lg shadow-sm border flex flex-col gap-1 ${
            lowStockCount > 0
              ? 'bg-error-container/60 border-error text-on-error-container'
              : 'bg-card border-outline-variant text-on-card'
          }`}
        >
          <span className="font-label text-label-md">Low Stock Alerts</span>
          <span className="font-metric text-metric-sm tabular-nums">{lowStockCount}</span>
        </div>
        <div className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface-variant">Total Units</span>
          <span className="font-metric text-metric-sm text-on-card tabular-nums">
            {totalUnits.toLocaleString()}
          </span>
        </div>
      </section>

      {inventoryError && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md flex items-center justify-between gap-3"
        >
          <p className="font-body text-body-sm">{inventoryError}</p>
          <button
            type="button"
            onClick={() => void loadInventory(true)}
            disabled={isLoadingInventory}
            className="shrink-0 font-label text-label-md underline hover:opacity-80 disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Filter inventory">
          <button
            type="button"
            aria-pressed={stockFilter === 'all'}
            onClick={() => setStockFilter('all')}
            className={`inline-flex items-center min-h-9 rounded-md px-3.5 py-2 font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
              stockFilter === 'all'
                ? 'bg-primary text-on-primary'
                : 'bg-card text-on-card shadow-sm hover:bg-secondary-container'
            }`}
          >
            All Items ({branchScopedItems.length})
          </button>
          <button
            type="button"
            aria-pressed={stockFilter === 'low-stock'}
            onClick={() => setStockFilter('low-stock')}
            className={`inline-flex items-center min-h-9 rounded-md px-3.5 py-2 font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
              stockFilter === 'low-stock'
                ? 'bg-error text-white'
                : 'bg-card text-on-card shadow-sm hover:bg-error-container/50'
            }`}
          >
            Low Stock ({lowStockCount})
          </button>
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search SKU, product name, or branch..."
          aria-label="Search inventory"
          className="w-full sm:w-72 min-h-10 rounded-md border border-outline bg-card px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
        />
      </section>

      {/* Inventory Table / Mobile Cards */}
      {isLoadingInventory && inventoryItems.length === 0 ? (
        <div className="bg-card/65 border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-3 animate-pulse">
          <div className="h-5 w-40 rounded-sm bg-secondary-container" />
          <div className="h-12 w-full rounded-md bg-secondary-container/70" />
          <div className="h-12 w-full rounded-md bg-secondary-container/70" />
        </div>
      ) : branchScopedItems.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center">
          <p className="font-title text-title-sm text-on-card">No inventory records available</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            {selectedLocation !== 'All Branches'
              ? `No inventory items matched ${selectedLocation}.`
              : 'Inventory SKUs from Jabi HQ and Hutu Outlet will appear here.'}
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm border border-outline-variant text-center">
          <p className="font-title text-title-sm text-on-card">No matching inventory items</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Try clearing your search or switching stock filters.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-card text-on-card rounded-lg shadow-sm border border-outline-variant overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface/70">
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant">
                      SKU
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant">
                      Product Name
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant text-right">
                      Quantity
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant text-right">
                      Reorder Level
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant">
                      Location
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-on-surface-variant text-right">
                      Stock Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filteredItems.map((item) => {
                    const low = isLowStock(item);
                    const branch = normalizeBranchLocationLabel(item.location) || item.location;
                    return (
                      <tr
                        key={item.id}
                        className={
                          low
                            ? 'bg-error-container/50 text-on-error-container'
                            : 'hover:bg-surface/50 transition-colors'
                        }
                      >
                        <td className="py-3 px-4 font-label text-label-md tabular-nums whitespace-nowrap">
                          {item.sku}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-body text-body-md font-semibold">
                            {item.productName}
                          </div>
                          {item.category && (
                            <div className="font-body text-body-sm text-on-surface-variant">
                              {item.category}
                            </div>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 font-metric text-title-sm tabular-nums text-right ${
                            low ? 'text-error font-bold' : 'text-on-card'
                          }`}
                        >
                          {item.quantity.toLocaleString()}
                          {item.unit ? ` ${item.unit}` : ''}
                        </td>
                        <td className="py-3 px-4 font-body text-body-sm tabular-nums text-right text-on-surface-variant">
                          {item.reorderLevel.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-body text-body-sm whitespace-nowrap">
                          {branch}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {low ? (
                            <span
                              role="status"
                              className="inline-block rounded-sm bg-error text-white px-2.5 py-0.5 font-label text-label-sm"
                            >
                              Low Stock
                            </span>
                          ) : (
                            <span
                              role="status"
                              className="inline-block rounded-sm bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm"
                            >
                              In Stock
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden flex flex-col gap-gutter-md">
            {filteredItems.map((item) => {
              const low = isLowStock(item);
              const branch = normalizeBranchLocationLabel(item.location) || item.location;
              return (
                <article
                  key={item.id}
                  className={`rounded-lg p-gutter-lg shadow-sm flex flex-col gap-2.5 ${
                    low
                      ? 'bg-error-container/50 border-2 border-error text-on-error-container'
                      : 'bg-card border border-outline-variant text-on-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                        {item.sku}
                      </span>
                      <h3 className="font-title text-title-sm text-on-card truncate">
                        {item.productName}
                      </h3>
                    </div>
                    {low ? (
                      <span
                        role="status"
                        className="shrink-0 rounded-sm bg-error text-white px-2.5 py-0.5 font-label text-label-sm"
                      >
                        Low Stock
                      </span>
                    ) : (
                      <span
                        role="status"
                        className="shrink-0 rounded-sm bg-success-container text-on-success-container px-2.5 py-0.5 font-label text-label-sm"
                      >
                        In Stock
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant/70">
                    <div>
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Quantity
                      </span>
                      <span
                        className={`font-metric text-title-sm tabular-nums ${
                          low ? 'text-error' : 'text-on-card'
                        }`}
                      >
                        {item.quantity.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Reorder
                      </span>
                      <span className="font-body text-body-md tabular-nums">
                        {item.reorderLevel.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block font-label text-label-sm text-on-surface-variant">
                        Location
                      </span>
                      <span className="font-body text-body-sm">{branch}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
