import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BellRing, X } from 'lucide-react';
import useLayoutStore from '../../store/useLayoutStore';
import useAirData from '../../hooks/useAirData';
import { triggeredAirAlerts } from '../../utils/airAdvice';
import { clearAirReminder, getDueAirReminder } from '../../utils/airReminder';

/**
 * Notification discrète en haut de l'accueil : alerte air active (si les
 * alertes sont activées) ou rappel d'aération arrivé à échéance.
 */
export default function AirAlertBanner() {
  const setPage = useLayoutStore((state) => state.setPage);
  const alertsEnabled = useLayoutStore((state) => state.airAlertsEnabled);
  const { data } = useAirData();
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const alerts = useMemo(
    () => (alertsEnabled ? triggeredAirAlerts(data) : []),
    [alertsEnabled, data]
  );
  const reminderDue = getDueAirReminder(now);

  if (alerts.length === 0 && !reminderDue) return null;

  const key = reminderDue ? 'reminder' : alerts.map((alert) => alert.id).join(':');
  if (dismissed === key) return null;

  const color = reminderDue ? '#7dd3fc' : alerts[0].color;
  const title = reminderDue ? 'Rappel d’aération' : alerts[0].label;
  const detail = reminderDue
    ? 'Ouvrez quelques minutes pour renouveler l’air.'
    : alerts[0].detail;

  const dismiss = () => {
    setDismissed(key);
    if (reminderDue) clearAirReminder();
  };

  return (
    <div
      role="status"
      className="mx-4 mt-2 flex min-h-11 shrink-0 items-center gap-2 rounded-field border px-2.5 py-1 text-[12px] text-text"
      style={{ borderColor: `${color}66`, background: `${color}14` }}
    >
      {reminderDue ? (
        <BellRing size={15} aria-hidden="true" style={{ color }} className="shrink-0" />
      ) : (
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: color, boxShadow: `0 0 8px ${color}` }}
        />
      )}
      <p className="min-w-0 flex-1 truncate">
        <span className="font-semibold" style={{ color }}>
          {title}
        </span>
        <span className="ml-1.5 text-muted">{detail}</span>
      </p>
      <button
        type="button"
        onClick={() => setPage('air')}
        className="flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-text transition-colors hover:bg-white/10"
      >
        Voir
        <ArrowRight size={13} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Masquer la notification air"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-2 transition-colors hover:bg-white/10 hover:text-text"
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
