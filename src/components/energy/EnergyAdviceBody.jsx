import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  Clock,
  Flame,
  Gauge,
  Home,
  Lightbulb,
  Moon,
  Play,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { formatCost, formatEnergy } from '../../data/energy';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useComfortStore from '../../store/useComfortStore';
import useOrionStore from '../../store/useOrionStore';
import useScheduleStore from '../../store/useScheduleStore';
import useWeatherStore from '../../store/useWeatherStore';
import { buildClimateProgram, buildComfortPlan } from '../../utils/comfortPlan';
import { useMinuteTick } from '../widgets/bodies/useMinuteTick';

const TIP_ICONS = {
  mode: Flame,
  cop: Gauge,
  savings: Wind,
  'early-start': Clock,
  'morning-limit': Thermometer,
  'evening-limit': Thermometer,
  sun: Sun,
  moon: Moon,
  bulb: Lightbulb,
};

const HERO_TONES = {
  heat: {
    card: 'border-amber-300/25 bg-amber-300/[0.06]',
    icon: 'bg-amber-300/15 text-amber-200',
    badge: 'border-amber-300/25 bg-amber-300/10 text-amber-100',
  },
  cool: {
    card: 'border-sky-400/25 bg-sky-400/[0.06]',
    icon: 'bg-sky-400/15 text-sky-200',
    badge: 'border-sky-400/25 bg-sky-400/10 text-sky-100',
  },
  info: {
    card: 'border-white/10 bg-white/[0.03]',
    icon: 'bg-white/10 text-slate-300',
    badge: 'border-white/10 bg-white/[0.04] text-slate-300',
  },
};

