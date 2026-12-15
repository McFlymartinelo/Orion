import { useCallback, useRef } from 'react';
import { Minus, Plus, Snowflake, Wind, Droplets, Flame, Zap, Power } from 'lucide-react';
import useOrionStore from '../store/useOrionStore';
import { ELECTRICITY_PRICE_PER_KWH } from '../data/energy';
import { formatTemp } from '../utils/format';

const GAUGE_SIZE = 200;
const CENTER = GAUGE_SIZE / 2;
const RADIUS = 80;
const START_ANGLE = 135; // début de l'arc (bas gauche)
const SWEEP = 270; // ouverture totale de l'arc (270°)
const END_ANGLE = START_ANGLE + SWEEP;
const TEMP_MIN = 16;
const TEMP_MAX = 30;

const MODES = [
  { id: 'cool', label: 'Cool', emoji: '❄️', Icon: Snowflake },
  { id: 'heat', label: 'Heat', emoji: '🔥', Icon: Flame },
  { id: 'fan', label: 'Fan', emoji: '🌪️', Icon: Wind },
  { id: 'dry', label: 'Dry', emoji: '💧', Icon: Droplets },
];

const FAN_SPEEDS = [
  { value: 1, label: 'Faible' },
  { value: 2, label: 'Moyenne' },
  { value: 3, label: 'Forte' },
];

function polarToCartesian(angleDeg, radius = RADIUS) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(angleRad),
    y: CENTER + radius * Math.sin(angleRad),
  };
}

