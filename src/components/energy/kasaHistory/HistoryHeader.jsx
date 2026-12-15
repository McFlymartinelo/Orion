import { formatCost, formatEnergy } from '../../../data/energy';
import PlugPicker from './PlugPicker';
import PeriodToggle from './PeriodToggle';

/**
 * En-tête de l'historique : total de la période, sélecteur de prise et de période.
 * @param {{ totalLabel: string, total: number, allPlugs: Array<object>, pickerOptions: Array<{ id: string, label: string }>, effectiveSelection: string, selectedLabel: string, pickerOpen: boolean, onTogglePicker: () => void, onSelectPlug: (id: string) => void, pickerRef: React.RefObject<HTMLDivElement>, compactWidth: boolean, singleColor: string, allColorsGradient: string, colorFor: (id: string) => string, view: string, onChangeView: (view: string) => void }} props
 */
export default function HistoryHeader({
  totalLabel,
  total,
  allPlugs,
  pickerOptions,
  effectiveSelection,
  selectedLabel,
  pickerOpen,
  onTogglePicker,
  onSelectPlug,
  pickerRef,
  compactWidth,
  singleColor,
  allColorsGradient,
  colorFor,
  view,
  onChangeView,
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-start gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1">
        <p className="text-[9px] uppercase leading-3 tracking-[0.14em] text-slate-500">
          {totalLabel}
        </p>
        <p className="mt-0.5 whitespace-nowrap font-display text-lg font-bold leading-6 tabular-nums text-white">
          {formatEnergy(total)}
          <span className="ml-1.5 align-middle text-[10px] font-semibold text-slate-400">
            ≈ {formatCost(total)}
          </span>
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        <PlugPicker
          allPlugs={allPlugs}
          pickerOptions={pickerOptions}
          effectiveSelection={effectiveSelection}
          selectedLabel={selectedLabel}
          pickerOpen={pickerOpen}
          onToggle={onTogglePicker}
          onSelect={onSelectPlug}
          pickerRef={pickerRef}
          compactWidth={compactWidth}
          singleColor={singleColor}
          allColorsGradient={allColorsGradient}
          colorFor={colorFor}
        />
        <PeriodToggle view={view} onChange={onChangeView} compactWidth={compactWidth} />
      </div>
    </div>
  );
}
