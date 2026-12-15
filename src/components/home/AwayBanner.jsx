import { Footprints } from 'lucide-react';
import useLayoutStore from '../../store/useLayoutStore';
import { deactivateAwayMode } from '../../utils/awayMode';

/** Bandeau discret affiché sur l'accueil quand le mode absent est actif. */
export default function AwayBanner() {
  const awayMode = useLayoutStore((s) => s.awayMode);
  if (!awayMode) return null;
  return (
    <div
      role="status"
      className="mx-4 mb-2 flex shrink-0 items-center justify-between gap-2 rounded-field border border-[#f5b45366] bg-[#f5b45314] px-3 py-1.5 text-[12px] text-[#f5d19b]"
    >
      <span className="flex min-w-0 items-center gap-2">
        <Footprints size={15} className="shrink-0" aria-hidden="true" />
        <span className="truncate font-medium">Mode absent actif — maison sécurisée</span>
      </span>
      <button
        type="button"
        onClick={deactivateAwayMode}
        className="min-h-9 shrink-0 rounded-field border border-[#f5b45355] px-2.5 text-[11px] font-semibold text-[#f5d19b] transition-colors hover:bg-[#f5b45322]"
      >
        Désactiver
      </button>
    </div>
  );
}
