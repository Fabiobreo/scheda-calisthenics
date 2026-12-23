import { useState } from 'react';
import { Seg } from '../../components/ui';
import { MASTER_TEXT as T } from './MasterGrid.text';

/** Come il trainer vede un programma da 1024 px in su: la griglia «Master» (ticket 57) o una settimana alla volta. */
export type ProgramView = 'master' | 'week';

const KEY = 'scheda:trainer-view';

/** La scelta vale per tutti gli atleti e le schede modello, e resta su questo dispositivo. Di partenza: Master. */
export function useProgramView(): [ProgramView, (v: ProgramView) => void] {
  const [view, setView] = useState<ProgramView>(() => {
    try {
      return localStorage.getItem(KEY) === 'week' ? 'week' : 'master';
    } catch {
      return 'master';
    }
  });
  return [
    view,
    (v) => {
      setView(v);
      try {
        localStorage.setItem(KEY, v);
      } catch {
        /* ignora */
      }
    },
  ];
}

export const ViewSwitch = ({ view, onChange }: { view: ProgramView; onChange: (v: ProgramView) => void }) => (
  <Seg
    label={T.view}
    value={view}
    options={[
      { v: 'master', l: T.master },
      { v: 'week', l: T.week },
    ]}
    onChange={onChange}
  />
);
