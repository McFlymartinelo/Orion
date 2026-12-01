import { useEffect, useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  CalendarClock,
  Cloud,
  CloudRain,
  CloudSun,
  DoorOpen,
  Moon,
  Power,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import useActivityStore from '../../store/useActivityStore';
import useScheduleStore from '../../store/useScheduleStore';
import useWeatherStore from '../../store/useWeatherStore';
import useEnergyStore, { HISTORY_MS } from '../../store/useEnergyStore';
import { formatEnergy, formatWatts } from '../../data/energy';
import { analyse } from '../energy/energyUtils';
import { DEVICE_TYPES, LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { formatTemp } from '../../utils/format';
import Switch from './Switch';
import EnergyPowerBody from '../energy/EnergyPowerBody';
import EnergyPlugsBody from '../energy/EnergyPlugsBody';
import EnergyHistoryBody from '../energy/EnergyHistoryBody';
import EnergyRoomsBody from '../energy/EnergyRoomsBody';

// Réexport pour les anciens imports `{ Switch } from './widgets/WidgetBody'`.
export { default as Switch } from './Switch';

/**
 * Contenu des widgets du tableau de bord. Chaque corps s'adapte à la place
 * disponible (`w` × `bh` en px) : on masque le secondaire plutôt que d'ajouter
 * un défilement. Les widgets « proposed » du catalogue sont des aperçus.
 */

const CARD = 'rounded-xl border border-white/10 bg-white/[0.02]';

const fmtTemp = (v) => formatTemp(v);
const fmtPct = (v) => (v != null ? `${Math.round(v)}%` : '--');

/** Netatmo ne pousse ses mesures que toutes les ~5–10 min. */
function netatmoAge(iso) {
  if (!iso) return 'à jour';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  return `il y a ${Math.floor(minutes / 60)} h`;
}
const rowsFit = (bh, h, gap) => Math.max(1, Math.floor((bh + gap) / (h + gap)));

/** Température ressentie (Steadman simplifiée, comme l'ancien panneau Air & climat). */
function feelsLike(tempC, humidityPct) {
  if (tempC == null || humidityPct == null) return null;
  const e = (humidityPct / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
  return Math.round((tempC + 0.33 * e - 4) * 10) / 10;
}

function co2Label(ppm) {
  if (ppm == null) return { text: '—', tone: 'text-slate-400' };
  if (ppm < 1000) return { text: 'Bon', tone: 'text-emerald-300' };
  if (ppm < 1500) return { text: 'Moyen', tone: 'text-amber-300' };
  return { text: 'Élevé', tone: 'text-rose-300' };
}

/** Indice CO₂ plus détaillé pour le widget Qualité de l’air. */
function airQualityLabel(ppm) {
  if (ppm == null) {
    return { text: 'Inconnu', tone: 'text-slate-400', advice: 'Capteur indisponible' };
  }
  if (ppm < 800) return { text: 'Excellent', tone: 'text-emerald-300', advice: 'Air frais' };
  if (ppm < 1000) return { text: 'Bon', tone: 'text-emerald-300', advice: 'Air correct' };
  if (ppm < 1500) return { text: 'Moyen', tone: 'text-amber-300', advice: 'Aérer la pièce' };
  return { text: 'Élevé', tone: 'text-rose-300', advice: 'Aérer maintenant' };
}

const clampRatio = (value) => Math.min(1, Math.max(0, value));

/** Horloge locale rafraîchie chaque minute (journal, historique). */
function useMinuteTick() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function relativeTime(ts, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - ts) / 60000));
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} j`;
}

const WEATHER_ICONS = {
  clear: CloudSun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: Cloud,
  drizzle: CloudRain,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudRain,
};

const HOUR_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit' });

function Tile({ label, value, unit, sub, showSub, tone = 'text-white' }) {
  return (
    <div className={`${CARD} orion-tile min-w-0 flex-1 overflow-hidden px-2.5 py-1.5`}>
      <p className="truncate text-[9px] uppercase leading-3 tracking-wide text-slate-500">{label}</p>
      <p className={`orion-tile-value truncate font-display text-[15px] font-bold leading-5 tabular-nums ${tone}`}>
        {value}
        {unit && <span className="ml-1 text-[10px] font-semibold text-slate-500">{unit}</span>}
      </p>
      {showSub && sub && <p className="truncate text-[9px] leading-3 text-emerald-300/90">{sub}</p>}
    </div>
  );
}

export function Row({ children, h = 28 }) {
  return (
    <div
      className="orion-row flex shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-[11px]"
      style={{ height: h }}
    >
      {children}
    </div>
  );
}

const Empty = ({ children }) => <p className="text-[11px] text-slate-500">{children}</p>;

/* ───────── Widgets disponibles ───────── */

function Summary({ bh }) {
  const devices = useOrionStore((s) => s.devices);
  const list = Object.values(devices);
  const knownOn = (d) => Boolean(d.on) && !d.offline && !d.pending;
  const lights = list.filter((d) => LIGHT_DEVICE_TYPES.has(d.type) && knownOn(d)).length;
  // On inclut la prise Clim (masquée du plan) : c'est elle qui alimente la clim.
  const plugs = list.filter((d) => d.type === DEVICE_TYPES.TPLINK && knownOn(d)).length;
  const watts = Math.round(
    list.reduce((sum, d) => sum + (knownOn(d) ? d.watts || 0 : 0), 0)
  );
  return (
    <div className="flex gap-2">
      <Tile label="Lumières" value={lights} tone="text-amber-300" showSub={bh >= 60} sub="allumées" />
      <Tile label="Prises" value={plugs} tone="text-orange-300" showSub={bh >= 60} sub="actives" />
      <Tile label="Puissance" value={watts} unit="W" tone="text-sky-300" />
    </div>
  );
}

function Air({ bh }) {
  const netatmo = useOrionStore((s) => s.netatmo);
  const feels = feelsLike(netatmo.outdoorTemp, netatmo.outdoorHumidity);
  const co2 = co2Label(netatmo.co2);
  return (
    <>
      <div className="flex gap-2">
        <Tile
          label={`Intérieur · ${fmtPct(netatmo.indoorHumidity)}`}
          value={fmtTemp(netatmo.indoorTemp)}
          showSub={bh >= 60}
          sub={
            netatmo.connected
              ? `Netatmo · ${netatmoAge(netatmo.lastSeen)}`
              : 'Valeurs simulées'
          }
        />
        <Tile
          label={`Extérieur · ${fmtPct(netatmo.outdoorHumidity)}`}
          value={fmtTemp(netatmo.outdoorTemp)}
          showSub={bh >= 60}
          sub={feels != null ? `Ressenti ${fmtTemp(feels)}` : ''}
        />
      </div>
      {bh >= 92 && (
        <Row h={26}>
          <span className="text-slate-400">CO₂ · {netatmo.co2 != null ? `${Math.round(netatmo.co2)} ppm` : '--'}</span>
          <b className={`ml-auto ${co2.tone}`}>{co2.text}</b>
          {netatmo.noise != null && <span className="text-slate-500">{Math.round(netatmo.noise)} dB</span>}
        </Row>
      )}
    </>
  );
}

function Climate({ bh }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  if (!clim) return <Empty>Climatisation indisponible</Empty>;
  const modeLabel = { cool: 'Froid', fan: 'Ventilation', dry: 'Déshumidification' }[clim.mode] ?? clim.mode;
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => selectDevice(clim.id)}
        className="min-w-0 flex-1 text-left"
        aria-label="Ouvrir le détail de la climatisation"
      >
        <div className="flex">
          <Tile
            label={`Clim · actuel ${fmtTemp(clim.currentTemp)}`}
            value={`${clim.targetTemp}°`}
            unit="consigne"
            showSub={bh >= 60}
            sub={`Mode ${modeLabel}`}
          />
        </div>
      </button>
      <Switch on={clim.on} onClick={() => toggleDevice(clim.id)} label="Climatisation" />
    </div>
  );
}

function Scenes({ w, bh, mobile }) {
  const scenes = useOrionStore((s) => s.scenes);
  const activeScene = useOrionStore((s) => s.activeScene);
  const applyScene = useOrionStore((s) => s.applyScene);
  const cols = Math.max(2, Math.min(mobile ? 3 : 4, Math.floor(w / 92)));
  const rows = Math.max(1, Math.floor((bh + 6) / 46));
  const shown = mobile ? scenes : scenes.slice(0, cols * rows);
  return (
    <div
      className={mobile ? 'grid gap-1.5' : 'grid min-h-0 flex-1 gap-1.5'}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`,
        ...(mobile ? { gridAutoRows: 'minmax(46px, auto)' } : { gridTemplateRows: `repeat(${rows}, minmax(0,1fr))` }),
      }}
    >
      {shown.map((scene) => (
        <button
          key={scene.id}
          type="button"
          onClick={() => applyScene(scene.id)}
          data-active={activeScene === scene.id}
          className={`orion-chip flex min-h-0 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1.5 text-[10px] font-semibold uppercase tracking-wide transition active:scale-95 ${mobile ? 'min-h-[46px]' : ''} ${
            activeScene === scene.id
              ? 'border-sky-400/50 bg-sky-400/15 text-white shadow-[0_0_14px_rgba(56,189,248,0.25)]'
              : 'border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.07]'
          }`}
        >
          <span className="text-base leading-none">{scene.emoji}</span>
          <span className="truncate">{scene.label}</span>
        </button>
      ))}
    </div>
  );
}

