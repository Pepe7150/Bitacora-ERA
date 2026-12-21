import type { ChecklistTask } from '../types';

/** Applies checklist wording and section changes to saved local and cloud data. */
export function normalizeChecklistTask(task: ChecklistTask): ChecklistTask {
  if (task.id === 'chk-2') {
    return { ...task, task: 'Sacar basura' };
  }

  if (task.id === 'chk-14') {
    return { ...task, area: 'Revisión de equipos' };
  }

  return task;
}
