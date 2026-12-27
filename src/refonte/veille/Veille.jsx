import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/instrument-sans/wght.css';
import '../refonte.css';
import '../maison/maison.css';
import './veille.css';
import { useMemo, useState } from 'react';
import useStandby, { FADE_MS, dayLabel, upcomingSchedules } from '../../hooks/useStandby';
import useLayoutStore from '../../store/useLayoutStore';
import useOrionStore from '../../store/useOrionStore';
import useScheduleStore from '../../store/useScheduleStore';
import useWeatherStore from '../../store/useWeatherStore';
import Appart3D from '../appart3d/Appart3D';
import Pilote from '../appart3d/pilote';
import { heure } from '../format';
import { degres, mesureDe } from '../maison/clim';
import { lumieres, titreMaison } from '../maison/lampes';
import Bandeau from '../notifications/Bandeau';
import useMoment from '../useMoment';

const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** L'appartement de face, tel qu'il est éclairé. La 3D n'est jamais chargée ici. */
function Appartement({ moment }) {
  const devices = useOrionStore((s) => s.devices);
  const [pilote] = useState(() => new Pilote([]));
  const cle = JSON.stringify(lumieres(devices));
  const lampes = useMemo(() => ({ ...JSON.parse(cle), jour: moment === 'jour' }), [cle, moment]);
  return (
    <div className="r-veille-image" aria-hidden="true">
      <div className="r-ciel" />
      <Appart3D pilote={pilote} lampes={lampes} toile={0} />
    </div>
  );
}

function Mesures() {
  const dedans = useOrionStore((s) => mesureDe(s, 'sejour')?.temperature ?? null);
  const netatmo = useOrionStore((s) => s.netatmo);
  const meteo = useWeatherStore((s) => s.data?.current?.temp);
  const dehors = netatmo.connected ? netatmo.outdoorTemp : meteo;
  return (
    <div className="r-veille-mesures">
      {dedans != null && <strong>{degres(Math.round(dedans * 10) / 10)}</strong>}
      {dehors != null && <p>{Math.round(dehors)}° dehors</p>}
    </div>
  );
}

function Reperes({ now }) {
  const devices = useOrionStore((s) => s.devices);
  const absent = useLayoutStore((s) => s.awayMode);
  const schedules = useScheduleStore((s) => s.schedules);
  const reveil = upcomingSchedules(schedules, now).find((e) => /réveil/i.test(e.schedule.label));
  return (
    <>
      <p>{titreMaison(devices, absent)}</p>
      {reveil && (
        <p>
          Réveil {dayLabel(reveil.at, now)} à {heure(reveil.schedule.at)}
        </p>
      )}
    </>
  );
}

/**
 * Écran de veille : l'heure en grand et l'appartement éclairé comme en vrai.
 * La nuit, seule l'heure reste, sur fond noir.
 * @param {{active: boolean, onWake: Function, nightStart?: number, nightEnd?: number}} props
 */
export default function Veille({ active, onWake, nightStart = 22, nightEnd = 7 }) {
  const { mounted, visible, shift, now, night, wakeButtonRef, handleWake } = useStandby({
    active,
    onWake,
    nightStart,
    nightEnd,
  });
  const { moment } = useMoment();
  if (!mounted) return null;

  const date = DATE.format(now);
  return (
    <div
      className="refonte r-veille"
      data-moment={moment}
      data-nuit={night}
      style={{ opacity: visible ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
    >
      {!night && <Appartement moment={moment} />}
      <div className="r-veille-texte" style={{ translate: `${shift.x}px ${shift.y}px` }}>
        <div>
          <time>{HEURE.format(now)}</time>
          <p className="r-veille-date">{date.charAt(0).toUpperCase() + date.slice(1)}</p>
          <Reperes now={now} />
        </div>
        <Mesures />
      </div>
      <button
        ref={wakeButtonRef}
        type="button"
        aria-label="Réveiller Orion"
        onClick={handleWake}
        onPointerDown={handleWake}
      />
      {/* Reste pendant le fondu : l’appui réveille déjà l’écran, avant la fin du clic. */}
      <Bandeau urgences onVoir={handleWake} />
    </div>
  );
}