function Lights({ widget, bh, mobile }) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  // Ordre stable : ne pas trier par état allumé/éteint, sinon la ligne cliquée
  // saute en haut de la liste à chaque bascule du switch.
  const lights = Object.values(devices).filter(
    (d) => LIGHT_DEVICE_TYPES.has(d.type) && (widget.room === 'all' || d.room === widget.room)
  );
  if (!lights.length) return <Empty>Aucun éclairage dans cette pièce</Empty>;
  return lights.slice(0, mobile ? lights.length : rowsFit(bh, 28, 6)).map((d) => {
    const known = !d.pending && !d.offline;
    return (
      <Row key={d.id}>
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            !known
              ? 'bg-rose-400/70'
              : d.on
                ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.8)]'
                : 'bg-slate-600'
          }`}
        />
        <button type="button" onClick={() => selectDevice(d.id)} className="min-w-0 flex-1 truncate text-left text-slate-200">
          {d.name}
        </button>
        {known && d.on && d.brightness != null && <span className="text-[9px] text-slate-500">{d.brightness}%</span>}
        {known ? (
          <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />
        ) : (
          <span className="text-[9px] text-slate-500">{d.pending ? 'Sync' : 'Off'}</span>
        )}
      </Row>
    );
  });
}

function Plugs({ bh, mobile }) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  const plugs = Object.values(devices).filter((d) => d.type === DEVICE_TYPES.TPLINK);
  const known = (d) => !d.pending && !d.offline;
  const total = Math.round(
    plugs.reduce((sum, d) => sum + (known(d) && d.on ? d.watts || 0 : 0), 0)
  );
  const listRows = rowsFit(bh - 28, 26, 5);
  return (
    <>
      <p className="orion-watts shrink-0 font-display text-xl font-bold leading-6 tabular-nums text-white">
        {total} <span className="text-[10px] font-semibold text-slate-500">W · consommation instantanée</span>
      </p>
      {(mobile || bh >= 60) &&
        plugs.slice(0, mobile ? plugs.length : listRows).map((d) => {
          const isKnown = known(d);
          return (
            <Row key={d.id} h={26}>
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  !isKnown
                    ? 'bg-rose-400/70'
                    : d.on
                      ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.8)]'
                      : 'bg-slate-600'
                }`}
              />
              <button type="button" onClick={() => selectDevice(d.id)} className="min-w-0 flex-1 truncate text-left text-slate-200">
                {d.name}
              </button>
              <span className="text-[10px] tabular-nums text-slate-400">
                {!isKnown
                  ? d.pending
                    ? 'Synchro…'
                    : 'Hors ligne'
                  : d.on
                    ? `${Math.round(d.watts || 0)} W`
                    : '0 W'}
              </span>
              {isKnown && <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />}
            </Row>
          );
        })}
    </>
  );
}

