# RAPPORT — Revolutionary Snake Game

Auteur : Timour Jbanov--Emorine · Voie : A · Dépôt : https://github.com/TimourBussy/arene-timour · Application : <url https>

## 1. Ce que fait l'application

J'ai fait le choix de prolonger le jeu snake. Ce prolongement ajoute de nombreux modes de jeu, jouables en solo ou à plusieurs. Pour imaginer ces modes de jeu, j'ai plagié le snake de Google en réutilisant exactement les mêmes modes de jeu. On a aussi la possibilité de changer la couleur de la nourriture. Parmi ces modes de jeu :

- Bricks : une brique s'ajoute aléatoirement sur la map à chaque fois qu'on mange une nourriture. On ferait mieux de ne pas rentrer dedans si on tient à la vie.
- Portals : 2 fois plus de nourriture. On a là des paires de nourriture. Chaque paire compte pour 1 (donc 2 fois plus de nourriture mais pas 2 fois plus de score). Quand on mange une nourriture, notre tête ressort par la paire correspondante (on se téléporte de manière similaire au fantastique jeu Portal).

## 2. Architecture

- components/SettingsModal.tsx : la modal permettant de choisir la couleur et le mode de jeu, avec un dictionnaire modeCarouselItems répertoriant les paires icône/mode (les icônes viennent de la librairie react-icons)

## 3. Les quatre contraintes, où les trouver

| Contrainte                   | Fichier(s)                   | Une phrase                                    |
| ---------------------------- | ---------------------------- | --------------------------------------------- |
| Composants React + TS        | components/SettingsModal.tsx | La modal de choix des paramètres de la partie |
| Web Component natif          |                              |                                               |
| WebSocket et serveur déployé |                              |                                               |
| API de haut niveau           |                              |                                               |

## 4. Points de blocage et solutions (3 à 5)

- La dernière fois, le choix de la couleur de la nourriture fonctionnait très bien. Aujourd'hui, elle ne fonctionne plus (on change la couleur mais rien ne change). Ne comprenant pas ce problème qui n'était pas là avant, j'ai demandé à Claude avec l'intention bien sûr de comprendre d'où vient ce bloquage et j'ai compris : Dans la modale, `onFoodColorChange={setDraftFoodColor}` ne modifie que draftFoodColor, une valeur en attente. Le renderer ne lit pas cette valeur. Il lit foodColorRef.current. foodColorRef.current ne prend la nouvelle couleur que dans startNewGame, c'est-à-dire au clic sur Jouer, qui relance aussi la partie. Si on ferme avec la flèche Retour, resumeFromSettings relance la partie sans appliquer la couleur. À la prochaine ouverture, openSettings remet la valeur en attente sur l'ancienne couleur, donc le choix est perdu. La solution était donc d'appliquer la couleur dès qu'elle change, sans attendre le clic sur le bouton Jouer.

## 5. Usage de l'IA générative

Claude Code a été utilisé, notamment pour la génération rapide de modes de jeux. J'ai bien sûr tenu par la suite à regarder minutieusement les diffs pour comprendre ces changements et surtout vérifier qu'il ne fait pas de bêtise. Il m'a donc aidé pour chaque mode de jeu, mais parfois il ne comprenait pas bien l'intention derrière mon prompt (qui n'était peut être pas assez clair). Pour le mode portals, je lui ai dit que chaque nourriture devait être en double (paire), et il a lui même décidé de connecter les paires avec des lignes droites. Je ne lui ai jamais demandé ça. Cependant, ça fonctionnait bien, il suffisait juste de retirer la partie des lignes droites.

## 6. Ce que vous feriez avec une semaine de plus

Redesigner le serpent pour que ça ne soit pas simplement des carrés, remplacer les ronds par de la vraie nourriture (avec possibilité de choisir la nourriture souhaitée dans les paramètres au lieu de la couleur).

## 7. Temps passé

| Étape | Minutes |
| Settings modal | 15 |
| Choix de la couleur | 10 |
| Mode bricks | 10 |
| Mode portals | 20 |
