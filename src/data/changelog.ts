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
    id: '2026-12-08-theme-sombre',
    title: 'Thème sombre',
    body: 'StretchTrack suit maintenant le mode sombre de ton téléphone. Pour forcer le clair ou le sombre : Réglages › Apparence.',
  },
  {
    id: '2026-12-05-supprimer-seance-faite',
    title: 'Retirer une séance du calendrier',
    body: 'Séance lancée par erreur ? Dans Suivi, touche le jour, puis la corbeille à côté de la séance, deux fois pour confirmer.',
  },
  {
    id: '2026-12-05-barre-seance',
    title: 'Lancer le chrono depuis la barre',
    body: 'Hors de l’écran de séance, le bouton rond de la barre bleue lance ou met en pause le chrono. « Ouvrir » rouvre la séance.',
  },
  {
    id: '2026-12-05-mise-en-place-debut',
    title: 'Mise en place : au début ou à chaque exercice',
    body: 'Par défaut, la mise en place n’a lieu qu’au lancement : ensuite, tu te replaces pendant la pause entre deux exercices. Au choix dans Réglages › Chrono.',
  },
  {
    id: '2026-12-05-chrono',
    title: 'Chrono plus net au démarrage',
    body: 'Au lancement, le chrono n’affiche plus une seconde de trop pendant un instant.',
  },
  {
    id: '2026-12-05-sauvegarde',
    title: 'Sauvegarde tes données',
    body: 'Réglages › Mes données : un fichier avec tes séances, exercices, réglages et ton calendrier. Pour tout retrouver sur un nouveau téléphone.',
  },
  {
    id: '2026-12-05-mise-en-place',
    title: 'Le temps de te mettre en place',
    body: 'Start lance d’abord 10 s de mise en place, puis le maintien. Réglable dans Réglages › Chrono, et « Je suis prêt » pour commencer plus tôt.',
  },
  {
    id: '2026-12-05-suivi',
    title: 'Calendrier et flamme',
    body: 'Nouvel onglet Suivi : chaque jour où tu t’étires se coche, et la flamme compte les jours d’affilée. Tu fais plusieurs séances par jour ? Monte l’objectif du jour.',
  },
  {
    id: '2026-12-05-fin',
    title: 'Une vraie fin de séance',
    body: 'Une fanfare qu’on n’entend qu’à la fin, et des confettis pour fêter ça.',
  },
  {
    id: '2026-12-05-deplacer',
    title: 'Déplacer au doigt',
    body: '« Déplacer » fait frémir les cartes : maintiens une séance ou un exercice, puis fais-le glisser à sa place.',
  },
  {
    id: '2026-12-05-son',
    title: 'Bips plus forts, et un bouton Tester',
    body: 'Les bips de décompte sont plus forts. Pendant la séance, « Tester » vérifie que tu entends bien le son.',
  },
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