function Alexa({ bh, mobile }) {
  const devices = useOrionStore((s) => s.devices);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const selectDevice = useOrionStore((s) => s.selectDevice);
  const echoes = Object.values(devices).filter((d) => d.type === DEVICE_TYPES.ALEXA);
  if (!echoes.length) return <Empty>Aucune enceinte Alexa</Empty>;
  return echoes.slice(0, mobile ? echoes.length : rowsFit(bh, 28, 6)).map((d) => {
    const known = !d.pending && !d.offline;
    return (
      <Row key={d.id}>
        <button type="button" onClick={() => selectDevice(d.id)} className="min-w-0 flex-1 truncate text-left text-slate-200">
          {d.name}
        </button>
        <span className="text-[10px] tabular-nums text-slate-400">
          {known ? `Vol. ${d.volume ?? '--'}%` : d.pending ? 'Sync' : 'Hors ligne'}
        </span>
        {known && <Switch on={d.on} onClick={() => toggleDevice(d.id)} label={d.name} />}
      </Row>
    );
  });
}

function Connections({ bh, mobile }) {
  const hue = useOrionStore((s) => s.hue);
  const netatmo = useOrionStore((s) => s.netatmo);
  const kasa = useOrionStore((s) => s.kasa);
  const tuya = useOrionStore((s) => s.tuya);
  const alexa = useOrionStore((s) => s.alexa);
  const yeelight = useOrionStore((s) => s.yeelight);
  const items = [
    ['Netatmo', netatmo.connected],
    ['Hue', hue.connected],
    ['Kasa', kasa.connected],
    ['Tuya · Clim', tuya.connected],
    ['Alexa', alexa.connected],
    ['Yeelight', yeelight.connected],
  ];
  return items.slice(0, mobile ? items.length : rowsFit(bh, 26, 5)).map(([name, ok]) => (
    <Row key={name} h={26}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-slate-600'}`} />
      <span className="flex-1 truncate text-slate-200">{name}</span>
      <span className={`text-[10px] ${ok ? 'text-emerald-300/90' : 'text-slate-500'}`}>{ok ? 'Connecté' : 'Hors ligne'}</span>
    </Row>
  ));
}

