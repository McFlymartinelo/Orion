import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  CalendarClock,
  Cloud,
  CloudRain,
  CloudSun,
  Moon,
  Snowflake,
  Thermometer,
  Wind,
  Zap,
} from 'lucide-react';
import RenduView from '../RenduView';
import useOrionStore from '../../store/useOrionStore';
import useAirData from '../../hooks/useAirData';
import useScheduleStore from '../../store/useScheduleStore';
import useWeatherStore from '../../store/useWeatherStore';
import { LIGHT_DEVICE_TYPES } from '../../data/mockData';
import { estimateConsumption } from '../../data/energy';
import { formatTemp } from '../../utils/format';
import { co2Level } from '../../utils/airQuality';

const FADE_MS = 600;
const CLOCK_MS = 15 * 1000;
const SHIFT_MS = 5 * 60 * 1000;

/** Décale le contenu de quelques pixels pour éviter le marquage de la dalle. */
const SHIFTS = [
  { x: 0, y: 0 },
  { x: 7, y: 4 },
  { x: -6, y: 6 },
  { x: 5, y: -5 },
  { x: -7, y: -3 },
];

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const HOUR_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit' });
const WEEKDAY_FORMAT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });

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

function useClock(enabled) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return undefined;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), CLOCK_MS);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}

function isNightAt(hour, start, end) {
  if (start === end) return false;
  return start > end ? hour >= start || hour < end : hour >= start && hour < end;
}

/** Prochaine occurrence d'une programmation (jour de la semaine inclus). */
function nextOccurrence(schedule, now) {
  const [hours, minutes] = schedule.at.split(':').map(Number);
  const days = Array.isArray(schedule.days) && schedule.days.length ? schedule.days : null;
  for (let offset = 0; offset < 8; offset += 1) {
    const date = new Date(now);
    date.setDate(now.getDate() + offset);
    date.setHours(hours, minutes, 0, 0);
    if (date.getTime() <= now.getTime()) continue;
    if (days && !days.includes(date.getDay())) continue;
    return date;
  }
  return null;
}

function dayLabel(date, now) {
  const startOfDay = (value) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (diff === 0) return "aujourd'hui";
  if (diff === 1) return 'demain';
  return WEEKDAY_FORMAT.format(date);
}

function Pill({ tone = 'default', icon: Icon, dot, children }) {
  return (
    <span
      className={`inline-flex min-h-11 items-center gap-2.5 rounded-full border px-4 text-[15px] font-medium ${
        tone === 'accent'
          ? 'border-[#7c5cff66] bg-[#7c5cff1a] text-[#c9bcff]'
          : 'border-[#2a2547] bg-[#17142b]/80 text-[#ece9f6]'
      }`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-[#f5b453] shadow-[0_0_10px_#f5b453]"
        />
      )}
      {Icon && !dot && (
        <Icon
          size={17}
          strokeWidth={1.9}
          aria-hidden="true"
          className={tone === 'accent' ? 'text-[#9d85ff]' : 'text-[#b7b1d3]'}
        />
      )}
      {children}
    </span>
  );
}

/**
 * Écran de veille lisible de loin. Il se superpose à la page courante sans la
 * démonter : le premier toucher réveille Orion et laisse l'écran précédent
 * intact, sans action fantôme sur la couche du dessous.
 */
