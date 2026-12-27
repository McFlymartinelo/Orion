/**
 * Façade du module de programme de confort.
 * Le code est découpé dans `src/utils/comfort/`.
 */
export { DEFAULT_THERMAL } from './comfort/thermal';
export {
  formatClock,
  clockMinutes,
  formatDuration,
  nextDailyTime,
  timeOnDay,
  dayLabel,
} from './comfort/format';
export {
  heatCop,
  coolCop,
  maxHeatThermalW,
  maxCoolThermalW,
  maintenanceThermalW,
  maintenanceElectricW,
  passiveTemp,
  passiveTempForecast,
  forecastAt,
} from './comfort/thermal';
export {
  simulatePreheat,
  optimizeStart,
  maintenanceEnergy,
} from './comfort/simulation';
export { buildClimateProgram, buildComfortSchedules } from './comfort/program';
export { buildComfortPlan } from './comfort/plan';
