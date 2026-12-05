import { Activity, History, Lightbulb, PieChart, Plug } from 'lucide-react';

/**
 * Types de cartes de la page Énergie. Ils utilisent le même moteur de layout
 * que les widgets de la page Maison (auto-pack, poignées droite/bas).
 */
export const ENERGY_WIDGET_TYPES = {
  'energy-advice': {
    name: 'Conseils conso',
    icon: Lightbulb,
    desc: 'Préchauffage, consignes et économies selon la météo',
    group: 'energy',
    minW: 340,
    minH: 170,
    defR: 26,
  },
  'energy-power': {
    name: 'Puissance mesurée',
    icon: Activity,
    desc: 'Courbe de puissance relevée',
    group: 'energy',
    minW: 380,
    minH: 220,
    defR: 28,
  },
  'energy-plugs': {
    name: 'Par prise',
    icon: Plug,
    desc: 'Puissance et compteur par prise',
    group: 'energy',
    minW: 260,
    // 24 lignes : assez pour afficher les trois prises et leurs interrupteurs
    // 44 px sans devoir faire défiler l'intérieur de la carte.
    minH: 220,
    defR: 24,
  },
  'energy-history': {
    name: 'Historique du compteur',
    icon: History,
    desc: 'Jours, mois, moyenne et prévision',
    group: 'energy',
    minW: 320,
    minH: 240,
    defR: 34,
  },
  'energy-rooms': {
    name: 'Par pièce',
    icon: PieChart,
    desc: 'Puissance par pièce et total estimé du logement',
    group: 'energy',
    minW: 300,
    minH: 160,
    defR: 22,
  },
};
