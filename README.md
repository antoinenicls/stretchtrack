# StretchTrack

Tes séances d'étirement, chronométrées. Même univers que MacroTrack et GymTrack.

Version en ligne : **[stretchtrack.antwnlifts.fr](https://stretchtrack.antwnlifts.fr)**

- Séances : plusieurs modèles, exercices réglables (durée, répétitions, note).
- Bibliothèque d'étirements en 19 catégories (haut du corps, tronc, bas du corps,
  et « tout le corps » : activation, mobilité, respiration), avec « chaque côté » et notes.
- Chrono par exercice : Start / Pause, pause entre répétitions et côtés,
  son (4 sonneries + bips de décompte, même en mode silencieux sur iPhone),
  vibration (Android), écran gardé allumé.
- Liste à cocher, à la main ou automatiquement en fin de chrono.

PWA hors ligne, données dans le navigateur (localStorage), aucun serveur.

```sh
npm install
npm run dev     # http://localhost:5178
npm test
npm run build
```

Licence AGPL-3.0.