export default function StandbyScreen({ active, onWake, nightStart = 22, nightEnd = 7 }) {
  const [mounted, setMounted] = useState(active);
  const [visible, setVisible] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [shift, setShift] = useState(0);
  const wakeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);

  const devices = useOrionStore((s) => s.devices);
  const netatmoIndoorRaw = useOrionStore((s) => s.netatmo.indoorTemp);
  const sejourSensorTemp = useOrionStore((s) => s.zigbee?.sensors?.sejour?.temperature);
  const air = useAirData();
  const netatmoIndoor = Number.isFinite(sejourSensorTemp)
    ? sejourSensorTemp
    : air.data?.indoorTemp ?? netatmoIndoorRaw;
  const airCo2 = air.data?.co2;
  const co2Info = co2Level(airCo2);
  const weatherData = useWeatherStore((s) => s.data);
  const syncWeather = useWeatherStore((s) => s.syncWeather);
  const schedules = useScheduleStore((s) => s.schedules);

  const now = useClock(mounted);

  // Montage / fondu de sortie : l'overlay reste présent 600 ms après le réveil
  // pour absorber le clic synthétique du premier toucher.
  useEffect(() => {
    if (active) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), FADE_MS);
    return () => clearTimeout(timer);
  }, [active]);

  // Bloque pointerup/click juste après le réveil : évite qu'un « clic fantôme »
  // atteigne le bouton qui se trouvait sous l'écran de veille.
  useEffect(() => {
    if (!blocking) return undefined;
    const stop = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('click', stop, true);
    document.addEventListener('pointerup', stop, true);
    const timer = setTimeout(() => setBlocking(false), FADE_MS + 200);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', stop, true);
      document.removeEventListener('pointerup', stop, true);
    };
  }, [blocking]);

  // Décale le contenu toutes les cinq minutes (anti-marquage).
  useEffect(() => {
    if (!mounted) return undefined;
    const id = setInterval(() => setShift((index) => (index + 1) % SHIFTS.length), SHIFT_MS);
    return () => clearInterval(id);
  }, [mounted]);

  // Le focus passe sur la surface de réveil : la première touche clavier
  // (Entrée, Espace) ne peut pas activer un bouton de l'écran en dessous.
  useEffect(() => {
    if (!active) return undefined;
    previousFocusRef.current = document.activeElement;
    const timer = setTimeout(() => wakeButtonRef.current?.focus({ preventScroll: true }), 0);
    return () => {
      clearTimeout(timer);
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) previous.focus?.({ preventScroll: true });
    };
  }, [active]);

  // Rafraîchit la météo à l'entrée en veille (le store limite à une requête
  // toutes les 15 minutes).
  useEffect(() => {
    if (mounted) syncWeather();
  }, [mounted, syncWeather]);

  const handleWake = useCallback(() => {
    setBlocking(true);
    onWake?.();
  }, [onWake]);

  const night = isNightAt(now.getHours(), nightStart, nightEnd);

  const lightsOn = useMemo(
    () =>
      Object.values(devices).filter(
        (device) => LIGHT_DEVICE_TYPES.has(device.type) && device.on
      ).length,
    [devices]
  );
  const estimate = useMemo(() => estimateConsumption(devices), [devices]);

  const current = weatherData?.current;
  const weatherTemp = current?.temp;
  const weatherLine = [
    current?.label,
    current?.feels != null ? `ressenti ${Math.round(current.feels)}°` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const WeatherIcon =
    current?.isDay === false && (current?.condition === 'clear' || current?.condition === 'partly')
      ? Moon
      : WEATHER_ICONS[current?.condition] ?? Cloud;

  const hours = useMemo(
    () => (weatherData?.hourly ?? []).filter((hour) => hour.temp != null).slice(0, 4),
    [weatherData]
  );

  const nextSchedules = useMemo(
    () =>
      schedules
        .filter((schedule) => schedule.enabled)
        .map((schedule) => ({ schedule, at: nextOccurrence(schedule, now) }))
        .filter((entry) => entry.at)
        .sort((a, b) => a.at - b.at),
    [schedules, now]
  );
  const wakeEntry = nextSchedules.find((entry) => /réveil/i.test(entry.schedule.label));
  const nextEntry = nextSchedules.find((entry) => entry.schedule.id !== wakeEntry?.schedule.id);

  const pills = [];
  if (lightsOn > 0) {
    pills.push({
      key: 'lights',
      dot: true,
      label: `${lightsOn} lumière${lightsOn > 1 ? 's' : ''} allumée${lightsOn > 1 ? 's' : ''}`,
    });
  }
  if (Number.isFinite(estimate.totalW)) {
    pills.push({
      key: 'power',
      icon: Zap,
      label: `${Math.round(estimate.totalW)}\u00A0W`,
    });
  }
  if (wakeEntry) {
    pills.push({
      key: 'wake',
      icon: AlarmClock,
      label: `Réveil ${dayLabel(wakeEntry.at, now)} ${wakeEntry.schedule.at}`,
    });
  }
  if (nextEntry) {
    pills.push({
      key: 'next',
      icon: CalendarClock,
      tone: 'accent',
      label: `${nextEntry.schedule.label} ${dayLabel(nextEntry.at, now)} ${nextEntry.schedule.at}`,
    });
  }

  const dateLabel = DATE_FORMAT.format(now);
  const dateDisplay = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);
  const showMeasures = weatherTemp != null || hours.length > 0 || netatmoIndoor != null || airCo2 != null;

  if (!mounted) return null;

  return (
    <div
      className="fixed inset-0 z-[200] overflow-hidden bg-[#07060f]"
      style={{ opacity: visible ? 1 : 0, transition: `opacity ${FADE_MS}ms ease` }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <RenduView
          roundedClass=""
          showControls={false}
          showPoints={false}
          choix="auto"
          dayLayerOpacity={0.38}
          fit="cover"
        />
      </div>

      {/* Voile nocturne : le fond devient presque opaque et le texte baisse à 70 %. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#07060f]"
        style={{
          opacity: night ? 0.96 : 0,
          transition: `opacity ${FADE_MS}ms ease`,
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(90deg, rgba(7,6,15,0.96) 0%, rgba(7,6,15,0.35) 100%)',
        }}
      />

      <button
        ref={wakeButtonRef}
        type="button"
        onClick={handleWake}
        onPointerDown={handleWake}
        onContextMenu={(event) => event.preventDefault()}
        aria-label="Réveiller Orion"
        className="absolute inset-0 z-10 h-full w-full cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#9d85ff]"
        style={{ touchAction: 'none' }}
      />

      <div
        className="pointer-events-none relative z-20 flex h-full flex-col justify-between gap-8 p-7 sm:p-10 lg:p-12"
        style={{
          color: '#ece9f6',
          opacity: night ? 0.7 : 1,
          transform: `translate(${SHIFTS[shift].x}px, ${SHIFTS[shift].y}px)`,
          transition: `opacity ${FADE_MS}ms ease, transform 2s ease`,
          textShadow: '0 1px 4px rgba(0, 0, 0, 0.9)',
        }}
      >
        <header>
          <p
            className="font-light tabular-nums"
            style={{
              fontSize: 'clamp(64px, 12.5vw, 160px)',
              lineHeight: 0.86,
              letterSpacing: '-0.04em',
            }}
          >
            {TIME_FORMAT.format(now)}
          </p>
          <p
            className="mt-3 text-[#b7b1d3]"
            style={{ fontSize: 'clamp(16px, 1.9vw, 24px)' }}
          >
            {dateDisplay}
          </p>
        </header>

        {showMeasures && (
          <section
            aria-label="Météo et température intérieure"
            className="relative flex flex-wrap items-center gap-x-8 gap-y-6"
          >
          {/* Voile local derrière les mesures : garantit le contraste même
              lorsque le rendu est clair à cet endroit. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-7 -inset-y-5 -z-10"
            style={{
              background:
                'radial-gradient(70% 130% at 45% 50%, rgba(7,6,15,0.64) 0%, rgba(7,6,15,0.22) 68%, rgba(7,6,15,0) 100%)',
            }}
          />
          {weatherTemp != null && (
            <div className="flex items-center gap-4">
              <WeatherIcon
                size={56}
                strokeWidth={1.5}
                aria-hidden="true"
                className={current?.isDay === false ? 'text-[#9d85ff]' : 'text-[#7dd3fc]'}
              />
              <div>
                <p
                  className="font-normal tabular-nums leading-none"
                  style={{ fontSize: 'clamp(30px, 3.4vw, 44px)' }}
                >
                  {Math.round(weatherTemp)}°
                </p>
                {weatherLine && (
                  <p className="mt-2 text-[17px] text-[#b7b1d3] sm:text-[19px]">{weatherLine}</p>
                )}
              </div>
            </div>
          )}

          {weatherTemp != null && hours.length > 0 && <Separator />}

          {hours.length > 0 && (
            <div className="flex items-stretch gap-5 sm:gap-6">
              {hours.map((hour) => {
                const Icon = WEATHER_ICONS[hour.condition] ?? Cloud;
                return (
                  <div key={hour.at} className="min-w-[58px] text-center">
                    <p className="text-[12px] font-medium tabular-nums text-[#a49fc0]">
                      {HOUR_FORMAT.format(new Date(hour.at))}
                    </p>
                    <Icon
                      size={26}
                      strokeWidth={1.7}
                      aria-hidden="true"
                      className="mx-auto my-1.5 text-[#7dd3fc]"
                    />
                    <p className="text-[20px] font-medium tabular-nums text-[#ece9f6]">
                      {Math.round(hour.temp)}°
                    </p>
                    {hour.precipProb != null && (
                      <p className="mt-0.5 text-[13px] tabular-nums text-[#7dd3fc]">
                        {Math.round(hour.precipProb)}
                        {'\u00A0'}%
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {(weatherTemp != null || hours.length > 0) && (netatmoIndoor != null || airCo2 != null) && (
            <Separator />
          )}

          {netatmoIndoor != null && (
            <div className="flex items-center gap-3">
              <Thermometer
                size={30}
                strokeWidth={1.7}
                aria-hidden="true"
                className="text-[#f5b453]"
              />
              <div>
                <p className="text-[30px] font-medium leading-none tabular-nums">
                  {formatTemp(netatmoIndoor)}
                </p>
                <p className="mt-1.5 text-[14px] text-[#a49fc0]">Intérieur</p>
              </div>
            </div>
          )}

          {netatmoIndoor != null && airCo2 != null && <Separator />}

          {airCo2 != null && (
            <div className="flex items-center gap-3">
              <Wind
                size={30}
                strokeWidth={1.7}
                aria-hidden="true"
                className="text-[#7dd3fc]"
              />
              <div>
                <p className="text-[30px] font-medium leading-none tabular-nums">
                  {Math.round(airCo2)}
                  <span className="ml-1 text-[14px] text-[#a49fc0]">ppm</span>
                </p>
                <p
                  className="mt-1.5 text-[14px]"
                  style={{ color: co2Info?.color ?? '#a49fc0' }}
                >
                  {co2Info?.label ?? 'CO₂'}
                </p>
              </div>
            </div>
          )}
          </section>
        )}

        <footer className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {pills.map((pill) => (
              <Pill key={pill.key} tone={pill.tone} icon={pill.icon} dot={pill.dot}>
                {pill.label}
              </Pill>
            ))}
          </div>
          <p className="text-[15px] font-medium text-[#a49fc0] sm:text-[16px]">
            Touchez l’écran pour réveiller Orion
          </p>
        </footer>
      </div>
    </div>
  );
}

function Separator() {
  return <span aria-hidden="true" className="hidden h-24 w-px shrink-0 bg-white/10 sm:block" />;
}
