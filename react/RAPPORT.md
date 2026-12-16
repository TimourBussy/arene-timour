# RAPPORT — Revolutionary Snake Game

Auteur : Timour Jbanov--Emorine · Voie : A · Dépôt : https://github.com/TimourBussy/arene-timour · Application : <url https>

## 1. Ce que fait l'application

J'ai fait le choix de prolonger le jeu snake. Ce prolongement ajoute de nombreux modes de jeu, jouables en solo ou à plusieurs. Pour imaginer ces modes de jeu, j'ai plagié le snake de Google en réutilisant exactement les mêmes modes de jeu. On a aussi la possibilité de changer la couleur de la nourriture. Parmi ces modes de jeu :

- Bricks : une brique s'ajoute aléatoirement sur la map 1 fois sur 2 quand on mange une nourriture. On ferait mieux de ne pas rentrer dedans si on tient à la vie.
- Portals : 2 fois plus de nourriture. On a là des paires de nourriture. Chaque paire compte pour 1 (donc 2 fois plus de nourriture mais pas 2 fois plus de score). Quand on mange une nourriture, notre tête ressort par la paire correspondante (on se téléporte de manière similaire au fantastique jeu Portal).
- Dotted : le serpent est rempli 1 carré sur 2 (ce qui permet donc de se passer à travers, mais il faut bien viser)
- Scrolling : le serpent commence son voyage avec la tête au centre (contrairement aux autres modes où il apparaît en haut à gauche). Ici, le serpent reste au centre, c'est la map autour de lui qui bouge à l'infini. Grandissez suffisamment et vous pourrez vous voir plusieurs fois ! En multijoueur, c'est le player 1 qui est centré.
- Reverse : lorsque le serpent mange une nourriture, sa tête se téléporte à la place de sa queue et il repart dans le sens inverse.
- Moving : les nourritures bougent elles aussi, de manière aléatoire.
- Yinyang : le serpent apparaît 2 fois, lui et son reflet symétrique par rapport au centre de la map. Quand le serpent va vers la droite, son reflet va vers la gauche (et quand il monte, son reflet descend). Le reflet peut manger lui aussi, mais si l'un des deux rentre dans l'autre (ou dans un mur), c'est perdu.
- Keys : au lieu d'une nourriture, on a une clé (un cercle jaune) et un bloc verrouillé, qui compte comme un mur. Ramasser la clé supprime le bloc libérant une nourriture, qu'il faut ensuite aller manger.
- Blocks : plus de nourriture, mais un bloc et un trou. Il faut pousser le bloc jusqu'au trou : le bloc et le trou disparaissent, on marque 1 point et un nouveau bloc et un nouveau trou apparaissent.
- Poison : 2 nourritures à chaque fois, une de la couleur choisie et une en gris. La bonne rapporte 1 point. La grise ne rapporte rien et empoisonne le serpent pendant 1 seconde : il devient gris et se déplace tout seul, au hasard, en changeant de direction à chaque case. Si la direction tirée est dans un mur, il longe le mur.
- Ghost : 2 nourritures à la fois, la n (mangeable) et la n + 1 (en opacité réduite, pas encore mangeable). Manger la n rend la n + 1 mangeable et inverse chaque case du corps (hors tête) : les cases pleines deviennent fantômes (opacité réduite, traversables) et inversement. Chaque tick, une case fantôme redevient pleine, de la tête vers la queue.
- Flags : après chaque fruit avalé, un drapeau rouge apparaît, entouré d'un rayon de 3x3 en pointillés. Poser la tête sur le drapeau tue immédiatement. Entrer dans le rayon déclenche un compte à rebours de 4 ticks : si la tête y est encore au 4e tick, c'est perdu. Si on en sort avant, le drapeau disparaît.
- Statue : à chaque fruit mangé, la forme du corps (hors tête) se fige en statue, un obstacle solide. Le serpent peut en sortir, mais s'il la percute ensuite, c'est perdu. Elle casse après un nombre de fruits tiré au hasard (au moins 2), et se fissure quand il ne reste plus qu'un fruit avant la rupture.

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
- Lorsque j'ai ajouté le mode dotted, il y avait un problème : le serpent ne pouvait pas se rentrer dedans (ce qui divisait les chances de mourir par 2). C'était impossible de mourir car sur une grille, chaque pas fait passer d'une couleur de damier à l'autre. Une case du corps qui touche la tête est donc toujours à une position impaire en comptant depuis la tête. Avec « tête pleine, case suivante vide », ces positions impaires étaient justement les cases vides. La solution était donc d'avoir les cases IMPAIRES qui sont vides (sans compter la tête, donc 2 cases pleines au début, puis 1 sur 2).

## 5. Usage de l'IA générative

Claude Code a été utilisé, notamment pour la génération rapide de modes de jeux. J'ai bien sûr tenu par la suite à regarder minutieusement les diffs pour comprendre ces changements et surtout vérifier qu'il ne fait pas de bêtise. Il m'a donc aidé pour chaque mode de jeu, mais parfois il ne comprenait pas bien l'intention derrière mon prompt (qui n'était peut être pas assez clair). Pour le mode portals, je lui ai dit que chaque nourriture devait être en double (paire), et il a lui même décidé de connecter les paires avec des lignes droites. Je ne lui ai jamais demandé ça. Cependant, ça fonctionnait bien, il suffisait juste de retirer la partie des lignes droites.

## 6. Ce que vous feriez avec une semaine de plus

Redesigner le serpent pour que ça ne soit pas simplement des carrés, remplacer les ronds par de la vraie nourriture (avec possibilité de choisir la nourriture souhaitée dans les paramètres au lieu de la couleur).

## 7. Temps passé

| Étape               | Minutes |
| Settings modal      | 30      |
| Choix de la couleur | 15      |
| Mode bricks         | 15      |
| Mode portals        | 20      |
| Mode dotted         | 20      |
| Mode scrolling      | 15      |
| Mode reverse        | 15      |
| Mode moving         | 20      |
| Mode yinyang        | 15      |
| Mode keys           | 15      |
| Mode blocks         | 15      |
| Mode poison         | 15      |
| Mode ghost          | 15      |
| Mode flags          | 20      |
