import { Suspense } from 'react';
import { WIDGET_BODIES } from './bodies';

// Réexport pour les anciens imports `{ Switch } from './widgets/WidgetBody'`.
export { default as Switch } from './Switch';
export { Row } from './bodies/ui';

/**
 * Contenu des widgets du tableau de bord. Chaque corps s'adapte à la place
 * disponible (`w` × `bh` en px) : on masque le secondaire plutôt que d'ajouter
 * un défilement. Les widgets « proposed » du catalogue sont des aperçus.
 *
 * Le composant réel est résolu dans le registre `bodies` et chargé en lazy.
 * @param {{ widget: Object, w: number, bh: number, mobile?: boolean, energy?: Object|null }} props
 */
export default function WidgetBody({ widget, w, bh, mobile = false, energy = null }) {
  const Body = WIDGET_BODIES[widget.type];
  if (!Body) return null;
  return (
    <Suspense fallback={null}>
      <Body widget={widget} w={w} bh={bh} mobile={mobile} energy={energy} />
    </Suspense>
  );
}
