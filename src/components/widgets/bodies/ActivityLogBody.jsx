import {
  Activity as ActivityIcon,
  CalendarClock,
  Power,
  Sparkles,
} from 'lucide-react';
import useActivityStore from '../../../store/useActivityStore';
import { relativeTime, rowsFit } from './bodyUtils';
import { useMinuteTick } from './useMinuteTick';
import { Empty, Row } from './ui';

const ACTIVITY_ICONS = {
  device: Power,
  scene: Sparkles,
  schedule: CalendarClock,
  system: ActivityIcon,
};

/**
 * Journal local des actions récentes.
 * @param {{ bh: number, mobile?: boolean }} props
 */
export default function ActivityLogBody({ bh, mobile }) {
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
