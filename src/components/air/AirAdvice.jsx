import { useState } from 'react';
import { BellPlus, Lightbulb } from 'lucide-react';
import { setAirReminder } from '../../utils/airReminder';

/**
 * Bandeau « Conseil » : un seul conseil, choisi par les règles d'airAdvice.
 * @param {{advice: {title: string, detail: string, color: string}}} props
 */
export default function AirAdvice({ advice }) {
  const [reminded, setReminded] = useState(false);

  const remind = () => {
    setAirReminder(30);
    setReminded(true);
  };

  return (
    <section
      className="flex min-h-[60px] shrink-0 flex-wrap items-center gap-2 rounded-card border border-border bg-surface px-3 py-2"
      style={{ borderLeft: `3px solid ${advice.color}` }}
      aria-label="Conseil air"
    >
      <Lightbulb
        size={18}
        aria-hidden="true"
        className="shrink-0"
        style={{ color: advice.color }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-text">{advice.title}</p>
        <p className="truncate text-[11px] text-muted-2">{advice.detail}</p>
      </div>
      <button
        type="button"
        onClick={remind}
        disabled={reminded}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-field border border-border px-2.5 text-[11px] font-medium text-muted transition-colors hover:border-accent-hover/70 hover:text-text disabled:cursor-default disabled:text-[#80efb9]"
      >
        <BellPlus size={14} aria-hidden="true" />
        {reminded ? 'Rappel dans 30 min' : 'Me le rappeler dans 30 min'}
      </button>
      <span aria-live="polite" className="sr-only">
        {reminded ? 'Rappel programmé dans 30 minutes.' : ''}
      </span>
    </section>
  );
}
