import { useEffect, useState } from 'react';
import useRefonteStore from './useRefonteStore';

/** Soir de 19 h à 7 h, comme le reste d'Orion. */
const momentDe = (date) => (date.getHours() >= 19 || date.getHours() < 7 ? 'soir' : 'jour');

/**
 * Moment affiché : celui de l'heure, ou celui choisi à la main jusqu'au
 * prochain passage du jour au soir.
 * @returns {{moment: 'jour'|'soir', basculer: Function}}
 */
export default function useMoment() {
  const choisi = useRefonteStore((s) => s.moment);
  const setMoment = useRefonteStore((s) => s.setMoment);
  const [auto, setAuto] = useState(() => momentDe(new Date()));

  useEffect(() => {
    const id = setInterval(() => {
      const suivant = momentDe(new Date());
      if (suivant === auto) return;
      setAuto(suivant);
      setMoment(null);
    }, 30_000);
    return () => clearInterval(id);
  }, [auto, setMoment]);

  const moment = choisi ?? auto;
  const basculer = () => {
    const suivant = moment === 'jour' ? 'soir' : 'jour';
    setMoment(suivant === auto ? null : suivant);
  };
  return { moment, basculer };
}
