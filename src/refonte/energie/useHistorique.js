import { useMemo, useState } from 'react';
import usePolling from '../../hooks/usePolling';
import { fetchKasaTotalHistory } from '../../services/kasaApi';
import { cleJour } from '../format';
import { PRISES, ranger } from './calculs';

const RELECTURE_MS = 10 * 60_000;
const FRAICHEUR_MS = 5 * 60_000;

/** Réponses déjà lues, partagées entre Confort et Énergie. */
const cache = new Map();

/** Compteurs d'un mois et du précédent. Un mois terminé ne change plus. */
function lire(mois, ceMois) {
  const connu = cache.get(mois);
  if (connu && (mois < ceMois || Date.now() - connu.a < FRAICHEUR_MS)) return connu.promesse;
  const promesse = fetchKasaTotalHistory({
    year: Number(mois.slice(0, 4)),
    month: Number(mois.slice(5)),
  });
  cache.set(mois, { a: Date.now(), promesse });
  promesse.catch(() => cache.delete(mois));
  return promesse;
}

/** Oublie les compteurs lus (tests). */
export const oublierHistorique = () => cache.clear();

/**
 * Historique des prises, par jour et par mois, relu toutes les 10 minutes.
 * @param {string} [moisVu] Mois à charger en plus du mois en cours : '2026-11'.
 * @returns {ReturnType<typeof ranger> & {statut: 'attente'|'pret'|'panne'}}
 */
export default function useHistorique(moisVu) {
  const ceMois = cleJour(new Date()).slice(0, 7);
  const vu = moisVu ?? ceMois;
  const [reponses, setReponses] = useState({});
  const [statut, setStatut] = useState('attente');

  const charger = async (liste) => {
    const lus = await Promise.allSettled(liste.map((m) => lire(m, ceMois)));
    const bons = liste
      .map((m, i) => [m, lus[i].value])
      .filter(([, reponse]) => reponse);
    if (bons.length) setReponses((avant) => ({ ...avant, ...Object.fromEntries(bons) }));
    setStatut((avant) => (bons.length ? 'pret' : avant === 'pret' ? avant : 'panne'));
  };

  // Le mois où une prise a changé d'usage se recompte jour par jour.
  const bascules = PRISES.map((s) => s.depuis?.slice(0, 7)).filter((m) => m && m < ceMois);
  usePolling(() => charger([ceMois, ...bascules]), RELECTURE_MS);
  usePolling(() => charger([vu]), RELECTURE_MS, { enabled: vu !== ceMois });

  // Le mois en cours en dernier : ses valeurs, plus fraîches, l'emportent.
  const rangees = useMemo(
    () => ranger(Object.keys(reponses).sort().map((m) => reponses[m])),
    [reponses]
  );
  return { ...rangees, statut, charge: vu in reponses || moisSuivantCharge(vu, reponses) };
}

/** Une réponse contient aussi le mois précédent. */
function moisSuivantCharge(mois, reponses) {
  return Object.keys(reponses).some((m) => {
    const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 2, 1);
    return cleJour(d).slice(0, 7) === mois;
  });
}
