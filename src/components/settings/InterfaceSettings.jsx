import useLayoutStore from '../../store/useLayoutStore';

/** Interrupteur « Nouvelle interface » des réglages actuels (choix propre à chaque appareil). */
export default function InterfaceSettings() {
  const setNewInterface = useLayoutStore((s) => s.setNewInterface);

  return (
    <button
      type="button"
      role="switch"
      aria-checked="false"
      onClick={() => setNewInterface(true)}
      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-field px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]"
    >
      <span className="min-w-0">
        <span className="block text-[12px] font-medium text-text">Nouvelle interface</span>
        <span className="block text-[10px] text-muted-2">En travaux, sur cet appareil seulement</span>
      </span>
      <span aria-hidden="true" className="relative h-[18px] w-8 shrink-0 rounded-full bg-white/15">
        <span className="absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white" />
      </span>
    </button>
  );
}
