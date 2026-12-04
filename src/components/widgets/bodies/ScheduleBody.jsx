import { useMemo } from 'react';
import useScheduleStore from '../../../store/useScheduleStore';
import Switch from '../Switch';
import { rowsFit } from './bodyUtils';
import { Empty, Row } from './ui';

/**
 * Programmations locales : heure, libellé et interrupteur.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function ScheduleBody({ bh, mobile }) {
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
