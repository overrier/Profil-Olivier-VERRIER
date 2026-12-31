# Pendule d’échecs

Pendule pour deux joueurs, en français, installable sur téléphone et ordinateur (PWA) et utilisable hors connexion.

- Cadences prêtes (1+0 à 90+30) ou réglage libre, temps différent possible pour chaque joueur
- Bonus Fischer, délai simple ou Bronstein
- Pause, annulation du dernier appui, correction des temps, compteur de coups
- Son, vibration, écran maintenu allumé, partie retrouvée en pause après fermeture
- Clavier : `Espace` passe le trait, `P` met en pause

## Lancer en local

```sh
npx serve pendule-echecs        # depuis la racine du dépôt
node --test pendule-echecs/tests/clock.test.js
```

## Installer sur un téléphone

L’application doit être servie en HTTPS, par exemple avec GitHub Pages
(Settings → Pages → Deploy from a branch → branche et dossier `/ (root)`), à l’adresse
`https://overrier.github.io/Profil-Olivier-VERRIER/pendule-echecs/`.

- Android : ouvrir la page dans Chrome, puis Réglages → Installer l’application
- iPhone : ouvrir la page dans Safari, puis Partager → Sur l’écran d’accueil

Police Barlow, licence SIL OFL (`fonts/LICENSE-Barlow.txt`).
