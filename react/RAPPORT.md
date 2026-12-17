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
- Darkness : la map est plongée dans le noir. Le serpent a une lumière autour de sa tête. Chaque nourriture a sa propre lumière, plus petite, qui rétrécit jusqu'à disparaître. Manger agrandit la lumière du serpent d'une case de chaque côté, qui rétrécit ensuite jusqu'à sa taille initiale.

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

### Liste des prompts

#### Prompt 1

Pourquoi le choix de la couleur de la food dans la settingsmodal ne fonctionne pas ?

#### Prompt 2

Rajoute un nouveau mode de jeu à la suite du carousel de la settings modal : dans ce mode le serpent n'est rempli qu'un carré sur 2 (le long du serpent : un carré rempli, un carré vide où il peut passer, il peut donc passer à travers lui dans un carré sur 2). La tête doit être remplie, donc c'est le carré juste après qui est vide

#### Prompt 3

j'ai l'impression que c'est impossible de mourir dans ce mode de jeu. J'essaye déséspéremment de me rentrer dedans mais soit à chaque fois je passe dans un trou, soit le serpent ne peut juste plus se rentrer dedans

#### Prompt 4

Je veux maintenant faire un nouveau mode de jeu particulier. Dans ce mode de jeu, la position de départ du serpent est différente : sa tête est centrée ( et le reste du corps est donc à gauche). Elle reste centrée tout le long, car la map défile avec le personnage avec sa tête qui reste donc centrée, c'est la map autour qui bouge (la map boucle, donc quand on grandit suffisamment, on peut se voir plusieurs fois sur la map). Les bordures de la map ne sont donc plus mortelles puisque plus atteignables (il ne doit pas y avoir de murs sur les bords dans ce mode)

#### Prompt 5

Je veux ajouter un nouveau mode de jeu à ma settingsmodal : quand le serpent mange une nourriture, sa tête et sa queue changent de position (tête = queue et queue = tête) et il repart dans la direction opposée, après un mini temps d'attente.

#### Prompt 6

Ajoute un mode au SettingsModal où les nourritures bougent également, de manière aléatoire, à 2/3 de la vitesse du serpent

#### Prompt 7

J'aimerais ajouter un mode yingyang : le serpent apparaît 2 fois, une fois dans le bon sens, et une fois en symétrie (donc au début quand le serpent va vers la droite, sa symétrie part de la droite et va vers la gauche. Si les serpents se rentrent dedans, c'est perdu)

#### Prompt 8

Prochain mode de jeu : key. A chaque fois, au lieu d'avoir une food, on a une clé (qui peut être matérialisée par un cercle jaune avec seulement la bordure, pas rempli) et un carré de la même couleur que les murs avec un cercle pas rempli à l'intérieur (de la même couleur que les murs mais plus foncé). Ce carré compte comme un mur donc il ne faut pas rentrer dedans. Quand on récupère la clé, ça remplace le carré par une nourriture

#### Prompt 9

je veux ajouter le mode blocks : plus de nourriture, cette fois ci on a un bloc (carré de la couleur sélectionnée pour la nourriture) et un trou (carré de la couleur du sol mais en un peu plus clair, avec à l'intérieur un carré pas rempli, avec juste les bords, on peut passer par dessus le trou sans problème). Le but est de pousser le bloc jusqu'au trou. Une fois que le bloc est poussé jusqu'au trou, le bloc et le trou disparaissent et ça rajoute 1 au score (et un autre bloc et un autre trou apparaissent). Si le bloc ne peut plus être poussé (s'il arrive contre un mur mais que le serpent continue à essayer de le pousser), le serpent meurt

#### Prompt 10

prochain mode de jeu : poison. De nourritures à chaque fois, une de la couleur définie et une en niveaux de gris. Si on mange la nourriture de la couleur définie, on rajoute 1 au score, l'autre nourriture disparait et 2 nouvelles apparaissent. Si on mange la nourriture grise, on rajoute rien au score, et pendant 1 seconde, le serpent devient de la même couleur que ce gris et se déplace aléatoirement (on peut pas le déplacer à ce moment là) selon les règles suivante :
- à chaque déplacement il doit se déplacer dans une direction différente de la précédente
- si la direction de déplacement définie est dans un mur, il longe le mur à la place pour arriver sur une case disponible (il peut longer le mur plusieurs fois dans la même direction)

