import { ChevronDown, Plug } from 'lucide-react';

/**
 * Sélecteur de prise : bouton compact ou complet et liste déroulante.
 * @param {{ allPlugs: Array<object>, pickerOptions: Array<{ id: string, label: string }>, effectiveSelection: string, selectedLabel: string, pickerOpen: boolean, onToggle: () => void, onSelect: (id: string) => void, pickerRef: React.RefObject<HTMLDivElement>, compactWidth: boolean, singleColor: string, allColorsGradient: string, colorFor: (id: string) => string, menuAlign?: 'left' | 'right' }} props
 */
export default function PlugPicker({
  allPlugs,
  pickerOptions,
  effectiveSelection,
  selectedLabel,
  pickerOpen,
  onToggle,
  onSelect,
  pickerRef,
  compactWidth,
  singleColor,
  allColorsGradient,
  colorFor,
  menuAlign = 'right',
}) {
  if (allPlugs.length === 0) return null;

  const pickerDot = effectiveSelection === 'all' ? allColorsGradient : singleColor;

  return (
    <div ref={pickerRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-haspopup="listbox"
        aria-expanded={pickerOpen}
        aria-label="Prise à afficher"
        title={selectedLabel}
        className={
          compactWidth
            ? 'flex h-[26px] w-[26px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-slate-300 transition hover:border-white/25 hover:bg-white/[0.08]'
            : 'flex max-w-[155px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-medium text-slate-300 transition hover:border-white/25 hover:bg-white/[0.08]'
        }
      >
        {compactWidth ? (
          <Plug
            size={12}
            className="shrink-0"
            style={{ color: effectiveSelection === 'all' ? undefined : singleColor }}
          />
        ) : (
          <>
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: pickerDot }}
              aria-hidden="true"
            />
            <span className="truncate">{selectedLabel}</span>
            <ChevronDown
              size={12}
              className={`shrink-0 text-slate-500 transition-transform ${
                pickerOpen ? 'rotate-180' : ''
              }`}
            />
          </>
        )}
      </button>
      {pickerOpen && (
        <div
          role="listbox"
          aria-label="Prise à afficher"
          className={`absolute top-full z-30 mt-1 min-w-[160px] overflow-hidden rounded-xl border border-white/15 bg-[var(--orion-modal)] p-1 shadow-[0_12px_30px_rgba(0,0,0,0.55)] ${
            menuAlign === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {pickerOptions.map((option) => {
            const active = option.id === effectiveSelection;
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => onSelect(option.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[10px] transition ${
                  active
                    ? 'bg-amber-300/15 text-amber-200'
                    : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    background: option.id === 'all' ? allColorsGradient : colorFor(option.id),
                  }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
