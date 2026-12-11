import React, { useMemo, useRef, useState } from 'react';
import { useHubStore } from '../store/useHubStore';
import {
  canCreateOrRequestTask,
  getUserRoleTier,
  isSupervisorOrManagement,
  matchesBranchLocation,
  normalizeBranchLocationLabel,
  type TaskStatus,
  type WorkFilter,
  type WorkTask,
} from '../types/hub';

function getStatusBadgeClasses(status: TaskStatus): string {
  switch (status) {
    case 'Pending review':
      return 'bg-amber-100 text-amber-800 border border-amber-300';
    case 'Blocked':
      return 'bg-warning-container text-on-warning-container';
    case 'Done':
      return 'bg-success-container text-on-success-container';
    case 'Cancelled':
      return 'bg-error-container text-on-error-container';
    default:
      return 'bg-secondary-container text-on-secondary-container';
  }
}

export const WorkBoardScreen: React.FC = () => {
  const {
    state,
    selectedLocation,
    staffList,
    uploadedTaskDocs,
    setWorkFilter,
    openSheet,
    uploadDocument,
  } = useHubStore();
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [isUploadingDoc, setIsUploadingDoc] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const taskBoardFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleWorkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsUploadingDoc(true);
    try {
      await uploadDocument(file, 'task');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const roleTier = getUserRoleTier(state.me);
  const supervisorDept = (state.me.sdept || state.me.dept).trim();

  const staffDeptById = useMemo(() => {
    const map = new Map<string, string>();
    staffList.forEach((s) => {
      if (s.dept) {
        if (s.id) map.set(`id:${s.id.trim()}`, s.dept.trim());
        if (s.name) map.set(`name:${s.name.trim().toLowerCase()}`, s.dept.trim());
      }
    });
    return map;
  }, [staffList]);

  const getTaskDept = (task: WorkTask): string => {
    if (task.dept && task.dept.trim()) return task.dept.trim();
    if (task.aid && staffDeptById.has(`id:${task.aid.trim()}`)) {
      return staffDeptById.get(`id:${task.aid.trim()}`) ?? '';
    }
    if (task.assignee && staffDeptById.has(`name:${task.assignee.trim().toLowerCase()}`)) {
      return staffDeptById.get(`name:${task.assignee.trim().toLowerCase()}`) ?? '';
    }
    return '';
  };

  const isMyTask = (task: WorkTask): boolean => {
    if (task.aid && state.me.id && task.aid.trim() === state.me.id.trim()) {
      return true;
    }
    if (
      task.assignee &&
      state.me.name &&
      task.assignee.trim().toLowerCase() === state.me.name.trim().toLowerCase()
    ) {
      return true;
    }
    return task.mine === true;
  };

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    state.tasks.forEach((t) => {
      const d = getTaskDept(t);
      if (d) set.add(d);
    });
    staffList.forEach((s) => {
      if (s.dept && s.dept.trim()) set.add(s.dept.trim());
    });
    if (supervisorDept) set.add(supervisorDept);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.tasks, staffList, supervisorDept, staffDeptById]);

  const hasAnyTaskLocation = useMemo(
    () =>
      state.tasks.some((t) =>
        Boolean(normalizeBranchLocationLabel(t.location || t.project || t.dept))
      ),
    [state.tasks]
  );

  const scopedTasks = useMemo(() => {
    const branchFiltered = state.tasks.filter((task) => {
      const candidateLocation = task.location || task.project || task.dept;
      return matchesBranchLocation(candidateLocation, selectedLocation, hasAnyTaskLocation);
    });
    if (roleTier === 'staff') {
      return branchFiltered.filter((task) => isMyTask(task));
    }
    if (roleTier === 'supervisor') {
      if (!supervisorDept) return branchFiltered;
      const target = supervisorDept.toLowerCase();
      return branchFiltered.filter((task) => {
        const taskDept = getTaskDept(task);
        if (taskDept) return taskDept.toLowerCase() === target;
        return isMyTask(task);
      });
    }
    if (selectedDept !== 'ALL') {
      const target = selectedDept.toLowerCase();
      return branchFiltered.filter((task) => getTaskDept(task).toLowerCase() === target);
    }
    return branchFiltered;
  }, [
    state.tasks,
    selectedLocation,
    hasAnyTaskLocation,
    roleTier,
    supervisorDept,
    selectedDept,
    state.me.id,
    state.me.name,
    staffDeptById,
  ]);

  const milestoneTasks = scopedTasks.filter((t) => t.isMilestone && t.status !== 'Cancelled');
  const milestoneTotalCount = milestoneTasks.length;
  const milestoneDoneCount = milestoneTasks.filter((t) => t.status === 'Done').length;
  const milestonePercent =
    milestoneTotalCount > 0 ? Math.round((milestoneDoneCount / milestoneTotalCount) * 100) : 0;
  const milestoneTitle =
    milestoneTasks.find((t) => t.milestoneName)?.milestoneName || 'Milestones';

  const doneCount = scopedTasks.filter((t) => t.status === 'Done').length;

  const activeFilter: WorkFilter =
    roleTier === 'staff' && state.workFilter === 'open' ? 'mine' : state.workFilter;

  const filteredTasks = scopedTasks.filter((task) => {
    if (activeFilter === 'open') {
      return task.status !== 'Done' && task.status !== 'Cancelled';
    }
    if (activeFilter === 'mine') {
      return task.status !== 'Done' && task.status !== 'Cancelled' && isMyTask(task);
    }
    if (activeFilter === 'milestone') {
      return task.isMilestone && task.status !== 'Done' && task.status !== 'Cancelled';
    }
    if (activeFilter === 'done') {
      return task.status === 'Done';
    }
    return true;
  });

  const filters: { id: WorkFilter; label: string }[] =
    roleTier === 'staff'
      ? [
          { id: 'mine', label: 'Mine' },
          { id: 'open', label: 'Open' },
          ...(milestoneTotalCount > 0 ? [{ id: 'milestone' as const, label: milestoneTitle }] : []),
          ...(doneCount > 0 ? [{ id: 'done' as const, label: `Done (${doneCount})` }] : []),
        ]
      : [
          { id: 'open', label: 'Open' },
          { id: 'mine', label: 'Mine' },
          ...(milestoneTotalCount > 0 ? [{ id: 'milestone' as const, label: milestoneTitle }] : []),
          ...(doneCount > 0 ? [{ id: 'done' as const, label: `Done (${doneCount})` }] : []),
        ];

  const renderTaskCard = (task: WorkTask) => {
    const taskDept = getTaskDept(task);
    return (
      <button
        key={task.id}
        type="button"
        onClick={() => openSheet({ type: 'task-detail', taskId: task.id })}
        className="w-full text-left bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-1.5 transition-opacity duration-120 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <h2 className="font-title text-title-sm text-on-card">{task.title}</h2>
        <div className="flex flex-wrap gap-1.5">
          <span
            role="status"
            className={`inline-block rounded-full px-2.5 py-0.5 ${getStatusBadgeClasses(task.status)}`}
          >
            <span className="font-label text-label-md">{task.status}</span>
          </span>
          {task.priority === 'High' && (
            <span
              role="status"
              className="inline-block bg-error-container text-on-error-container rounded-full px-2.5 py-0.5"
            >
              <span className="font-label text-label-md">High</span>
            </span>
          )}
          {task.isMilestone && (
            <span
              role="status"
              className="inline-block bg-accent text-on-accent rounded-full px-2.5 py-0.5"
            >
              <span className="font-label text-label-md">Milestone</span>
            </span>
          )}
        </div>
        <div className="w-full flex justify-between items-center mt-0.5 gap-2">
          <span className="font-body text-body-sm text-on-surface-variant truncate">
            {[task.assignee, roleTier === 'management' && selectedDept === 'ALL' ? taskDept : '']
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span
            className={`font-label text-label-md tabular-nums shrink-0 ${
              task.isOverdue ? 'text-error' : 'text-on-surface-variant'
            }`}
          >
            {task.dueLabel}
          </span>
        </div>
      </button>
    );
  };

  const canManageTasks = isSupervisorOrManagement(state.me);
  const canAddTask = canCreateOrRequestTask(state.me);

  const pageTitle =
    roleTier === 'supervisor' && supervisorDept
      ? `${supervisorDept} Work Board`
      : 'Work Board';

  const pageSubtitle =
    roleTier === 'management'
      ? selectedDept === 'ALL'
        ? 'All Departments'
        : selectedDept
      : roleTier === 'supervisor'
        ? supervisorDept || state.me.role || 'Department tasks'
        : 'Assigned to you';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface">{pageTitle}</h1>
          <p className="font-body text-body-sm text-on-surface-variant">{pageSubtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={taskBoardFileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => void handleWorkFileChange(e)}
          />
          <button
            type="button"
            disabled={isUploadingDoc}
            onClick={() => taskBoardFileInputRef.current?.click()}
            className="inline-flex shrink-0 items-center justify-center min-h-10 bg-secondary-container text-on-secondary-container rounded-md px-3.5 py-2 transition-opacity duration-120 hover:opacity-85 disabled:opacity-50"
          >
            <span className="font-label text-label-md">
              {isUploadingDoc ? 'Uploading...' : 'Upload Document'}
            </span>
          </button>
          {canAddTask && (
            <button
              type="button"
              onClick={() => openSheet({ type: 'new-task' })}
              className="inline-flex shrink-0 items-center justify-center min-h-10 bg-primary text-on-primary rounded-md px-3.5 py-2 transition-opacity duration-120 hover:opacity-90"
            >
              <span className="font-label text-label-md">
                {canManageTasks ? '+ New task' : '+ Request task'}
              </span>
            </button>
          )}
        </div>
      </section>

      {uploadError && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container rounded-lg px-gutter-lg py-gutter-md font-body text-body-sm"
        >
          {uploadError}
        </div>
      )}

      {uploadedTaskDocs.length > 0 && (
        <section className="bg-card text-on-card rounded-lg p-gutter-md shadow-sm border border-outline-variant flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface-variant">
            Uploaded Task Documents ({uploadedTaskDocs.length})
          </span>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {uploadedTaskDocs.map((doc, idx) => (
              <a
                key={`${doc.url}-${idx}`}
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-label text-label-md text-primary underline hover:opacity-80"
              >
                {doc.name}
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Filter Row: Chips + Management-only Department Filter Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Filter tasks">
          {filters.map((chip) => {
            const isSelected = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setWorkFilter(chip.id)}
                className={`inline-flex items-center min-h-9 rounded-full px-3.5 py-2 transition-colors duration-120 ease-out whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-card text-on-card shadow-sm hover:bg-secondary-container'
                }`}
              >
                <span className="font-label text-label-md">{chip.label}</span>
              </button>
            );
          })}
        </div>

        {roleTier === 'management' && (
          <label className="flex items-center gap-2 shrink-0">
            <span className="font-label text-label-md text-on-surface-variant whitespace-nowrap">
              Department
            </span>
            <select
              aria-label="Department filter"
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="min-h-9 rounded-md border border-outline bg-card px-3 py-1.5 font-label text-label-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {departmentOptions.map((deptName) => (
                <option key={deptName} value={deptName}>
                  {deptName}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Milestone Progress Card (only when scoped tasks include milestones) */}
      {milestoneTotalCount > 0 && (
        <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
          <div className="flex justify-between items-center">
            <span className="font-label text-label-lg text-on-card">{milestoneTitle}</span>
            <span className="font-label text-label-lg text-on-card tabular-nums">
              {milestoneDoneCount} of {milestoneTotalCount} done
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={milestoneDoneCount}
            aria-valuemin={0}
            aria-valuemax={milestoneTotalCount}
            aria-label={`${milestoneTitle} progress`}
            className="h-2 w-full rounded-full bg-secondary-container overflow-hidden"
          >
            <div
              className="h-2 rounded-full bg-secondary transition-all duration-200"
              style={{ width: `${milestonePercent}%` }}
            />
          </div>
        </article>
      )}

      {/* Task Cards */}
      {scopedTasks.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm text-center">
          <p className="font-title text-title-sm text-on-card">No tasks assigned</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            {roleTier === 'staff'
              ? 'Tasks assigned to you will appear here.'
              : roleTier === 'supervisor' && supervisorDept
                ? `No tasks assigned in ${supervisorDept}.`
                : 'Tasks assigned to your team will appear here.'}
          </p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm text-center">
          <p className="font-title text-title-sm text-on-card">No tasks match this filter</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Switch filters to view other tasks
            {roleTier === 'supervisor' && supervisorDept ? ` in ${supervisorDept}` : ''}.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-lg md:grid md:grid-cols-2 md:items-stretch">
          {filteredTasks.map(renderTaskCard)}
        </div>
      )}
    </div>
  );
};

