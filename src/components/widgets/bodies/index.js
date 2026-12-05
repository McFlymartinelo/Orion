import { lazy } from 'react';

/**
 * Registre des corps de widgets.
 *
 * Chaque type du catalogue pointe vers un composant chargé à la demande
 * (`React.lazy`) : un widget rare ne pèse pas sur le chargement initial.
 * @type {Record<string, import('react').LazyExoticComponent<import('react').ComponentType<Object>>>}
 */
export const WIDGET_BODIES = {
  'energy-power': lazy(() => import('./EnergyPowerBody')),
  'energy-plugs': lazy(() => import('./EnergyPlugsBody')),
  'energy-history': lazy(() => import('./EnergyHistoryBody')),
  'energy-rooms': lazy(() => import('./EnergyRoomsBody')),
  'energy-advice': lazy(() => import('./EnergyAdviceBody')),
  summary: lazy(() => import('./SummaryBody')),
  air: lazy(() => import('./AirBody')),
  climate: lazy(() => import('./ClimateBody')),
  scenes: lazy(() => import('./ScenesBody')),
  lights: lazy(() => import('./LightsBody')),
  plugs: lazy(() => import('./PlugsBody')),
  alexa: lazy(() => import('./AlexaBody')),
  connections: lazy(() => import('./ConnectionsBody')),
  history: lazy(() => import('./HistoryBody')),
  activity: lazy(() => import('./ActivityLogBody')),
  schedule: lazy(() => import('./ScheduleBody')),
  weather: lazy(() => import('./WeatherBody')),
  airquality: lazy(() => import('./AirQualityBody')),
  roomtemp: lazy(() => import('./RoomTempBody')),
  shortcut: lazy(() => import('./ShortcutBody')),
};
