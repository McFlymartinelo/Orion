import {
  BookOpen,
  Clapperboard,
  Footprints,
  Moon,
  PowerOff,
  Sparkles,
  Sunrise,
  Utensils,
} from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';

const SCENE_ICONS = {
  powerOff: PowerOff,
  sparkles: Sparkles,
  clapperboard: Clapperboard,
  moon: Moon,
  footprints: Footprints,
  sunrise: Sunrise,
  bookOpen: BookOpen,
  utensils: Utensils,
};

/**
 * Barre de scènes : une rangée de boutons pleine largeur. Le libellé et le
 * sous-titre restent complets (pas de troncature) ; la scène active prend
 * l'accent violet et son ombre.
 */
export default function SceneBar({ variant = 'full' }) {
  const scenes = useOrionStore((s) => s.scenes);
  const activeScene = useOrionStore((s) => s.activeScene);
  const applyScene = useOrionStore((s) => s.applyScene);

  if (variant === 'compact') {
    return (
      <section className="shrink-0" aria-label="Scènes">
        <h2 className="mb-2 px-4 text-[15px] font-semibold tracking-[-0.01em] text-text">
          Scènes
        </h2>
        <div
          role="group"
          aria-label="Scènes"
          className="orion-hscroll -mx-0 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1"
          style={{ overscrollBehaviorX: 'contain' }}
        >
          {scenes.map((scene) => {
            const Icon = SCENE_ICONS[scene.icon] ?? Sparkles;
            const active = activeScene === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => applyScene(scene.id)}
                aria-pressed={active}
                title={scene.description ? `${scene.label} · ${scene.description}` : scene.label}
                className={`flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-field border px-3.5 text-[13px] font-semibold transition-all duration-150 active:scale-[0.98] ${
                  active
                    ? 'border-accent-hover bg-accent text-white shadow-[0_0_20px_rgba(124,92,255,0.55)]'
                    : 'border-border bg-surface text-text hover:border-accent-hover/60 hover:bg-surface-2'
                }`}
              >
                <Icon
                  size={16}
                  strokeWidth={1.9}
                  className={`shrink-0 ${active ? 'text-white' : 'text-accent-hover'}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{scene.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="orion-scene-bar shrink-0 px-4 pb-3 pt-1">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8" aria-label="Scènes">
        {scenes.map((scene) => {
          const Icon = SCENE_ICONS[scene.icon] ?? Sparkles;
          const active = activeScene === scene.id;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => applyScene(scene.id)}
              aria-pressed={active}
              title={scene.description ? `${scene.label} · ${scene.description}` : scene.label}
              className={`orion-scene-card flex min-h-14 min-w-0 items-center gap-2.5 rounded-field border px-3 py-2 text-left transition-all duration-150 active:scale-[0.98] ${
                active
                  ? 'border-accent-hover bg-accent text-white shadow-[0_0_20px_rgba(124,92,255,0.55)]'
                  : 'border-border bg-surface text-text hover:border-accent-hover/60 hover:bg-surface-2'
              }`}
            >
              <Icon
                size={18}
                strokeWidth={1.9}
                className={`shrink-0 ${active ? 'text-white' : 'text-accent-hover'}`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold leading-4 sm:text-[13px]">
                  {scene.label}
                </span>
                {scene.description && (
                  <span
                    className={`orion-scene-desc mt-0.5 block truncate text-[11px] leading-3.5 sm:text-[12px] ${
                      active ? 'text-white/80' : 'text-muted-2'
                    }`}
                  >
                    {scene.description}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
