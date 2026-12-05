import { useState } from 'react';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useComfortStore from '../../store/useComfortStore';
import useScheduleStore from '../../store/useScheduleStore';

const TARGETS = [18, 19, 19.5, 20, 20.5, 21, 21.5, 22];

function TimeRow({ label, value, onChange }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-2 px-2.5 py-1">
      <span className="text-[11px] leading-tight text-muted">{label}</span>
      <input
        type="time"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-[88px] rounded-field border border-border bg-surface px-1.5 text-[11px] tabular-nums text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
      />
    </label>
  );
}

function TargetRow({ label, value, onChange }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-2 px-2.5 py-1">
      <span className="text-[11px] leading-tight text-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-h-11 w-[88px] rounded-field border border-border bg-surface px-1.5 text-[11px] tabular-nums text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover"
      >
        {TARGETS.map((target) => (
          <option key={target} value={target}>
            {target}
            {'\u00A0'}°C
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Section « Confort » des réglages : heures de présence et consignes de
 * chauffage. Elle alimente le programme calculé par « Conseils conso ».
 */
export default function ComfortSettings() {
  const profile = useComfortStore((s) => s.profile);
  const setProfile = useComfortStore((s) => s.setProfile);
  const schedules = useScheduleStore((s) => s.schedules);
  const upsertSchedule = useScheduleStore((s) => s.upsertSchedule);
  const setServerEnabled = useClimateProgramStore((s) => s.setEnabled);
  const [feedback, setFeedback] = useState(null);
  const weekend = profile.days.includes(0) || profile.days.includes(6);
  const weekdays = profile.days.filter((day) => day >= 1 && day <= 5);
  const toggleWeekend = () =>
    setProfile({
      days: weekend ? weekdays : [0, ...weekdays, 6],
    });

  const disableProgram = async () => {
    setFeedback(null);
    schedules
      .filter((schedule) => schedule.id.startsWith('s-comfort-'))
      .forEach((schedule) => upsertSchedule({ ...schedule, enabled: false }));
    try {
      await setServerEnabled(false);
      setFeedback('Programme désactivé.');
    } catch {
      setFeedback('Serveur injoignable : désactivation locale seulement.');
    }
  };

  return (
    <div className="mt-1 border-t border-border/60 pt-1">
      <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-muted-2">Confort</p>

      <TimeRow
        label="Prêt le matin"
        value={profile.morningReadyAt}
        onChange={(v) => setProfile({ morningReadyAt: v })}
      />
      <TargetRow
        label="Consigne matin"
        value={profile.morningTarget}
        onChange={(v) => setProfile({ morningTarget: v })}
      />
      <TimeRow label="Départ" value={profile.leaveAt} onChange={(v) => setProfile({ leaveAt: v })} />
      <TimeRow label="Retour" value={profile.returnAt} onChange={(v) => setProfile({ returnAt: v })} />
      <TargetRow
        label="Consigne soir"
        value={profile.eveningTarget}
        onChange={(v) => setProfile({ eveningTarget: v })}
      />
      <TimeRow
        label="1re baisse"
        value={profile.eveningMidAt}
        onChange={(v) => setProfile({ eveningMidAt: v })}
      />
      <TargetRow
        label="Consigne 1re baisse"
        value={profile.eveningMidTarget}
        onChange={(v) => setProfile({ eveningMidTarget: v })}
      />
      <TimeRow
        label="2e baisse"
        value={profile.eveningLowAt}
        onChange={(v) => setProfile({ eveningLowAt: v })}
      />
      <TargetRow
        label="Consigne 2e baisse"
        value={profile.eveningLowTarget}
        onChange={(v) => setProfile({ eveningLowTarget: v })}
      />
      <TimeRow
        label="Coupure nuit"
        value={profile.nightOffAt}
        onChange={(v) => setProfile({ nightOffAt: v })}
      />
      <TimeRow
        label="Reprise nuit"
        value={profile.nightEndAt}
        onChange={(v) => setProfile({ nightEndAt: v })}
      />

      <button
        type="button"
        role="switch"
        aria-checked={weekend}
        onClick={toggleWeekend}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-field px-2.5 py-1 text-left transition-colors hover:bg-white/[0.06]"
      >
        <span className="text-[11px] leading-tight text-muted">
          Week-end aussi
          <span className="block text-[10px] text-muted-2">
            {weekend ? 'tous les jours' : 'lundi au vendredi'}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors ${
            weekend ? 'bg-accent' : 'bg-white/15'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              weekend ? 'translate-x-3.5' : ''
            }`}
          />
        </span>
      </button>

      <p className="px-2.5 pb-1 pt-1 text-[10px] leading-snug text-muted-2">
        La clim ne démarre jamais avant l’heure de reprise, sauf si le froid l’exige.
      </p>

      <button
        type="button"
        onClick={disableProgram}
        className="mt-1 flex min-h-11 w-full items-center justify-center rounded-field border border-rose-400/30 px-2 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-400/10"
      >
        Désactiver le programme de chauffage
      </button>
      {feedback && (
        <p className="px-2.5 pb-1 pt-1 text-[10px] leading-snug text-muted-2">{feedback}</p>
      )}
    </div>
  );
}
