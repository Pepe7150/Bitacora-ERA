import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  RotateCcw,
  Save,
} from 'lucide-react';
import { CHECKLIST_AREAS } from '../constants';
import { useEra } from '../context/EraContext';
import { formatShortDate } from '../utils/eraHelpers';

export const ChecklistView: React.FC = () => {
  const { state, toggleChecklistTask, saveChecklistSession } = useEra();
  const [tab, setTab] = useState<'active' | 'sessions'>('active');
  const [sessionNotes, setSessionNotes] = useState('');
  const [resetAfterSave, setResetAfterSave] = useState(true);
  const [savedBanner, setSavedBanner] = useState(false);

  const stats = useMemo(() => {
    const done = state.checklist.filter((t) => t.completed).length;
    const total = state.checklist.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const byArea = CHECKLIST_AREAS.map((area) => {
      const tasks = state.checklist.filter((t) => t.area === area);
      const areaDone = tasks.filter((t) => t.completed).length;
      return {
        area,
        tasks,
        done: areaDone,
        total: tasks.length,
      };
    });
    return { done, total, pct, byArea };
  }, [state.checklist]);

  const handleSaveSession = () => {
    saveChecklistSession(sessionNotes.trim(), resetAfterSave);
    setSessionNotes('');
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3500);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            tab === 'active'
              ? 'bg-slate-800 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" />
          Checklist Actual ({stats.done}/{stats.total})
        </button>
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            tab === 'sessions'
              ? 'bg-slate-800 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="h-4 w-4" />
          Rondas Guardadas ({state.checklistSessions.length})
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white">
          <CheckCircle2 className="h-4 w-4" />
          Ronda de checklist guardada en bitácora.
        </div>
      )}

      {tab === 'active' ? (
        <>
          {/* Barra de Progreso */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Avance Operativo Sala ERA
                </div>
                <div className="mt-0.5 text-2xl font-extrabold text-white">
                  {stats.pct}%{' '}
                  <span className="text-sm font-normal text-slate-400">
                    ({stats.done} de {stats.total} tareas)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const markAll = stats.done < stats.total;
                  state.checklist.forEach((t) => {
                    if (t.completed !== markAll) {
                      toggleChecklistTask(t.id, markAll);
                    }
                  });
                }}
                className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                {stats.done < stats.total ? 'Marcar todo' : 'Desmarcar todo'}
              </button>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${stats.pct}%` }}
              />
            </div>
          </div>

          {/* Tareas por Área */}
          <div className="space-y-4">
            {stats.byArea.map(({ area, tasks, done, total }) => (
              <section
                key={area}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-4 py-3">
                  <h3 className="text-sm font-bold text-white">{area}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      done === total
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {done}/{total}
                  </span>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {tasks.map((task) => (
                    <div key={task.id} className="p-3.5">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={() => toggleChecklistTask(task.id)}
                          className="mt-0.5 h-5 w-5 shrink-0 rounded accent-emerald-500"
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-semibold ${
                              task.completed
                                ? 'text-emerald-300 line-through'
                                : 'text-slate-100'
                            }`}
                          >
                            {task.task}
                          </div>
                          {(task.lastCompletedAt || task.completedBy) && (
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              Última: {formatShortDate(task.lastCompletedAt)}{' '}
                              {task.completedBy ? `• ${task.completedBy}` : ''}
                            </div>
                          )}
                        </div>
                      </label>
                      <input
                        type="text"
                        value={task.observations}
                        onChange={(e) =>
                          toggleChecklistTask(
                            task.id,
                            task.completed,
                            e.target.value,
                          )
                        }
                        placeholder="Observación opcional..."
                        className="mt-2 w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-slate-600 focus:outline-hidden"
                      />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Guardar Ronda en Bitácora */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <h3 className="text-sm font-bold text-white">
              Cerrar y Guardar Ronda en Bitácora
            </h3>
            <input
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Notas de la guardia / turno (ej: Todo conforme tras academia)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={resetAfterSave}
                onChange={(e) => setResetAfterSave(e.target.checked)}
                className="h-4 w-4 rounded accent-red-600"
              />
              <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
              Reiniciar casillas para la próxima guardia después de guardar
            </label>
            <button
              type="button"
              onClick={handleSaveSession}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-500"
            >
              <Save className="h-4 w-4" />
              Guardar Checklist en Bitácora
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          {state.checklistSessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-400">
              Aún no se han cerrado rondas de checklist desde la app.
            </div>
          ) : (
            state.checklistSessions.map((sess) => (
              <div
                key={sess.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-white">
                    {sess.performedBy}
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                    {sess.completedCount}/{sess.totalCount} tareas
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {new Date(sess.timestamp).toLocaleString('es-CL')}
                </div>
                {sess.notes && (
                  <p className="mt-2 rounded-xl bg-slate-950/70 px-3 py-2 text-xs text-slate-200">
                    {sess.notes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
