import { Bell } from 'lucide-react';
import useLayoutStore from '../../store/useLayoutStore';
import { AIR_ALERT_THRESHOLDS } from '../../utils/airAdvice';

/**
 * Réglage persistant des alertes air (interrupteur + rappel des seuils).
 */
export default function AirAlertsCard() {
  const enabled = useLayoutStore((state) => state.airAlertsEnabled);
  const setEnabled = useLayoutStore((state) => state.setAirAlertsEnabled);

  return (
    <section className="shrink-0 rounded-card border border-border bg-surface p-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[12px] font-semibold text-text">
          <Bell size={13} aria-hidden="true" className="text-muted-2" />
          Alertes air
        </h2>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Activer les alertes air"
          onClick={() => setEnabled(!enabled)}
          className={`flex h-11 min-w-11 items-center justify-center rounded-field transition-colors ${
            enabled ? 'text-[#80efb9]' : 'text-muted-2'
          }`}
        >
          <span
            aria-hidden="true"
            className={`relative block h-6 w-11 rounded-full border transition-colors ${
              enabled ? 'border-[#53dfa0aa] bg-[#16332c]' : 'border-border bg-surface-2'
            }`}
          >
            {/* `left` explicite : sans lui, la position statique du pouce le
                repousse hors de la piste (il était collé au bord droit). */}
            <span
              className={`absolute left-[2px] top-[2px] h-[18px] w-[18px] rounded-full transition-transform ${
                enabled
                  ? 'translate-x-[20px] bg-[#80efb9] shadow-[0_0_4px_#53dfa0aa]'
                  : 'translate-x-0 bg-muted-2'
              }`}
            />
          </span>
        </button>
      </div>

      <ul className={`mt-0.5 space-y-1 text-[10px] ${enabled ? 'text-muted' : 'text-muted-2/70'}`}>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#fb923c]" />
          CO₂ &gt; {AIR_ALERT_THRESHOLDS.co2.toLocaleString('fr-FR')}
          {'\u00A0'}ppm
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#facc15]" />
          Humidité &gt; {AIR_ALERT_THRESHOLDS.humidity}
          {'\u00A0'}%
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#7dd3fc]" />
          Intérieur &lt; {AIR_ALERT_THRESHOLDS.indoorMin}°
        </li>
      </ul>
      <p className="mt-1 text-[9px] leading-3 text-muted-2">
        Pastille sur l’onglet Air et rappel discret sur l’accueil.
      </p>
    </section>
  );
}