#### Prompt 11

prochain mode de jeu : ghost :
- il y a 2 nourritures à la fois : la nourriture n et la nourriture n + 1
- la nourriture n est la seule qu'on peut récupérer pour le moment. La nourriture n + 1 est en opacité réduite et se mettra en opacité totale (et prête à être mangée) lorsque la nourriture n sera mangée
- quand on récupère la nourriture n, seule la tête du serpent reste en opacité maximale, et le reste du serpent se met dans la même opacité réduite que la nourriture n+1 (maintenant en opacité totale). La partie du serpent en opacité réduite peut être traversée
- chaque tick, un carré du serpent se remet en opacité maximale, de la tête à la queue dans l'ordre
- et au final la logique à avoir ce n'est pas de tout passer en opacité réduite quand on mange une nourriture. Il faut inverser chaque carré du corps hormis la tête (si opacité totale => opacité réduite, et inversement). Ainsi, si on récupère plusieurs nourritures alors qu'on a pas récupéré toute l'opacité totale, le corps aura des parties en opacité totale et des parties en opacité réduite en alternance

#### Prompt 12

Nouveau mode, flags : 
- après chaque fruit avalé, un nouveau drapeau apparaît (en dehors de la zone d'apparition habituelle) avec un rayon marqué autour de lui. La zone est en 3x3, délimitée par des pointillés rouges. Au centre de la zone, un drapeau (icone flag de react icons) de la même couleur rouge.
• Case centrale mortelle : poser la tête du serpent directement sur la case du drapeau entraîne une mort immédiate.
• Compte à rebours de 4 ticks : si le serpent (ou un fruit ailé) entre dans le rayon du drapeau, un minuteur de 4 ticks se déclenche ; s'il est encore dedans au 4ᵉ tick, la partie est perdue.
• Désactivation / retrait : vous pouvez déclencher un drapeau en entrant dans son rayon puis en sortir avant la fin du compte à rebours pour le faire disparaître.

#### Prompt 13

Prochain mode : statue
• Création de statues : lorsque vous mangez un fruit, la forme de votre corps actuel (hors tête) se fige en obstacle solide.
• Sortie et collision : votre serpent peut quitter l'emplacement de la statue, mais s'il la percute ensuite, la partie s'arrête comme contre un mur.
• États des blocs / murs : les zones créées passent par plusieurs états (bloc « rempli » tant que le corps s'y trouve, mur standard une fois dégagé avec un seuil aléatoire d'au moins 2 fruits pour casser, puis état fissuré visible à 1 fruit de la rupture).

Règles d'apparition des fruits :

• Accès et couloirs : le jeu applique des contraintes de placement (évitement des impasses d'une case de large et priorité aux zones suffisamment ouvertes), ce qui peut déclencher l'apparition de tous les fruits lorsque ces conditions se combinent.

#### Prompt 14

nouveau mode : darkness.
- La map est plongée dans le noir (sol et murs plus foncés)
- Le serpent a une lumière autour de lui de 3x3 où les bords du cercle touchent les angles du carré de 3x3 (hors de cette lumière, le serpent ne voit pas le reste de son corps). Au début, la nourriture a un lumière autour d'elle de 3x3 ou le cercle touche les bords des carrés au centre de chaque bord du carré de 3x3 (donc ce cercle est plus petit que celui du serpent)
- dès le début de la partie, la lumière autour de la nourriture rétrécit progressivement jusqu'à disparaitre (le fruit n'est visible que dans la lumière)
- quand on récupère une nourriture, une nouvelle nourriture apparaît avec un nouveau cercle qui rétrécit
- quand on récupère une nourriture, le cercle autour du serpent augmente d'un bloc de chaque côté, et il rétrécit progressivement jusqu'à retrouver sa taille initiale
- si on récupère plusieurs fruits à la suite rapidement, le cercle du serpent pourra donc continuer de grossir, d'un bloc à chaque fois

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
