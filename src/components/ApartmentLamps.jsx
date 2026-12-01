import { useEffect, useMemo } from 'react';
import useOrionStore from '../store/useOrionStore';
import { LAMP_MESHES } from '../data/lampMeshes';
import { kelvinToHex } from '../utils/hueColor';

/** Émissivité max : au-delà de ~1 le bloom prend le relais. */
const MAX_EMISSIVE = 2.6;
const DEFAULT_COLOR = '#ffd9a0';

/**
 * Applique l'état réel des lampes (on / brightness / color) sur les matériaux
 * émissifs des meshes du modèle 3D. Ne rend aucun objet : agit en impératif
 * sur les matériaux déjà clonés par `prepareApartment`.
 */
export default function ApartmentLamps({ root }) {
  const devices = useOrionStore((s) => s.devices);

  const targets = useMemo(() => {
    if (!root) return [];
    const found = [];
    root.traverse((child) => {
      if (!child.isMesh) return;
      const entry = LAMP_MESHES[child.name];
      if (!entry) return;
      const mats = (Array.isArray(child.material) ? child.material : [child.material]).filter(
        (mat) => mat?.emissive
      );
      if (mats.length) found.push({ entry, mats });
    });
    return found;
  }, [root]);

  useEffect(() => {
    targets.forEach(({ entry, mats }) => {
      const device = devices[entry.deviceId];
      if (!device) return;
      const on = Boolean(device.on);
      const level = (device.brightness ?? 60) / 100;
      const hex = device.color ?? kelvinToHex(device.kelvin) ?? DEFAULT_COLOR;
      const intensity = on ? MAX_EMISSIVE * entry.gain * (0.25 + level * 0.75) : 0;

      mats.forEach((mat) => {
        mat.emissive.set(on ? hex : '#000000');
        mat.emissiveIntensity = intensity;
      });
    });
  }, [targets, devices]);

  return null;
}