function describeArc(startAngle, endAngle, radius = RADIUS) {
  const start = polarToCartesian(startAngle, radius);
  const end = polarToCartesian(endAngle, radius);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

function tempToAngle(temp) {
  const fraction = (temp - TEMP_MIN) / (TEMP_MAX - TEMP_MIN);
  return START_ANGLE + fraction * SWEEP;
}

function angleToTemp(rawAngle) {
  let angle = rawAngle;
  if (angle < START_ANGLE) angle += 360;
  const clamped = Math.min(END_ANGLE, Math.max(START_ANGLE, angle));
  const fraction = (clamped - START_ANGLE) / SWEEP;
  return TEMP_MIN + fraction * (TEMP_MAX - TEMP_MIN);
}

function formatWatts(watts) {
  if (watts == null || Number.isNaN(Number(watts))) return '—';
  const n = Number(watts);
  if (n >= 100) return `${Math.round(n)} W`;
  return `${n.toFixed(1)} W`;
}

function formatKwh(kwh) {
  if (kwh == null || Number.isNaN(Number(kwh))) return null;
  const n = Number(kwh);
  if (n >= 100) return `${Math.round(n)} kWh`;
  return `${n.toFixed(2)} kWh`;
}

function formatPrice(kwh) {
  if (kwh == null || Number.isNaN(Number(kwh))) return null;
  return `${(Number(kwh) * ELECTRICITY_PRICE_PER_KWH).toFixed(2)} €`;
}

export default function ClimateControlWidget({ deviceId = 'clim-mobile', compact = false }) {
  const device = useOrionStore((s) => s.devices[deviceId]);
  const powerPlug = useOrionStore((s) => {
    const clim = s.devices[deviceId];
    return clim?.powerPlugId ? s.devices[clim.powerPlugId] ?? null : null;
  });
  const tuya = useOrionStore((s) => s.tuya);
  const midea = useOrionStore((s) => s.midea);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const adjustTargetTemp = useOrionStore((s) => s.adjustTargetTemp);
  const setTargetTemp = useOrionStore((s) => s.setTargetTemp);
  const setClimateMode = useOrionStore((s) => s.setClimateMode);
  const setFanSpeed = useOrionStore((s) => s.setFanSpeed);

  const svgRef = useRef(null);
  const dragging = useRef(false);

  const updateFromPointer = useCallback(
    (clientX, clientY) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const scaleX = GAUGE_SIZE / rect.width;
      const scaleY = GAUGE_SIZE / rect.height;
      const x = (clientX - rect.left) * scaleX - CENTER;
      const y = (clientY - rect.top) * scaleY - CENTER;
      const rawAngle = (Math.atan2(y, x) * 180) / Math.PI + 90;
      const angle = rawAngle < 0 ? rawAngle + 360 : rawAngle;
      const temp = angleToTemp(angle);
      setTargetTemp(deviceId, Math.round(temp));
    },
    [deviceId, setTargetTemp]
  );

  const handlePointerDown = (e) => {
    dragging.current = true;
    e.target.setPointerCapture?.(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };
  const handlePointerMove = (e) => {
    if (!dragging.current) return;
    updateFromPointer(e.clientX, e.clientY);
  };
  const handlePointerUp = () => {
    dragging.current = false;
  };

  if (!device) return null;

  const climateLink = device.mideaId
    ? { status: midea, label: 'Midea' }
    : device.tuyaId
      ? { status: tuya, label: 'Tuya' }
      : null;

  // Le mode chauffage est propre au PortaSplit (réversible) ; le fallback Tuya
  // DrPrepare ne l'expose pas.
  const modes = device.mideaId ? MODES : MODES.filter((m) => m.id !== 'heat');

  const climatePending = Boolean(device.pending);
  const climateOffline = Boolean(device.offline);
  const climateBusy = Boolean(device.controlling);
  const climateUnknown = climatePending || climateOffline || climateBusy;
  const climateOn = Boolean(device.on) && !climateUnknown;

  const powerPlugPending = Boolean(powerPlug?.pending);
  const powerPlugOffline = Boolean(powerPlug?.offline);
  const powerPlugUnknown = powerPlugPending || powerPlugOffline;
  const powerPlugUnknownLabel = powerPlugPending ? 'Synchro…' : 'Hors ligne';

  const targetTemp = device.targetTemp ?? 21;
  const knobAngle = tempToAngle(targetTemp);
  const knobPos = polarToCartesian(knobAngle);
  const trackPath = describeArc(START_ANGLE, END_ANGLE);
  const progressPath = describeArc(START_ANGLE, knobAngle);

  // Variante compacte (feuille latérale tablette) : jauge à gauche, réglages à
  // droite, pour tenir dans la hauteur de l'écran sans défilement.
  if (compact) {
    return (
      <div className="orion-fade-in rounded-2xl border border-white/10 bg-white/[0.03] p-3 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[13px] font-semibold text-white">{device.name}</h3>
              {climateLink && (
                <span
                  title={
                    climateLink.status.connected
                      ? `${climateLink.label} connecté`
                      : climateLink.status.error || `${climateLink.label} hors ligne`
                  }
                  className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                    climateLink.status.connected
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                      : 'bg-slate-500'
                  }`}
                />
              )}
            </div>
            <p className="truncate text-[10px] text-slate-400">Climatisation mobile · Séjour</p>
          </div>
          <button
            onClick={() => toggleDevice(deviceId)}
            disabled={climateUnknown}
            className={`min-h-9 shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide transition ${
              climateOn
                ? 'bg-sky-400/20 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.4)]'
                : 'bg-white/5 text-slate-400'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {climateUnknown
              ? climateBusy || climatePending
                ? 'Synchro…'
                : 'Hors ligne'
              : climateOn
                ? 'Marche'
                : 'Arrêt'}
          </button>
        </div>

        <div className="grid grid-cols-[160px_minmax(0,1fr)] items-start gap-3">
          <div>
            <div className="relative mx-auto flex h-[150px] w-[150px] items-center justify-center">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${GAUGE_SIZE} ${GAUGE_SIZE}`}
                className="h-full w-full touch-none"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              >
                <path d={trackPath} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth={10} strokeLinecap="round" />
                <path
                  d={progressPath}
                  fill="none"
                  stroke={climateOn ? '#38bdf8' : '#64748b'}
                  strokeWidth={10}
                  strokeLinecap="round"
                  style={climateOn ? { filter: 'drop-shadow(0 0 6px rgba(56,189,248,0.7))' } : undefined}
                />
                <circle
                  cx={knobPos.x}
                  cy={knobPos.y}
                  r={9}
                  fill="#0b1120"
                  stroke={climateOn ? '#38bdf8' : '#64748b'}
                  strokeWidth={3}
                />
              </svg>
              <div className="pointer-events-none absolute flex flex-col items-center">
                <span className="font-display text-3xl font-bold tabular-nums text-white">{targetTemp}°</span>
                <span className="mt-0.5 text-[10px] text-slate-400">
                  Ressenti {formatTemp(device.currentTemp, { unit: '°C' })}
                </span>
              </div>
            </div>

            <div className="mt-1 flex items-center justify-center gap-5">
              <button
                onClick={() => adjustTargetTemp(deviceId, -1)}
                disabled={climateUnknown}
                aria-label="Baisser la consigne"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus size={18} />
              </button>
              <button
                onClick={() => adjustTargetTemp(deviceId, 1)}
                disabled={climateUnknown}
                aria-label="Augmenter la consigne"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus size={18} />
              </button>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            {powerPlug && (
              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                  powerPlug.on
                    ? 'border-amber-400/50 bg-amber-400/10 shadow-[0_0_16px_rgba(245,158,11,0.25)]'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      powerPlug.on ? 'bg-amber-400/20 text-amber-300' : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    <Zap size={13} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-white">{powerPlug.name}</p>
                    <p className="truncate text-[10px] text-slate-400">
                      {powerPlugUnknown
                        ? powerPlugUnknownLabel
                        : powerPlug.on
                          ? formatWatts(powerPlug.watts)
                          : 'Éteint'}
                    </p>
                  </div>
                </div>
                {powerPlugUnknown ? (
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[8px] font-semibold uppercase tracking-wide text-slate-500">
                    {powerPlugUnknownLabel}
                  </span>
                ) : (
                  <div
                    role="switch"
                    aria-checked={powerPlug.on}
                    aria-label={`Activer ${powerPlug.name}`}
                    onClick={() => toggleDevice(powerPlug.id)}
                    className={`flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border px-0.5 transition ${
                      powerPlug.on
                        ? 'justify-end border-amber-400/60 bg-amber-400/30'
                        : 'justify-start border-white/10 bg-white/5'
                    }`}
                  >
                    <span
                      className={`flex h-[22px] w-[22px] items-center justify-center rounded-full bg-white shadow transition ${
                        powerPlug.on ? 'text-amber-500' : 'text-slate-400'
                      }`}
                    >
                      <Power size={12} />
                    </span>
                  </div>
                )}
              </div>
            )}

            <div>
              <p className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">Mode</p>
              <div className={`grid gap-1.5 ${modes.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {modes.map(({ id, label, Icon }) => {
                  const active = device.mode === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setClimateMode(deviceId, id)}
                      disabled={climateUnknown}
                      className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-1 text-[10px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-sky-400/50 bg-sky-400/15 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                          : 'border-white/10 bg-white/[0.02] text-slate-400 hover:bg-white/[0.06]'
                      }`}
                    >
                      <Icon size={13} />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">Ventilation</p>
              <div className="grid grid-cols-3 gap-1.5">
                {FAN_SPEEDS.map(({ value, label }) => {
                  const active = device.fanSpeed === value;
                  return (
                    <button
                      key={value}
                      onClick={() => setFanSpeed(deviceId, value)}
                      disabled={climateUnknown}
                      className={`min-h-10 rounded-xl border px-1 text-[10px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
                          : 'border-white/10 bg-white/[0.02] text-slate-400 hover:bg-white/[0.06]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {device.controlError && (
          <p role="alert" className="mt-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-[10px] text-amber-200">
            {device.controlError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="orion-fade-in rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-white">{device.name}</h3>
            {climateLink && (
              <span
                title={
                  climateLink.status.connected
                    ? `${climateLink.label} connecté`
                    : climateLink.status.error || `${climateLink.label} hors ligne`
                }
                className={`inline-block h-2 w-2 rounded-full ${
                  climateLink.status.connected
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                    : 'bg-slate-500'
                }`}
              />
            )}
          </div>
          <p className="text-[11px] text-slate-400">Climatisation mobile · Séjour</p>
        </div>
        <button
          onClick={() => toggleDevice(deviceId)}
          disabled={climateUnknown}
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition ${
            climateOn
              ? 'bg-sky-400/20 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.4)]'
              : 'bg-white/5 text-slate-400'
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {climateUnknown
            ? climateBusy || climatePending
              ? 'Synchro…'
              : 'Hors ligne'
            : climateOn
              ? 'Marche'
              : 'Arrêt'}
        </button>
      </div>

      {powerPlug && (
        <div
          className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${
            powerPlug.on
              ? 'border-amber-400/50 bg-amber-400/10 shadow-[0_0_16px_rgba(245,158,11,0.25)]'
              : 'border-white/10 bg-white/[0.03]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                powerPlug.on ? 'bg-amber-400/20 text-amber-300' : 'bg-white/5 text-slate-500'
              }`}
            >
              <Zap size={16} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{powerPlug.name}</p>
              <p className="text-[11px] text-slate-400">
                {powerPlugUnknown
                  ? powerPlugUnknownLabel
                  : powerPlug.on
                    ? formatWatts(powerPlug.watts)
                    : 'Éteint'}
                {!powerPlugUnknown && powerPlug.on && powerPlug.hasEmeter && powerPlug.voltage != null && (
                  <span className="text-slate-500"> · {Math.round(powerPlug.voltage)} V</span>
                )}
              </p>
              {!powerPlugUnknown && powerPlug.hasEmeter && formatKwh(powerPlug.energyKwh) && (
                <p className="mt-0.5 text-[10px] text-slate-500">
                  Cumul {formatKwh(powerPlug.energyKwh)}
                  {formatPrice(powerPlug.energyKwh) && <span> · ≈ {formatPrice(powerPlug.energyKwh)}</span>}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!powerPlugUnknown && powerPlug.on && (
              <span className="flex items-center gap-1 rounded-lg bg-amber-400/10 px-2 py-1 font-display text-sm font-bold tabular-nums text-amber-300">
                <Zap size={12} className="opacity-80" />
                {formatWatts(powerPlug.watts).replace(' W', '')}
                <span className="text-[10px] font-semibold opacity-70">W</span>
              </span>
            )}
            {powerPlugUnknown ? (
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                {powerPlugUnknownLabel}
              </span>
            ) : (
              <div
                role="switch"
                aria-checked={powerPlug.on}
                onClick={() => toggleDevice(powerPlug.id)}
                className={`flex h-7 w-12 cursor-pointer items-center rounded-full border transition ${
                  powerPlug.on
                    ? 'justify-end border-amber-400/60 bg-amber-400/30'
                    : 'justify-start border-white/10 bg-white/5'
                } px-0.5`}
              >
                <span
                  className={`flex h-[22px] w-[22px] items-center justify-center rounded-full bg-white shadow transition ${
                    powerPlug.on ? 'text-amber-500' : 'text-slate-400'
                  }`}
                >
                  <Power size={12} />
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="relative mx-auto flex h-[200px] w-[200px] items-center justify-center">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${GAUGE_SIZE} ${GAUGE_SIZE}`}
          className="h-full w-full touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <path d={trackPath} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth={10} strokeLinecap="round" />
          <path
            d={progressPath}
            fill="none"
            stroke={climateOn ? '#38bdf8' : '#64748b'}
            strokeWidth={10}
            strokeLinecap="round"
            style={climateOn ? { filter: 'drop-shadow(0 0 6px rgba(56,189,248,0.7))' } : undefined}
          />
          <circle
            cx={knobPos.x}
            cy={knobPos.y}
            r={9}
            fill="#0b1120"
            stroke={climateOn ? '#38bdf8' : '#64748b'}
            strokeWidth={3}
          />
        </svg>

        <div className="pointer-events-none absolute flex flex-col items-center">
          <span className="font-display text-4xl font-bold tabular-nums text-white">{targetTemp}°</span>
          <span className="mt-1 text-[11px] text-slate-400">
            Ressenti {formatTemp(device.currentTemp, { unit: '°C' })}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-6">
        <button
          onClick={() => adjustTargetTemp(deviceId, -1)}
          disabled={climateUnknown}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus size={18} />
        </button>
        <button
          onClick={() => adjustTargetTemp(deviceId, 1)}
          disabled={climateUnknown}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">Mode</p>
        <div className={`grid gap-2 ${modes.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {modes.map(({ id, label, Icon }) => {
            const active = device.mode === id;
            return (
              <button
                key={id}
                onClick={() => setClimateMode(deviceId, id)}
                disabled={climateUnknown}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? 'border-sky-400/50 bg-sky-400/15 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                    : 'border-white/10 bg-white/[0.02] text-slate-400 hover:bg-white/[0.06]'
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">Ventilation</p>
        <div className="grid grid-cols-3 gap-2">
          {FAN_SPEEDS.map(({ value, label }) => {
            const active = device.fanSpeed === value;
            return (
              <button
                key={value}
                onClick={() => setFanSpeed(deviceId, value)}
                disabled={climateUnknown}
                className={`rounded-xl border px-2 py-2 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
                    : 'border-white/10 bg-white/[0.02] text-slate-400 hover:bg-white/[0.06]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {device.controlError && (
        <p role="alert" className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
          {device.controlError}
        </p>
      )}
    </div>
  );
}
