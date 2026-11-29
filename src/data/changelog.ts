import type { ChangelogEntry } from '@/lib/whatsNew';

/**
 * Nouveautes montrees dans « Quoi de neuf » (voir `lib/whatsNew.ts`).
 *
 * Une entree par nouveaute VISIBLE, ecrite pour l'utilisateur : un titre
 * court, une ou deux phrases. Pas les retouches internes. Id :
 * `AAAA-MM-JJ-sujet` (date de sortie). La plus recente en haut ; le meme jour,
 * la plus importante en haut (seules les 3 premieres s'affichent d'office).
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2026-11-29-menu-seance',
    title: 'Les trois points d’une séance',
    body: 'À côté de « Lancer » : modifier, dupliquer, partager, changer de place ou supprimer une séance.',
  },
  {
    id: '2026-11-29-partage',
    title: 'Partage tes séances',
    body: 'Envoie tes séances à un ami dans un fichier, il les importe dans son StretchTrack. En bas de l’onglet Séances.',
  },
  {
    id: '2026-11-29-categories',
    title: 'Des catégories pour tout ranger',
    body: '19 catégories en 4 familles, dont Activation, Mobilité et Respiration pour ce qui n’est pas un muscle.',
  },
  {
    id: '2026-11-29-silencieux',
    title: 'Le son, même en mode silencieux',
    body: 'Sur iPhone, les sons passent même bouton silence enclenché. Ça se règle dans Réglages.',
  },
  {
    id: '2026-11-29-saisie',
    title: 'Durées au clavier',
    body: 'Touche le chiffre entre − et + pour taper la valeur directement. Et la corbeille d’un exercice demande un second appui.',
  },
  {
    id: '2026-11-29-fin-de-seance',
    title: 'Le temps s’arrête en fin de séance',
    body: 'Une fois le dernier exercice fait, le chrono de la séance ne tourne plus.',
  },
  {
    id: '2026-11-29-icone',
    title: 'Nouvelle icône',
    body: 'Pour la voir sur ton écran d’accueil, supprime l’app puis rajoute-la depuis Safari.',
  },
  {
    id: '2026-11-29-avis',
    title: 'Donne ton avis',
    body: 'Une idée, un bug ? « Donner mon avis » en bas des Réglages. Les nouveautés s’affichent ici, une seule fois.',
  },
];
