import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Power, RefreshCw, X } from 'lucide-react';
import useOrionStore from '../../store/useOrionStore';
import { DEVICE_TYPES } from '../../data/mockData';
import { hexToRgb } from '../../utils/hueColor';
import VerticalSlider from './VerticalSlider';

const COLOR_PRESETS = [
  { value: '#ffb877', label: 'Ambre' },
  { value: '#ffd9a0', label: 'Chaud' },
  { value: '#7ee787', label: 'Vert' },
  { value: '#38bdf8', label: 'Bleu ciel' },
  { value: '#a855f7', label: 'Violet' },
  { value: '#dc2626', label: 'Rouge' },
  { value: '#f472b6', label: 'Rose' },
  { value: '#ffffff', label: 'Blanc' },
];

const BRIGHTNESS_PRESETS = [
  { value: 100, label: 'Lecture', detail: '100\u00A0%' },
  { value: 40, label: 'Détente', detail: '40\u00A0%' },
  { value: 5, label: 'Veilleuse', detail: '5\u00A0%' },
];

/** Une lampe blanche (peu saturée) pilote le blanc, pas les couleurs. */
function supportsColors(device) {
  if (!device) return false;
  if (typeof device.supportsColor === 'boolean') return device.supportsColor;
  if (device.type === DEVICE_TYPES.YEELIGHT || device.type === DEVICE_TYPES.YEELIGHT_STRIP) return true;
  if (device.type === DEVICE_TYPES.HUE_PLAY) return true;
  if (!device.color) return false;
  const [r, g, b] = hexToRgb(device.color);
  return Math.max(r, g, b) - Math.min(r, g, b) > 0.12;
}

/**
 * Panneau « Réglage » de la lampe sélectionnée.
 * L'intensité met à jour le store immédiatement ; l'envoi API est regroupé
 * dans le store (150 ms). Le blanc temporisé est lui aussi regroupé ici.
 */
