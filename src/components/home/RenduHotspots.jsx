import { useEffect, useRef, useState } from 'react';
import useOrionStore from '../../store/useOrionStore';
import { RENDU_GROUPES, RENDU_GROUPES_ACTIFS } from '../../data/renduGroups';
import { kelvinToHex } from '../../utils/hueColor';

const LONG_PRESS_MS = 500;
const TOOLTIP_MS = 1800;
const DEFAULT_COLOR = '#f5b453';

/** État visuel d'un groupe : allumé, luminosité max et couleur de la lampe la plus lumineuse. */
function groupInfo(devices, groupe) {
  let on = false;
  let brightness = 0;
  let color = DEFAULT_COLOR;

  for (const id of RENDU_GROUPES[groupe].appareils) {
    const device = devices[id];
    if (!device?.on) continue;
    on = true;
    const level = device.brightness ?? 60;
    if (level >= brightness) {
      brightness = level;
      color = device.color ?? kelvinToHex(device.kelvin) ?? DEFAULT_COLOR;
    }
  }
  return { on, brightness, color };
}

function toggleGroup(groupe) {
  const state = useOrionStore.getState();
  const appareils = RENDU_GROUPES[groupe].appareils;
  // La TV n'utilise pas `toggleDevice` (intégration dédiée jointSPACE).
  if (appareils.length === 1 && state.devices[appareils[0]]?.tvId) {
    state.toggleTvPower();
    return;
  }
  const allumer = !appareils.some((id) => state.devices[id]?.on);
  appareils.forEach((id) => {
    if (Boolean(state.devices[id]?.on) !== allumer) state.toggleDevice(id);
  });
}

/** Appui long : ouvre la fiche de la lampe. La fiche pièce (prompt 2) remplacera cet appel. */
function openDetail(groupe, devices) {
  const appareils = RENDU_GROUPES[groupe].appareils;
  const id = appareils.find((deviceId) => devices[deviceId]?.on) ?? appareils[0];
  if (id) useOrionStore.getState().selectDevice(id);
}

/**
 * Pastilles tactiles posées sur le rendu Blender, dans le repère exact de
 * l'image 16:9 (coordonnées `hotspot` en % de `renduGroups.js`).
 * Toucher = basculer le groupe ; appui long (500 ms) = ouvrir la fiche.
 */
export default function RenduHotspots() {
  const devices = useOrionStore((s) => s.devices);
  const longPressTimer = useRef(null);
  const tooltipTimer = useRef(null);
  const longPressed = useRef(false);
  const [tip, setTip] = useState(null);

  useEffect(
    () => () => {
      clearTimeout(longPressTimer.current);
      clearTimeout(tooltipTimer.current);
    },
    []
  );

  const showTip = (groupe) => {
    setTip(groupe);
    clearTimeout(tooltipTimer.current);
    tooltipTimer.current = setTimeout(() => setTip(null), TOOLTIP_MS);
  };

  const onPointerDown = (event, groupe) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    longPressed.current = false;
    clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setTip(null);
      openDetail(groupe, useOrionStore.getState().devices);
    }, LONG_PRESS_MS);
  };

  const onPointerUp = (event, groupe) => {
    clearTimeout(longPressTimer.current);
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    event.preventDefault();
    if (RENDU_GROUPES[groupe].ouvreFiche) {
      openDetail(groupe, useOrionStore.getState().devices);
      return;
    }
    toggleGroup(groupe);
    showTip(groupe);
  };

  const cancelLongPress = () => {
    clearTimeout(longPressTimer.current);
    longPressed.current = false;
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {RENDU_GROUPES_ACTIFS.map((groupe) => {
        const groupeData = RENDU_GROUPES[groupe];
        const hotspot = groupeData.hotspot;
        if (!hotspot) return null;
        const { on, brightness, color } = groupInfo(devices, groupe);
        const libelle = groupeData.libelle;
        const isTv = groupeData.appareils.some((id) => devices[id]?.tvId);
        const ouvreFiche = Boolean(groupeData.ouvreFiche);
        // Une prise (clim) n'a pas de luminosité : son état se résume à on/off.
        const aLuminosite = groupeData.appareils.some(
          (id) => typeof devices[id]?.brightness === 'number'
        );
        const etat = on ? (aLuminosite ? `${Math.round(brightness)}\u00A0%` : 'allumée') : 'éteinte';
        const tipVisible = tip === groupe;

        return (
          <div
            key={groupe}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
          >
            <button
              type="button"
              onPointerDown={(event) => onPointerDown(event, groupe)}
              onPointerUp={(event) => onPointerUp(event, groupe)}
              onPointerCancel={cancelLongPress}
              onPointerLeave={cancelLongPress}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  if (event.shiftKey || ouvreFiche) openDetail(groupe, devices);
                  else {
                    toggleGroup(groupe);
                    showTip(groupe);
                  }
                }
              }}
              aria-label={
                ouvreFiche
                  ? `${libelle}. Ouvrir la fiche 3D.`
                  : isTv
                    ? `${libelle}, ${on ? 'allumée' : 'éteinte'}. Toucher pour ${on ? 'mettre en veille' : 'allumer'}, appui long pour ouvrir la télécommande.`
                    : `${libelle}, ${on ? (aLuminosite ? `allumée à ${Math.round(brightness)}\u00A0%` : 'allumée') : 'éteinte'}. Toucher pour ${on ? 'éteindre' : 'allumer'}${aLuminosite ? ', appui long pour régler' : ''}.`
              }
              aria-pressed={ouvreFiche ? undefined : on}
              title={
                ouvreFiche
                  ? `${libelle} · ouvrir la fiche`
                  : isTv
                    ? `${libelle} · ${on ? 'allumée' : 'éteinte'}`
                    : `${libelle} · ${etat}`
              }
              className="group flex h-11 w-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <span
                aria-hidden="true"
                className={`block rounded-full border-2 transition-all duration-200 ${
                  on
                    ? 'h-5 w-5'
                    : isTv
                      ? 'h-4 w-4 border-[#a49fc0] bg-black/35 group-hover:bg-black/55'
                      : 'h-4 w-4 border-white/70 bg-black/35 group-hover:bg-black/55'
                }`}
                style={
                  on
                    ? {
                        backgroundColor: color,
                        borderColor: 'rgba(255,255,255,0.9)',
                        boxShadow: `0 0 14px 5px ${color}99`,
                      }
                    : undefined
                }
              />
            </button>

            {tipVisible && (
              <span
                role="status"
                className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-field border border-border bg-surface-2/95 px-2.5 py-1.5 text-[11px] font-medium text-text shadow-xl"
              >
                {libelle} · {etat}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