/* ───────── Widgets fonctionnels ───────── */

function History({ mobile }) {
  const samples = useEnergyStore((s) => s.samples);
  const now = useMinuteTick();
  const from = now - HISTORY_MS;
  const points = useMemo(() => samples.filter(([t]) => t >= from), [samples, from]);
  const { segments, kwh, peak } = useMemo(() => analyse(points), [points]);
  const hasHistory = points.length > 1;
  const max = Math.max(20, peak * 1.15);
  const x = (t) => ((t - from) / HISTORY_MS) * 300;
  const y = (watts) => 40 - (watts / max) * 34;
  const line = (segment) =>
    segment.map(([t, watts], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(watts).toFixed(1)}`).join(' ');

  return (
    <>
      <div className="flex shrink-0 items-baseline gap-2">
        <p className="orion-watts font-display text-xl font-bold leading-6 tabular-nums text-white">
          {formatEnergy(hasHistory ? kwh : null)}
        </p>
        <span className="min-w-0 truncate text-[9px] font-semibold text-slate-500">
          24 h · pic {formatWatts(hasHistory ? peak : null)}
        </span>
      </div>
      {hasHistory ? (
        <svg
          viewBox="0 0 300 44"
          preserveAspectRatio="none"
          className={mobile ? 'h-24 w-full overflow-visible' : 'min-h-0 w-full flex-1 overflow-visible'}
          role="img"
          aria-label="Historique de puissance sur 24 heures"
        >
          {[11, 22, 33].map((row) => (
            <line
              key={row}
              x1="0"
              x2="300"
              y1={row}
              y2={row}
              className="stroke-white/10"
              strokeDasharray="4 6"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {segments.map((segment, index) => {
            if (!segment.length) return null;
            const path = line(segment);
            return (
              <g key={index}>
                {segment.length > 1 && (
                  <path
                    d={`${path} L${x(segment[segment.length - 1][0])} 44 L${x(segment[0][0])} 44Z`}
                    className="fill-sky-400/10"
                  />
                )}
                <path
                  d={path}
                  fill="none"
                  className="stroke-sky-400"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          <p className="text-[11px] text-slate-400">Historique en cours de collecte</p>
          <p className="mt-0.5 text-[9px] leading-snug text-slate-500">
            Les relevés s’enregistrent lorsque Orion est ouvert.
          </p>
        </div>
      )}
    </>
  );
}

function Weather({ bh, mobile }) {
  const netatmo = useOrionStore((s) => s.netatmo);
  const data = useWeatherStore((s) => s.data);
  const error = useWeatherStore((s) => s.error);
  const syncWeather = useWeatherStore((s) => s.syncWeather);

  useEffect(() => {
    syncWeather();
    const id = setInterval(() => syncWeather({ force: true }), 15 * 60 * 1000);
    return () => clearInterval(id);
  }, [syncWeather]);

  const current = data?.current;
  const daily = data?.daily;
  const temp = current?.temp ?? netatmo.outdoorTemp;
  const feels = current?.feels;
  const label =
    current?.label ??
    (netatmo.connected ? 'Station Netatmo' : error ? 'Prévisions indisponibles' : 'Chargement…');
  const Icon =
    current?.isDay === false && (current?.condition === 'clear' || current?.condition === 'partly')
      ? Moon
      : WEATHER_ICONS[current?.condition] ?? Cloud;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex min-w-0 items-start gap-2">
        <Icon
          size={mobile ? 26 : 21}
          className={`shrink-0 ${current?.isDay === false ? 'text-indigo-300' : 'text-sky-300'}`}
          strokeWidth={1.8}
        />
        <div className="min-w-0 flex-1">
          <p className="orion-watts truncate font-display text-xl font-bold leading-6 tabular-nums text-white">
            {fmtTemp(temp)}
          </p>
          <p className="truncate text-[10px] text-slate-400">{label}</p>
        </div>
        <div className="shrink-0 text-right text-[9px] leading-4 text-slate-500">
          {feels != null && <p>Ressenti {fmtTemp(feels)}</p>}
          {daily && (
            <p>
              Min {fmtTemp(daily.min)} · Max {fmtTemp(daily.max)}
            </p>
          )}
        </div>
      </div>
      {bh >= 64 && data?.hourly?.length > 0 && (
        <div className="grid grid-cols-4 gap-1">
          {data.hourly.slice(0, 4).map((hour) => (
            <div
              key={hour.at}
              className="min-w-0 rounded-lg border border-white/10 bg-white/[0.03] px-1 py-0.5 text-center"
            >
              <p className="text-[8px] leading-3 text-slate-500">
                {HOUR_FORMAT.format(new Date(hour.at))}
              </p>
              <p className="text-[10px] font-semibold leading-4 text-slate-200">
                {hour.temp != null ? `${Math.round(hour.temp)}°` : '—'}
              </p>
              <p className="text-[8px] leading-3 text-sky-300">
                {hour.precipProb != null ? `${Math.round(hour.precipProb)}%` : '—'}
              </p>
            </div>
          ))}
        </div>
      )}
      {bh >= 64 && !data?.hourly?.length && (
        <p className="text-[9px] leading-snug text-slate-500">
          {error ? 'Service météo indisponible.' : 'Prévisions en cours de chargement…'}
        </p>
      )}
    </div>
  );
}

function AirQuality({ bh }) {
  const netatmo = useOrionStore((s) => s.netatmo);
  const ppm = netatmo.co2;
  const quality = airQualityLabel(ppm);
  const ratio = clampRatio((ppm - 400) / 1600);
  const marker = Math.min(98, Math.max(2, ratio * 100));

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
      <div className="flex min-w-0 items-end gap-2">
        <p
          className={`orion-watts font-display text-xl font-bold leading-6 tabular-nums ${quality.tone}`}
        >
          {ppm != null ? Math.round(ppm) : '--'}
          <span className="ml-1 text-[10px] font-semibold text-slate-500">ppm CO₂</span>
        </p>
        <div className="ml-auto min-w-0 text-right">
          <p className={`truncate text-[10px] font-semibold ${quality.tone}`}>{quality.text}</p>
          <p className="truncate text-[9px] text-slate-500">{quality.advice}</p>
        </div>
      </div>
      <div className="relative h-1.5 shrink-0 overflow-hidden rounded-full bg-gradient-to-r from-emerald-400/70 via-amber-300/70 to-rose-400/70">
        {ppm != null && (
          <span
            className="absolute top-1/2 h-3 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            style={{ left: `calc(${marker}% - 2px)` }}
          />
        )}
      </div>
      {bh >= 58 && (
        <div className="flex min-w-0 items-center gap-3 text-[9px] text-slate-500">
          <span className="truncate">Hum. {fmtPct(netatmo.indoorHumidity)}</span>
          {netatmo.noise != null && <span className="truncate">Bruit {Math.round(netatmo.noise)} dB</span>}
          {netatmo.pressure != null && <span className="truncate">{Math.round(netatmo.pressure)} hPa</span>}
        </div>
      )}
    </div>
  );
}

function RoomTemp({ widget, bh }) {
  const rooms = useOrionStore((s) => s.rooms);
  const netatmo = useOrionStore((s) => s.netatmo);
  const room = rooms.find((r) => r.id === widget.room);
  const isGlobal = widget.room === 'all';
  // Un seul capteur Netatmo (séjour) : on l'annonce clairement dans les autres pièces.
  const hasSensor = isGlobal || widget.room === 'sejour';
  const temp = hasSensor ? netatmo.indoorTemp : null;

  if (!hasSensor) {
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <p className="truncate text-[11px] font-semibold text-slate-200">{room?.name ?? 'Pièce'}</p>
        <p className="mt-0.5 text-[9px] leading-snug text-slate-500">
          Aucun capteur de température dans cette pièce.
        </p>
      </div>
    );
  }

  const comfort =
    temp == null ? '—' : temp < 18 ? 'Frais' : temp > 25 ? 'Chaud' : 'Confortable';
  const tone =
    temp == null
      ? 'text-slate-400'
      : temp < 18 || temp > 25
        ? 'text-amber-300'
        : 'text-emerald-300';
  const ratio = clampRatio((temp - 16) / 10);
  const marker = Math.min(98, Math.max(2, ratio * 100));

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-1">
      <div className="flex min-w-0 items-end gap-2">
        <p className="orion-watts font-display text-xl font-bold leading-6 tabular-nums text-white">
          {fmtTemp(temp)}
          {netatmo.tempTrend === 'up' && <span className="ml-1 text-[10px] text-amber-300">↑</span>}
          {netatmo.tempTrend === 'down' && <span className="ml-1 text-[10px] text-sky-300">↓</span>}
        </p>
        <div className="min-w-0 pb-0.5">
          <p className={`truncate text-[10px] font-semibold ${tone}`}>{comfort}</p>
          <p className="truncate text-[9px] text-slate-500">
            {isGlobal ? 'Séjour' : room?.name} · {fmtPct(netatmo.indoorHumidity)}
          </p>
        </div>
      </div>
      {bh >= 58 && (
        <div className="relative h-1.5 shrink-0 overflow-hidden rounded-full bg-gradient-to-r from-sky-400/50 via-emerald-400/60 to-amber-400/60">
          <span
            className="absolute top-1/2 h-3 w-1 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            style={{ left: `calc(${marker}% - 2px)` }}
          />
        </div>
      )}
    </div>
  );
}

function Shortcut({ bh, mobile }) {
  const applyScene = useOrionStore((s) => s.applyScene);
  const activeScene = useOrionStore((s) => s.activeScene);
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const actions = [
    { key: 'off', Icon: Power, label: 'Éteindre', run: () => applyScene('lights-off') },
    { key: 'away', Icon: DoorOpen, label: 'Absence', run: () => applyScene('depart') },
    {
      key: 'clim',
      Icon: Snowflake,
      label: clim?.on ? 'Clim off' : 'Clim on',
      run: () => clim && toggleDevice(clim.id),
      active: clim?.on,
    },
    {
      key: 'scene',
      Icon: Sparkles,
      label: 'Ambiance',
      run: () => applyScene('salon-sam'),
      active: activeScene === 'salon-sam',
    },
  ];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5" style={mobile ? undefined : { gridAutoRows: 'minmax(0, 1fr)' }}>
      {actions.map(({ key, Icon, label, run, active }) => (
        <button
          key={key}
          type="button"
          onClick={run}
          className={`orion-chip flex min-h-0 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1 text-[9px] font-semibold uppercase tracking-wide transition active:scale-95 ${
            active
              ? 'border-sky-400/50 bg-sky-400/15 text-white'
              : 'border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.07]'
          } ${mobile ? 'min-h-[56px]' : ''} ${bh < 64 ? 'flex-row' : 'flex-col'}`}
        >
          <Icon size={mobile ? 16 : 13} className={active ? 'text-sky-300' : 'text-slate-400'} />
          <span className="truncate">{label}</span>
        </button>
      ))}
    </div>
  );
}

const ACTIVITY_ICONS = {
  device: Power,
  scene: Sparkles,
  schedule: CalendarClock,
  system: ActivityIcon,
};

function ActivityLog({ bh, mobile }) {
  const entries = useActivityStore((s) => s.entries);
  const now = useMinuteTick();
  if (!entries.length) return <Empty>Aucune action récente.</Empty>;
  return entries.slice(0, mobile ? 6 : rowsFit(bh, 24, 4)).map((entry) => {
    const Icon = ACTIVITY_ICONS[entry.kind] ?? ActivityIcon;
    return (
      <Row key={entry.id} h={24}>
        <Icon size={11} className="shrink-0 text-slate-500" />
        <span className="min-w-0 flex-1 truncate text-slate-200">{entry.label}</span>
        <span className="shrink-0 text-[9px] tabular-nums text-slate-500">
          {relativeTime(entry.at, now)}
        </span>
      </Row>
    );
  });
}

function Schedule({ bh, mobile }) {
  const schedules = useScheduleStore((s) => s.schedules);
  const toggleSchedule = useScheduleStore((s) => s.toggleSchedule);
  const sorted = useMemo(
    () => [...schedules].sort((a, b) => a.at.localeCompare(b.at)),
    [schedules]
  );
  if (!sorted.length) return <Empty>Aucune programmation.</Empty>;
  return sorted.slice(0, mobile ? sorted.length : rowsFit(bh, 24, 4)).map((schedule) => (
    <Row key={schedule.id} h={24}>
      <span
        className={`shrink-0 text-[10px] font-semibold tabular-nums ${
          schedule.enabled ? 'text-sky-300' : 'text-slate-500'
        }`}
      >
        {schedule.at}
      </span>
      <span
        className={`min-w-0 flex-1 truncate ${
          schedule.enabled ? 'text-slate-200' : 'text-slate-500'
        }`}
      >
        {schedule.label}
      </span>
      {schedule.days && <span className="shrink-0 text-[8px] text-slate-500">L–V</span>}
      <Switch
        on={schedule.enabled}
        onClick={() => toggleSchedule(schedule.id)}
        label={`Activer ${schedule.label}`}
      />
    </Row>
  ));
}

export default function WidgetBody({ widget, w, bh, mobile = false, energy = null }) {
  switch (widget.type) {
    case 'energy-power':
      return <EnergyPowerBody energy={energy} />;
    case 'energy-plugs':
      return <EnergyPlugsBody energy={energy} />;
    case 'energy-history':
      return <EnergyHistoryBody energy={energy} />;
    case 'energy-rooms':
      return <EnergyRoomsBody energy={energy} />;
    case 'summary':
      return <Summary bh={bh} />;
    case 'air':
      return <Air bh={bh} />;
    case 'climate':
      return <Climate bh={bh} />;
    case 'scenes':
      return <Scenes w={w} bh={bh} mobile={mobile} />;
    case 'lights':
      return <Lights widget={widget} bh={bh} mobile={mobile} />;
    case 'plugs':
      return <Plugs bh={bh} mobile={mobile} />;
    case 'alexa':
      return <Alexa bh={bh} mobile={mobile} />;
    case 'connections':
      return <Connections bh={bh} mobile={mobile} />;
    case 'history':
      return <History mobile={mobile} />;
    case 'activity':
      return <ActivityLog bh={bh} mobile={mobile} />;
    case 'schedule':
      return <Schedule bh={bh} mobile={mobile} />;
    case 'weather':
      return <Weather bh={bh} mobile={mobile} />;
    case 'airquality':
      return <AirQuality bh={bh} />;
    case 'roomtemp':
      return <RoomTemp widget={widget} bh={bh} />;
    case 'shortcut':
      return <Shortcut bh={bh} mobile={mobile} />;
    default:
      return null;
  }
}