export default function LightTuner({ device, onClose, mobile = false }) {
  const setBrightness = useOrionStore((s) => s.setBrightness);
  const setColor = useOrionStore((s) => s.setColor);
  const setKelvin = useOrionStore((s) => s.setKelvin);
  const toggleDevice = useOrionStore((s) => s.toggleDevice);
  const syncHueStatus = useOrionStore((s) => s.syncHueStatus);
  const syncYeelightStatus = useOrionStore((s) => s.syncYeelightStatus);
  const hueScenes = useOrionStore((s) => s.hue.scenes);
  const hueActiveSceneId = useOrionStore((s) => s.hue.activeSceneId);
  const applyHueScene = useOrionStore((s) => s.applyHueScene);

  const [kelvin, setKelvinPreview] = useState(device?.kelvin ?? 4000);
  const [sceneId, setSceneId] = useState('');
  const [customColor, setCustomColor] = useState(device?.color ?? '#ffffff');
  const kelvinTimer = useRef(null);
  const colorTimer = useRef(null);

  useEffect(() => {
    setKelvinPreview(device?.kelvin ?? 4000);
  }, [device?.id, device?.kelvin]);

  useEffect(() => {
    setCustomColor(device?.color ?? '#ffffff');
  }, [device?.id, device?.color]);

  useEffect(() => {
    if (hueActiveSceneId) setSceneId(hueActiveSceneId);
  }, [hueActiveSceneId]);

  useEffect(() => {
    if (sceneId && !hueScenes.some((scene) => scene.id === sceneId)) setSceneId('');
  }, [hueScenes, sceneId]);

  useEffect(() => {
    const timer = kelvinTimer;
    const color = colorTimer;
    return () => {
      clearTimeout(timer.current);
      clearTimeout(color.current);
    };
  }, [device?.id]);

  const sceneGroups = useMemo(() => {
    const groups = new Map();
    for (const scene of hueScenes) {
      const key = scene.groupName || 'Toutes les pièces';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(scene);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'fr'));
  }, [hueScenes]);

  if (!device) {
    return (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-2">
          <Lightbulb size={24} aria-hidden="true" />
        </span>
        <p className="text-[13px] font-semibold text-text">Aucune lampe sélectionnée</p>
        <p className="max-w-[220px] text-[11px] leading-snug text-muted-2">
          Touchez une carte lampe pour régler son intensité, sa couleur ou sa température de blanc.
        </p>
      </div>
    );
  }

  const known = !device.pending && !device.offline;
  const on = Boolean(device.on) && known;
  const color = device.color || '#ffb877';
  const brightness = Math.min(100, Math.max(0, Math.round(device.brightness ?? 0)));
  const showColors = supportsColors(device);
  const showHueScenes = Boolean(device.hueId);

  const handleKelvin = (value) => {
    setKelvinPreview(value);
    clearTimeout(kelvinTimer.current);
    kelvinTimer.current = setTimeout(() => setKelvin(device.id, value), 150);
  };

  const handleCustomColor = (event) => {
    const value = event.target.value;
    setCustomColor(value);
    clearTimeout(colorTimer.current);
    colorTimer.current = setTimeout(() => setColor(device.id, value), 180);
  };

  // Relance uniquement la synchronisation de l'intégration de la lampe :
  // le bouton du bas ne doit jamais basculer une lampe injoignable.
  const retrySync = () => {
    if (device.yeelightId) syncYeelightStatus();
    else syncHueStatus();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-text" title={device.name}>
            {device.name}
          </h2>
          <p className={`mt-0.5 text-[11px] ${on ? 'text-on' : 'text-muted-2'}`}>
            {!known ? (device.pending ? 'Synchronisation…' : 'Hors ligne') : on ? 'Allumée' : 'Éteinte'}
          </p>
        </div>
        {mobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le réglage"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field border border-border bg-surface-2 text-muted transition-colors hover:text-text"
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-hidden">
        <VerticalSlider
          value={brightness}
          onChange={(value) => setBrightness(device.id, value)}
          color={color}
          label={`Intensité de ${device.name}`}
          disabled={!known}
        />
      </div>

      <div className="orion-tuner-presets mt-3 grid shrink-0 grid-cols-1 gap-1.5">
        {BRIGHTNESS_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            onClick={() => setBrightness(device.id, preset.value)}
            disabled={!known}
            className="orion-tuner-preset flex min-h-11 w-full items-center justify-between gap-2 rounded-field border border-border bg-surface-2 px-3 text-[12px] font-medium text-text transition-colors hover:border-accent-hover/60 hover:bg-[#2a2450] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{preset.label}</span>
            <span className="orion-tuner-preset-detail tabular-nums text-muted">
              {preset.detail}
            </span>
          </button>
        ))}
      </div>

      <div className={`mt-3 shrink-0 ${known ? '' : 'opacity-50'}`}>
        {showColors ? (
          <>
            <p className="mb-2 text-[11px] font-medium text-muted">Couleur</p>
            <div className="grid grid-cols-5 gap-2">
              {COLOR_PRESETS.map((preset) => {
                const active = device.color === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      clearTimeout(kelvinTimer.current);
                      setCustomColor(preset.value);
                      setColor(device.id, preset.value);
                    }}
                    disabled={!known}
                    aria-label={`Couleur ${preset.label}`}
                    aria-pressed={active}
                    className={`flex h-11 w-full items-center justify-center rounded-field border transition-transform active:scale-95 disabled:cursor-not-allowed ${
                      active ? 'border-white/80' : 'border-transparent hover:border-white/30'
                    }`}
                  >
                    <span
                      className="h-9 w-9 rounded-full border border-white/20"
                      style={{
                        backgroundColor: preset.value,
                        boxShadow: active ? `0 0 10px ${preset.value}` : 'none',
                      }}
                    />
                  </button>
                );
              })}
            </div>
            <label className="mt-2 flex min-h-11 items-center justify-between gap-2 rounded-field border border-border bg-surface-2 px-3">
              <span className="text-[11px] font-medium text-muted">Couleur personnalisée</span>
              <input
                type="color"
                value={customColor}
                onChange={handleCustomColor}
                disabled={!known}
                aria-label={`Couleur personnalisée de ${device.name}`}
                className="h-8 w-12 cursor-pointer rounded-md border border-border bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>
          </>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-muted">Température de blanc</p>
              <span className="text-[11px] font-semibold tabular-nums text-text">
                {kelvin}&nbsp;K
              </span>
            </div>
            <input
              type="range"
              min={2200}
              max={6500}
              step={100}
              value={kelvin}
              onChange={(event) => handleKelvin(Number(event.target.value))}
              disabled={!known}
              aria-label={`Température de blanc de ${device.name}`}
              className="h-11 w-full cursor-pointer disabled:cursor-not-allowed"
              style={{
                accentColor: '#f5b453',
                background:
                  'linear-gradient(to right, #ff9d42, #ffe3b0 45%, #e6f1ff 72%, #cfe6ff)',
                borderRadius: 12,
                height: 8,
                marginTop: 18,
                marginBottom: 18,
              }}
            />
            <div className="flex justify-between text-[9px] text-muted-2">
              <span>2200&nbsp;K</span>
              <span>6500&nbsp;K</span>
            </div>
          </>
        )}
      </div>

      {showHueScenes && hueScenes.length > 0 && (
        <div className="mt-3 shrink-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted">Scènes Hue</p>
            <span className="text-[10px] tabular-nums text-muted-2">
              {hueScenes.length} scènes
            </span>
          </div>
          <div className="flex gap-2">
            <select
              value={sceneId}
              onChange={(event) => setSceneId(event.target.value)}
              aria-label="Choisir une scène Hue"
              className="min-h-11 min-w-0 flex-1 rounded-field border border-border bg-surface-2 px-2 text-[11px] text-text outline-none focus:border-accent-hover"
            >
              <option value="">Choisir une scène…</option>
              {sceneGroups.map(([group, list]) => (
                <optgroup key={group} label={group}>
                  {list.map((scene) => (
                    <option key={scene.id} value={scene.id}>
                      {scene.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              onClick={() => sceneId && applyHueScene(sceneId)}
              disabled={!sceneId}
              className="min-h-11 shrink-0 rounded-field border border-accent bg-accent px-3 text-[11px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              Appliquer
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => (known ? toggleDevice(device.id) : retrySync())}
        className={`mt-3 flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-field border text-[12px] font-semibold transition-colors ${
          !known
            ? 'border-[#f5b45366] bg-[#f5b45314] text-[#f5d19b] hover:bg-[#f5b45324]'
            : on
              ? 'border-border bg-surface-2 text-muted hover:text-text'
              : 'border-accent bg-accent text-white hover:bg-accent-hover'
        }`}
      >
        {!known ? (
          <RefreshCw size={15} aria-hidden="true" />
        ) : (
          <Power size={15} aria-hidden="true" />
        )}
        {!known
          ? device.pending
            ? 'Synchronisation…'
            : 'Lampe injoignable · Réessayer'
          : on
            ? 'Éteindre la lampe'
            : 'Allumer la lampe'}
      </button>
    </div>
  );
}