const fmtTargetNumber = (value) => {
  const n = Math.round(Number(value) * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
};
const targetLabel = (value) => `${fmtTargetNumber(value)}\u00A0°C`;
const shortTarget = (value) => `${fmtTargetNumber(value)}°`;

/**
 * Programme de confort du jour : préchauffage matin/soir, maintien et coupures.
 * Le moteur estime le COP, la puissance de maintien et l'électricité selon la
 * météo ; le bouton « Programmer la journée » crée les programmations locales.
 * @param {{ bh: number, w: number, mobile?: boolean }} props
 */
export default function EnergyAdviceBody({ bh = 240, w = 400, mobile = false }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const netatmo = useOrionStore((s) => s.netatmo);
  const setClimateState = useOrionStore((s) => s.setClimateState);
  const weather = useWeatherStore((s) => s.data);
  const profile = useComfortStore((s) => s.profile);
  const schedules = useScheduleStore((s) => s.schedules);
  const upsertSchedule = useScheduleStore((s) => s.upsertSchedule);
  const serverProgram = useClimateProgramStore((s) => s.program);
  const serverStatus = useClimateProgramStore((s) => s.status);
  const fetchServerProgram = useClimateProgramStore((s) => s.fetchProgram);
  const saveServerProgram = useClimateProgramStore((s) => s.saveProgram);
  const [localError, setLocalError] = useState(null);
  const now = useMinuteTick();

  useEffect(() => {
    if (serverStatus === 'idle') fetchServerProgram();
  }, [serverStatus, fetchServerProgram]);

  const plan = useMemo(
    () => buildComfortPlan({ clim, netatmo, weather, profile, now }),
    [clim, netatmo, weather, profile, now]
  );

  const { hero, context, totals, tips } = plan;
  const narrow = w < 380;
  const paused = plan.paused === true;
  const tipLimit = mobile ? 2 : bh >= 220 ? 1 : 0;
  const heroTone = HERO_TONES[hero.tone] ?? HERO_TONES.info;
  const isRunnable = context.direction === 'heat' || context.direction === 'cool';
  const phase = hero.plan;
  const isPreheat = hero.kind === 'morning-preheat' || hero.kind === 'evening-preheat';
  const startNow =
    !paused && Boolean(phase?.startTs) && now >= phase.startTs && now < phase.readyTs;

  const HeroIcon =
    hero.kind === 'night'
      ? Moon
      : hero.kind === 'away'
        ? Home
        : hero.kind === 'hold'
          ? Flame
          : isPreheat
            ? Flame
            : context.direction === 'cool'
              ? Snowflake
              : Lightbulb;

  const expectedProgram = useMemo(
    () =>
      isRunnable
        ? buildClimateProgram({
            morning: plan.morning,
            evening: plan.evening,
            profile,
            direction: context.direction,
          })
        : null,
    [isRunnable, plan.morning, plan.evening, profile, context.direction]
  );

  const expectedSchedules = useMemo(
    () =>
      expectedProgram
        ? expectedProgram.events.map((event) => ({
            ...event,
            days: profile.days,
            enabled: true,
          }))
        : [],
    [expectedProgram, profile.days]
  );

  const localMatches = expectedSchedules.every((expected) => {
    const schedule = schedules.find((item) => item.id === expected.id);
    return (
      schedule &&
      schedule.enabled &&
      schedule.at === expected.at &&
      (expected.targetTemp == null || schedule.targetTemp === expected.targetTemp)
    );
  });

  const sameDays = (a = [], b = []) =>
    [...a].sort((x, y) => x - y).join(',') === [...b].sort((x, y) => x - y).join(',');
  const serverMatches = Boolean(
    serverStatus === 'ready' &&
      serverProgram?.enabled &&
      expectedProgram &&
      sameDays(serverProgram.days, expectedProgram.days) &&
      serverProgram.events?.length === expectedProgram.events.length &&
      expectedProgram.events.every((event) => {
        const saved = serverProgram.events?.find((item) => item.id === event.id);
        return (
          saved &&
          saved.at === event.at &&
          saved.on === event.on &&
          (saved.mode ?? null) === (event.mode ?? null) &&
          (saved.targetTemp ?? null) === (event.targetTemp ?? null)
        );
      })
  );

  const applyProgram = async () => {
    expectedSchedules.forEach((schedule) => upsertSchedule(schedule));
    setLocalError(null);
    if (!expectedProgram) return;
    try {
      await saveServerProgram(expectedProgram);
    } catch {
      setLocalError('Serveur indisponible : programme local activé.');
    }
  };

  const startClimateNow = () => {
    if (!clim || !phase) return;
    setClimateState(clim.id, {
      on: true,
      mode: context.direction,
      targetTemp: Math.round(phase.target * 2) / 2,
    });
  };

  let actionLabel = null;
  let actionIcon = CalendarPlus;
  let onAction = null;
  let actionDisabled = false;
  let actionTone = 'border-amber-300/40 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15';

  if (clim && isRunnable) {
    if (startNow) {
      actionLabel = 'Lancer maintenant';
      actionIcon = Play;
      onAction = startClimateNow;
      actionTone = 'border-sky-400/40 bg-sky-400/15 text-sky-100 hover:bg-sky-400/25';
    } else if (serverMatches) {
      actionLabel = 'Programme serveur actif';
      actionIcon = CalendarCheck;
      actionDisabled = true;
      actionTone = 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200';
    } else if (localMatches && serverStatus === 'error') {
      actionLabel = 'Programme local actif · réessayer';
      actionIcon = CalendarPlus;
      onAction = applyProgram;
    } else {
      actionLabel = 'Programmer la journée';
      actionIcon = CalendarPlus;
      onAction = applyProgram;
    }
  }

  const ActionIcon = actionIcon;

  const compactTimeline =
    isRunnable && plan.morning && plan.evening
      ? [
          {
            id: 'night',
            label: 'Nuit',
            from: profile.nightOffAt,
            to: plan.morning.startAt,
            detail: 'coupé',
            energyKwh: 0,
          },
          {
            id: 'morning',
            label: 'Matin',
            from: plan.morning.startAt,
            to: profile.leaveAt,
            detail: targetLabel(plan.morning.target),
            energyKwh: plan.morning.energyKwh + plan.morning.holdKwh,
            accent: true,
          },
          {
            id: 'away',
            label: 'Absence',
            from: profile.leaveAt,
            to: plan.evening.startAt,
            detail: 'coupé',
            energyKwh: 0,
          },
          {
            id: 'evening',
            label: 'Soir',
            from: plan.evening.startAt,
            to: profile.nightOffAt,
            detail: `${shortTarget(plan.evening.target)}→${shortTarget(
              plan.evening.midTarget
            )}→${shortTarget(plan.evening.lowTarget)}`,
            energyKwh: plan.evening.energyKwh + plan.evening.holdKwh,
            accent: true,
          },
        ]
      : [];

  const maintW = plan.maintenanceW?.morning ?? 0;
  const showPlan = isRunnable && compactTimeline.length > 0;
  const heroBadge = paused
    ? '—'
    : isPreheat
      ? `≈ ${formatEnergy(phase?.energyKwh)}`
      : hero.kind === 'hold'
        ? `≈ ${Math.round(maintW)}\u00A0W`
        : '0\u00A0kWh';

  const timeoutLabel =
    hero.kind === 'hold'
      ? `Coupure à ${hero.id === 'evening-hold' ? profile.nightOffAt : profile.leaveAt}`
      : hero.kind === 'away'
        ? `Reprise à ${plan.evening.startAt}`
        : hero.kind === 'night'
          ? `Reprise à ${plan.morning.startAt}`
          : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={`shrink-0 rounded-xl border px-2.5 py-2 ${heroTone.card}`}>
        <div className="flex items-start gap-2">
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${heroTone.icon}`}
          >
            <HeroIcon size={14} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Programme chauffage
            </p>
            <p className="mt-0.5 text-[11.5px] font-semibold leading-4 text-white">{hero.title}</p>
            <p
              className={`mt-0.5 text-[9.5px] leading-snug text-slate-400 ${
                mobile ? '' : 'line-clamp-2'
              }`}
            >
              {hero.detail}
            </p>
          </div>
          {!narrow && (
            <span
              className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[8.5px] font-semibold ${heroTone.badge}`}
            >
              {heroBadge}
            </span>
          )}
        </div>

        {isPreheat && hero.at && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-1.5 py-0.5">
              <Clock size={10} className="text-slate-500" aria-hidden="true" />
              <span className="text-[8px] uppercase tracking-wide text-slate-500">Départ</span>
              <b className="font-display text-[12px] tabular-nums text-amber-200">{hero.at}</b>
            </div>
            <ArrowRight size={11} className="text-slate-600" aria-hidden="true" />
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-1.5 py-0.5">
              <span className="text-[8px] uppercase tracking-wide text-slate-500">Prêt</span>
              <b className="font-display text-[12px] tabular-nums text-white">{hero.readyAt}</b>
            </div>
            {phase && (
              <span className="text-[8.5px] text-slate-500">
                COP {phase.cop ? phase.cop.toFixed(1) : '—'} ·{' '}
                {phase.powerKw != null ? Math.round(phase.powerKw * 1000) : '—'} W
              </span>
            )}
          </div>
        )}

        {timeoutLabel && (
          <p className="mt-1 text-[9px] font-medium text-slate-400">{timeoutLabel}</p>
        )}

        {actionLabel && (
          <button
            type="button"
            onClick={onAction}
            disabled={actionDisabled}
            className={`mt-1.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-field border px-2 text-[10.5px] font-semibold transition-colors disabled:cursor-default ${actionTone}`}
          >
            <ActionIcon size={13} aria-hidden="true" />
            {actionLabel}
          </button>
        )}
      </div>

      {showPlan && (
        <div className="mt-1.5 shrink-0 space-y-1 rounded-lg border border-white/10 bg-white/[0.02] px-2 py-1">
          {compactTimeline.map((row) => (
            <div key={row.id} className="flex items-center gap-1.5 text-[9px]">
              <span className="w-9 shrink-0 tabular-nums text-slate-500">{row.from}</span>
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  row.accent ? 'bg-amber-300' : 'bg-slate-600'
                }`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate font-medium text-slate-300">
                {row.label}
                <span className="ml-1 font-normal text-slate-500">→ {row.to}</span>
              </span>
              <span className="shrink-0 text-slate-500">{row.detail}</span>
              <span className="w-12 shrink-0 text-right tabular-nums text-slate-400">
                {row.energyKwh > 0.01 ? formatEnergy(row.energyKwh) : 'off'}
              </span>
            </div>
          ))}
          <p className="pt-0.5 text-[8.5px] leading-3 text-slate-500">
            Soir : {plan.evening.midAt} → {targetLabel(plan.evening.midTarget)} ·{' '}
            {plan.evening.lowAt} → {targetLabel(plan.evening.lowTarget)}
          </p>
        </div>
      )}

      {showPlan && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[8.5px]">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-slate-300">
            {formatEnergy(totals.kwh)} · {formatCost(totals.kwh)}/jour
          </span>
          {totals.savingsKwh > 0.1 && (
            <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-emerald-200">
              ≈ {formatEnergy(totals.savingsKwh)} évités
            </span>
          )}
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-slate-400">
            COP {plan.cop?.toFixed(1) ?? '—'} · maintien {Math.round(maintW)} W
          </span>
        </div>
      )}

      {tipLimit > 0 && tips.length > 0 && (
        <div className="mt-1.5 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
          {tips.slice(0, tipLimit).map((tip) => {
            const Icon = TIP_ICONS[tip.id] ?? Lightbulb;
            return (
              <div
                key={tip.id}
                className="flex items-start gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1"
              >
                <Icon size={10} className="mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-medium text-slate-200">{tip.title}</p>
                  <p className="line-clamp-2 text-[9px] leading-3 text-slate-500">{tip.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isRunnable && (
        <p
          className={`shrink-0 pt-1 text-[8.5px] leading-3 ${
            serverMatches
              ? 'font-medium text-emerald-300/90'
              : serverStatus === 'error'
                ? 'font-medium text-amber-300/90'
                : 'text-slate-500'
          }`}
        >
          {serverMatches
            ? 'Serveur actif · continue tablette éteinte'
            : serverStatus === 'error'
              ? localError ??
                (localMatches
                  ? 'Serveur indisponible · repli local'
                  : 'Serveur indisponible · programme non activé')
              : serverStatus === 'ready' && serverProgram?.enabled
                ? 'Programme serveur à mettre à jour'
                : localMatches
                  ? 'Programme local actif'
                  : 'Programme non activé'}
        </p>
      )}

      <p className="mt-auto shrink-0 pt-1 text-[8.5px] leading-3 text-slate-500">
        {context.simulated ? 'Mesures simulées · ' : ''}
        Heures réglables dans ⚙ Réglages → Confort.
      </p>
    </div>
  );
}
