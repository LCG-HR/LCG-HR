import React from 'react';
import { useHubStore } from '../store/useHubStore';
import type { TaskStatus, WorkFilter, WorkTask } from '../types/hub';

function getStatusBadgeClasses(status: TaskStatus): string {
  switch (status) {
    case 'Blocked':
      return 'bg-warning-container text-on-warning-container';
    case 'Done':
      return 'bg-success-container text-on-success-container';
    default:
      return 'bg-secondary-container text-on-secondary-container';
  }
}

export const WorkBoardScreen: React.FC = () => {
  const { state, setWorkFilter, openSheet } = useHubStore();

  const newlyCompletedMilestoneTasks = state.tasks.filter(
    (t) => t.isMilestone && t.status === 'Done'
  ).length;
  const milestoneDoneCount = Math.min(8, 3 + newlyCompletedMilestoneTasks);
  const milestonePercent = Math.round((milestoneDoneCount / 8) * 100);

  const doneCount = state.tasks.filter((t) => t.status === 'Done').length;

  const filteredTasks = state.tasks.filter((task) => {
    if (state.workFilter === 'open') return task.status !== 'Done';
    if (state.workFilter === 'mine')
      return task.status !== 'Done' && task.assignee === 'Ene Blessing';
    if (state.workFilter === 'milestone') return task.isMilestone && task.status !== 'Done';
    if (state.workFilter === 'done') return task.status === 'Done';
    return true;
  });

  const filters: { id: WorkFilter; label: string }[] = [
    { id: 'open', label: 'Open' },
    { id: 'mine', label: 'Mine' },
    { id: 'milestone', label: 'Q4 lead generation' },
    ...(doneCount > 0 ? [{ id: 'done' as const, label: `Done (${doneCount})` }] : []),
  ];

  const renderTaskCard = (task: WorkTask) => (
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
        <span className="font-body text-body-sm text-on-surface-variant">{task.assignee}</span>
        <span
          className={`font-label text-label-md tabular-nums ${
            task.isOverdue ? 'text-error' : 'text-on-surface-variant'
          }`}
        >
          {task.dueLabel}
        </span>
      </div>
    </button>
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title */}
      <section className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-display-sm text-on-surface">Work Board</h1>
          <p className="font-body text-body-sm text-on-surface-variant">Field Marketing</p>
        </div>
        <button
          type="button"
          onClick={() => openSheet({ type: 'new-task' })}
          className="inline-flex shrink-0 items-center justify-center min-h-10 bg-primary text-on-primary rounded-md px-3.5 py-2 transition-opacity duration-120 hover:opacity-90"
        >
          <span className="font-label text-label-md">+ New task</span>
        </button>
      </section>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Filter tasks">
        {filters.map((chip) => {
          const isSelected = state.workFilter === chip.id;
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

      {/* Milestone Progress Card */}
      <article className="bg-card text-on-card rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
        <div className="flex justify-between items-center">
          <span className="font-label text-label-lg text-on-card">Q4 lead generation</span>
          <span className="font-label text-label-lg text-on-card tabular-nums">
            {milestoneDoneCount} of 8 done
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={milestoneDoneCount}
          aria-valuemin={0}
          aria-valuemax={8}
          aria-label="Q4 lead generation milestone progress"
          className="h-2 w-full rounded-full bg-secondary-container overflow-hidden"
        >
          <div
            className="h-2 rounded-full bg-secondary transition-all duration-200"
            style={{ width: `${Math.max(milestonePercent, 38)}%` }}
          />
        </div>
      </article>

      {/* Task Cards */}
      {filteredTasks.length === 0 ? (
        <div className="bg-card text-on-card rounded-lg p-gutter-xl shadow-sm text-center">
          <p className="font-title text-title-sm text-on-card">No tasks match this filter</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Switch filters or create a new task for Field Marketing.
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
