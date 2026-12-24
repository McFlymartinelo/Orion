import { useEffect, useState } from 'react';
import { deviceProfile } from '../../data/deviceProfiles';
import { fetchVinoraSummary } from '../../services/vinoraApi';
import { vinoraErrorLabel } from '../../utils/vinoraError';
import { euros, kwhTexte, nombre, watts } from '../format';

const RELECTURE_MS = 60_000;

/** Bouteilles comptées par Vinora, relues chaque minute tant que la fiche est ouverte. */
function useVinora() {
  const [etat, setEtat] = useState({ vinora: null, erreur: null });
  useEffect(() => {
    let parti = false;
    const lire = () =>
      fetchVinoraSummary()
        .then((vinora) => !parti && setEtat({ vinora, erreur: null }))
        .catch(
          (err) => !parti && setEtat((e) => ({ ...e, erreur: vinoraErrorLabel(err.message) }))
        );
    lire();
    const minuteur = setInterval(lire, RELECTURE_MS);
    return () => {
      parti = true;
      clearInterval(minuteur);
    };
  }, []);
  return etat;
}

function Info({ nom, children }) {
  return (
    <li>
      <strong>{nom}</strong>
      <span>{children}</span>
    </li>
  );
}

/** Bouteilles et consommation de la cave. @param {{cave: Object}} props */
export default function InfosCave({ cave }) {
  const { fixedKwhPerDay } = deviceProfile(cave);
  const { vinora, erreur } = useVinora();
  const ancienne = vinora && (vinora.stale || erreur);
  return (
    <ul className="r-liste r-infos">
      <Info nom="Bouteilles">
        {vinora
          ? `${nombre(vinora.bottlesCount)}${ancienne ? ', dernière valeur connue' : ''}`
          : (erreur ?? 'Lecture…')}
      </Info>
      {vinora?.referenceCount != null && (
        <Info nom="Vins différents">{nombre(vinora.referenceCount)}</Info>
      )}
      <Info nom="Consommation">≈ {watts(cave.watts)} en continu</Info>
      <Info nom="Par jour">≈ {kwhTexte(fixedKwhPerDay)}</Info>
      <Info nom="Par an">≈ {euros(fixedKwhPerDay * 365)}</Info>
    </ul>
  );
}
