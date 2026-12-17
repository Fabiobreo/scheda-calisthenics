import { useState } from 'react';
import { useToast } from '../../app/toast';
import { CategoryRow } from '../../components/ExIcon';
import { UI_TEXT } from '../../components/text';
import { EmptyState, MoreMenu, PageTitle } from '../../components/ui';
import { useArchiveExercise, useCatalog, useData, useDeleteExercise, useTrainerLock } from '../../data/hooks';
import type { Exercise } from '../../data/types';
import { todayStr } from '../../lib/dates';
import { AddSheet, EditSheet, Sheet } from './ExerciseSheet';
import { EX_TEXT as T } from './text';

type Open = { kind: 'add' } | { kind: 'edit' | 'delete'; id: string };

/**
 * Pagina Esercizi (ticket 35): righe con il solo nome e, sotto, l'etichetta quando serve; tutte le azioni nel menu "⋯"
 * (Modifica, Archivia, Elimina); "+ Aggiungi" apre il foglio del catalogo. Sotto, la nota su Elimina e Archivia e
 * l'elenco degli archiviati.
 */
export function EserciziView() {
  const { exercises, active, entries, plan } = useData();
  const locked = useTrainerLock();
  const catalog = useCatalog().data ?? [];
  const archive = useArchiveExercise();
  const del = useDeleteExercise();
  const toast = useToast();
  const [open, setOpen] = useState<Open | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const archived = exercises.filter((e) => e.archivedAt);
  const today = todayStr();
  const count = (id: string) => entries.filter((e) => e.exerciseId === id).length;
  // il trainer lo ha in programma nei prossimi giorni: toglierlo da qui lo farebbe sparire dalla sua scheda
  const byTrainer = (e: Exercise) => plan.some((p) => p.exerciseId === e.id && p.date >= today && locked(p));
  const target = open && open.kind !== 'add' ? exercises.find((e) => e.id === open.id) : undefined;

  const doArchive = (e: Exercise) =>
    byTrainer(e)
      ? toast(T.coachArchive(e.name))
      : archive.mutate({ id: e.id, archived: true }, { onSuccess: () => toast(T.archivedToast(e.name)) });
  const askDelete = (e: Exercise) =>
    byTrainer(e) ? toast(T.coachDelete(e.name)) : setOpen({ kind: 'delete', id: e.id });

  const tags = (e: Exercise) => [!e.catalogId && T.custom, e.measure === 'time' && T.timed].filter(Boolean).join(' · ');

  return (
    <>
      <PageTitle
        show
        title={T.title}
        sub={active.length ? UI_TEXT.exercises(active.length) : undefined}
        help={T.help}
      >
        <button className="btn small" onClick={() => setOpen({ kind: 'add' })}>
          {T.add}
        </button>
      </PageTitle>
      <div className="ex-page">
        {!active.length && (
          <EmptyState
            art={<CategoryRow />}
            title={T.noExercises}
            actions={
              <button className="btn" onClick={() => setOpen({ kind: 'add' })}>
                {T.addFromCatalog}
              </button>
            }
          >
            {T.emptyText}
          </EmptyState>
        )}

        <ul className="ex-list">
          {active.map((e) => (
            <li className="ex-row" key={e.id}>
              <span className="ex-txt">
                <b>{e.name}</b>
                {tags(e) && <small className="ex-tag">{tags(e)}</small>}
              </span>
              <MoreMenu
                label={T.actionsFor(e.name)}
                items={[
                  { label: T.edit, onSelect: () => setOpen({ kind: 'edit', id: e.id }) },
                  { label: T.archive, onSelect: () => doArchive(e) },
                  { label: UI_TEXT.delete, danger: true, onSelect: () => askDelete(e) },
                ]}
              />
            </li>
          ))}
        </ul>

        {exercises.length > 0 && (
          <p className="hint ex-note card">
            <b>{UI_TEXT.delete}</b> {T.deleteNote} <b>{T.archive}</b> {T.archiveNote}
          </p>
        )}

        {archived.length > 0 && (
          <>
            <button className="btn small ghost ex-arch" aria-expanded={showArchived} aria-controls="ex-archived" onClick={() => setShowArchived(!showArchived)}>
              {T.archivedCount(archived.length)}
            </button>
            {showArchived && (
              <ul className="ex-list" id="ex-archived" aria-label={T.archivedList}>
                {archived.map((e) => {
                  const n = count(e.id);
                  return (
                    <li className="ex-row" key={e.id}>
                      <span className="ex-txt">
                        <b>{e.name}</b>
                        <small className="ex-tag">{n ? T.inHistory(n) : T.noEntries}</small>
                      </span>
                      <MoreMenu
                        label={T.actionsFor(e.name)}
                        items={[
                          { label: T.restore, onSelect: () => archive.mutate({ id: e.id, archived: false }, { onSuccess: () => toast(T.restoredToast(e.name)) }) },
                          { label: UI_TEXT.delete, danger: true, onSelect: () => askDelete(e) },
                        ]}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      {open?.kind === 'add' && <AddSheet catalog={catalog} exercises={exercises} onClose={() => setOpen(null)} />}
      {open?.kind === 'edit' && target && <EditSheet exercise={target} exercises={exercises} catalog={catalog} hasEntries={count(target.id) > 0} onClose={() => setOpen(null)} />}
      {open?.kind === 'delete' && target && (
        <DeleteSheet
          exercise={target}
          entries={count(target.id)}
          inPlan={plan.some((p) => p.exerciseId === target.id)}
          onClose={() => setOpen(null)}
          onConfirm={() => {
            del.mutate(target.id);
            setOpen(null);
          }}
        />
      )}
    </>
  );
}

/** Conferma di "Elimina": dice quante registrazioni si perdono; il fuoco non parte dal bottone che cancella. */
function DeleteSheet({ exercise, entries, inPlan, onClose, onConfirm }: { exercise: Exercise; entries: number; inPlan: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Sheet title={T.deleteTitle(exercise.name)} onClose={onClose} alert>
      <p className="ex-del">
        {entries ? (
          <>
            {T.alsoDeletes} <b>{T.entries(entries)}</b>
            {T.historyGone}
          </>
        ) : (
          T.hasNoEntries
        )}
        {inPlan && ` ${T.leavesProgram}`} {T.cantUndo}
      </p>
      {entries > 0 && !exercise.archivedAt && <p className="hint">{T.keepHistory}</p>}
      <div className="row ex-del-act">
        <button type="button" className="btn danger" onClick={onConfirm}>
          {entries ? T.deleteWith(entries) : UI_TEXT.delete}
        </button>
        <button type="button" className="btn ghost" onClick={onClose}>
          {UI_TEXT.cancel}
        </button>
      </div>
    </Sheet>
  );
}
