import { t } from './langue.js';
import { estIphone } from './liens.js';

/* Une phrase claire quand la position manque */
export function expliquerPosition(e) {
  if (e?.code === 'refus') {
    return estIphone()
      ? t('La position est bloquée. Ouvrez Réglages, Confidentialité, Service de localisation, puis Safari : choisissez « Lorsque l’app est active » et « Position exacte ».')
      : t('La position est bloquée pour ce site. Autorisez-la dans les réglages du navigateur, à côté de l’adresse.');
  }
  if (e?.code === 'indisponible') return t('Pas de position disponible. Activez la localisation du téléphone, ou utilisez un autre moyen.');
  return t('Le GPS met trop de temps. Mettez-vous à découvert et recommencez.');
}
