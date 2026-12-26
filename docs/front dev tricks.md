# Front dev tricks

## 1. Empêcher Safari de restaurer le défilement au rechargement sur iPhone

Sur iPhone, Safari retrouvait la position précédente au rechargement de la page Explore, même avec `scrollPositionRestoration: 'top'` dans Angular.

Dans [src/index.html](../src/index.html), placer ce script juste après la déclaration du jeu de caractères, avant tout autre script.

```html
<script>history.scrollRestoration = 'manual'</script>
```

Le navigateur laisse alors l’application gérer le défilement dès le chargement du document. Ce réglage ne fait pas défiler la page lui-même et reste compatible avec les appels programmatiques à `scrollTo`.

### 1.1 Conserver la position lors des retours et avances

- Dans [app.config.ts](../src/app/app.config.ts), `'top'` demande à Angular de revenir en haut à chaque navigation. Utiliser `'enabled'` pour restaurer la position lors des retours et avances et repartir en haut sur une nouvelle route.
- Quand Lenis est actif, [ScrollRestorationService](../src/app/services/scroll-restoration-service.ts) mémorise les positions en mémoire et ajuste le défilement après le recalcul des éléments épinglés par GSAP. Un rechargement efface cette mémoire.
- Sur iPhone, [SmoothScrollService](../src/app/services/smooth-scroll-service.ts) ignore Lenis lorsque `ScrollTrigger.isTouch === 1`. Angular peut donc gérer seul les retours et avances avec `'enabled'`.

### 1.2 Vérifier sur iPhone

1. Recharger Explore une première fois pour charger le script.
2. Descendre dans la liste et actualiser la page. Elle doit repartir en haut.
3. Pour tester séparément le mode `'enabled'`, descendre dans Explore, ouvrir l’accueil puis revenir avec le bouton Précédent de Safari. La liste doit retrouver sa position.

## 2. Éviter le zoom automatique des champs sur Safari iPhone

À l’échelle par défaut, Safari sur iPhone peut zoomer sur un champ lorsqu’il reçoit le focus si sa taille de police calculée est inférieure à **16 px**. Pour éviter ce zoom, appliquer une taille minimale de 16 px directement aux champs.

```css
input,
textarea,
select {
  font-size: max(1rem, 16px);
}
```

Cette règle conserve les tailles supérieures à 16 px si la police racine est plus grande. Laisser le zoom manuel disponible pour les personnes qui en ont besoin.

Voir [le cas du zoom sur les champs dans Safari iOS](https://defensivecss.dev/tip/input-zoom-safari/).

## 3. Donner le focus à un champ sans faire défiler la page

Par défaut, le navigateur peut faire défiler la page ou un conteneur pour rendre le champ visible. Ce déplacement peut se produire même avec une police de 16 px.

Quand le code donne le focus à un champ déjà visible, passer `preventScroll` à [la méthode focus()](https://developer.mozilla.org/fr/docs/Web/API/HTMLElement/focus).

```ts
input.focus({ preventScroll: true });
```

**Sur iPhone**, cette option s’applique uniquement à cet appel. Elle ne désactive pas le défilement lors d’un appui direct sur le champ. Safari peut aussi déplacer la zone visible à l’ouverture du clavier virtuel. Vérifier sur l’appareil que le champ et le curseur restent visibles une fois le clavier ouvert.

## 4. Garder le fond du popover stable pendant un changement de thème sur Safari

Sur Safari, quand on changeait de thème depuis le menu des raccourcis, la page derrière le popover s’éclaircissait ou s’assombrissait par à-coups. **Le filtre doit rester constant pendant que la page change de thème.** On anime son intensité uniquement à l’ouverture et à la fermeture du menu.

### 4.1 Comment fonctionne une View Transition

Dans [ThemeService](../src/app/services/theme-service.ts), le changement de thème tient dans cet appel.

```ts
this.document.startViewTransition(() => this.switchTheme());
```

1. Le navigateur capture l’état visible de la page avant le changement.
2. Il exécute la fonction passée à `startViewTransition`. Ici, `switchTheme()` met à jour le thème et l’attribut `data-theme` de la racine du document.
3. Le navigateur crée une couche temporaire au-dessus de la page. Par défaut, il réalise un fondu entre l’image figée de l’ancien état et la vue en direct du nouvel état.
4. À la fin de l’animation, il retire cette couche. La page affiche déjà le nouveau thème.

Si l’API est indisponible ou si l’utilisateur préfère réduire les animations, le service appelle directement `switchTheme()`.

Par défaut, la page forme un groupe nommé `root`. Donner un `view-transition-name` à un élément permet au navigateur de le traiter séparément. Chaque nom doit être unique parmi les éléments visibles au moment de chaque capture. Voici les pseudo-éléments créés pour le voile qui assombrit la page.

```text
::view-transition
└── ::view-transition-group(popover-backdrop)
    └── ::view-transition-image-pair(popover-backdrop)
        ├── ::view-transition-old(popover-backdrop)
        └── ::view-transition-new(popover-backdrop)
```

Le groupe contrôle la position et les dimensions de l’élément. La paire contient les deux vues qui participent au fondu. Cette distinction permet de garder le groupe visible tout en masquant ses deux vues. Voir [le guide MDN sur les View Transitions](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API/Using).

### 4.2 Appliquer le filtre une seule fois

Dans [app.css](../src/app/app.css), le voile possède son propre nom et utilise un filtre partagé.

```css
.popover-backdrop {
  view-transition-name: popover-backdrop;
  backdrop-filter: var(--popover-backdrop-filter);
}
```

Le nom seul laissait encore un à-coup sur Safari. Le filtre dépend des pixels visibles derrière le voile, qui changent déjà pendant le fondu de la page. Dans [styles.css](../src/styles.css), on applique donc le filtre directement au groupe pendant toute la transition.

```css
:root {
  --popover-backdrop-filter: brightness(40%) saturate(50%) grayscale(70%);
}

::view-transition-group(popover-backdrop) {
  animation: none;
  backdrop-filter: var(--popover-backdrop-filter);
  pointer-events: none;
}

::view-transition-image-pair(popover-backdrop) {
  display: none;
}
```

- `animation: none` maintient le groupe en place. Les vues de la page continuent leur fondu de 150 ms.
- `display: none` masque uniquement la paire. Masquer le groupe supprimerait aussi le filtre qu’il porte.
- La variable partagée garantit le même rendu quand le groupe temporaire prend le relais du voile, puis disparaît. Pour ajuster l’effet, modifier cette variable dans `:root`.

La [barre de navigation](../src/app/shared/components/nav-bar/nav-bar.css) et le popover ont aussi leurs propres groupes (`open-nav` ou `glass-nav` pour la barre, `nav-popover` pour le menu). Ils restent ainsi au-dessus du voile pendant le changement de thème.

### 4.3 Vérifier sur Safari

1. Sur Explore, ouvrir le menu des raccourcis au-dessus d’une photo colorée.
2. Alterner entre les thèmes clair et sombre en gardant le menu ouvert. Observer la photo pendant le fondu et juste après. Elle doit rester assombrie et désaturée, sans flash. Le flou du menu doit rester visible.
3. Répéter avec la barre minimale sur l’accueil. Fermer le menu et vérifier que la photo retrouve progressivement ses couleurs et sa luminosité.

## 5. Charger Noto Sans Lisu et EB Garamond avec Google Fonts

Dans [styles.css](../src/styles.css), placer l’import Google Fonts avant Tailwind et Lenis. Les règles `@import` doivent précéder les règles de style que ces feuilles peuvent produire.

```css
@import url('https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400..800&family=Noto+Sans+Lisu:wght@400..700&display=swap');
@import 'tailwindcss';
@import 'lenis/dist/lenis.css';
```

Dans le bloc `@theme` existant, reprendre les noms de famille déclarés par Google Fonts, sans le suffixe `Variable`.

```css
--font-sans: 'Noto Sans Lisu', sans-serif;
--font-eb-garamond: 'EB Garamond', serif;
```

### 5.1 Pourquoi le rendu a changé

Auparavant, [index.html](../src/index.html) préchargeait deux fichiers WOFF2 et chargeait séparément `public/fonts/fonts.css`. Le préchargement lance le téléchargement. Seules les règles `@font-face` de la feuille séparée associaient ces fichiers aux noms utilisés par Tailwind. Même si les deux téléchargements réussissaient, une feuille CSS indisponible ou un caractère absent du fichier local pouvait donc entraîner l’utilisation d’une police de secours.

Avec cet import, Angular récupère la feuille Google Fonts pendant la compilation de production et intègre ses règles `@font-face` au CSS global. Pour chaque famille, ces règles indiquent les graisses disponibles et les plages de caractères (`unicode-range`). Le navigateur télécharge depuis `fonts.gstatic.com` les fichiers nécessaires au texte affiché. La compilation doit donc pouvoir joindre `fonts.googleapis.com`.

Le changement a corrigé le rendu observé. La cause exacte de l’ancien problème reste à confirmer. Les noms avec le suffixe `Variable` correspondaient bien aux anciennes déclarations locales et celles-ci utilisaient déjà `font-display: swap`. Cette option permet d’afficher une police de secours pendant le chargement, puis de la remplacer dès que la police demandée est disponible.

### 5.2 Éviter le changement de police au premier affichage dans Safari

Dans Safari, le texte changeait brièvement de police sur Vercel. Le problème se reproduisait aussi en local avec la compilation de production, mais pas avec `ng serve`.

Avec `inlineCritical` activé, le HTML prérendu de l’accueil et d’Explore contenait les noms des polices. Les dix règles `@font-face` restaient dans la feuille globale, chargée en différé avec `media="print"` puis appliquée à l’écran. Safari pouvait donc afficher le texte avec une police de secours avant même de découvrir les fichiers WOFF2.

Dans [angular.json](../angular.json), la configuration de production fixe `optimization.styles.inlineCritical` à `false`. Le navigateur attend désormais la feuille globale avant le premier rendu. Le changement de police a disparu lors du test dans Safari. La minification du CSS et les optimisations des scripts et des polices restent actives.

En contrepartie, le téléchargement du CSS peut retarder le premier affichage. Les fichiers WOFF2 se chargent toujours séparément et `font-display: swap` autorise encore un changement de police si leur téléchargement est lent.

### 5.3 Vérifier le rendu en production

Pour reproduire en local la compilation utilisée sur Vercel, lancer les commandes suivantes à la racine du projet.

```bash
npm run build -- --output-mode=static
npx serve dist/fotomate/browser
```

Dans `dist/fotomate/browser/index.html` et `dist/fotomate/browser/explore/index.html`, vérifier que le lien vers `styles-….css` utilise `rel="stylesheet"` sans `media="print"`.

1. Ouvrir l’adresse indiquée par `serve` dans Safari et désactiver le cache dans l’inspecteur web. Recharger directement `/` puis `/explore` et vérifier que le texte garde la même police dès le premier affichage.
2. Dans l’onglet Réseau, filtrer sur les polices et vérifier que les fichiers demandés sur `fonts.gstatic.com` se chargent correctement.
3. Inspecter un texte de chaque famille et vérifier la police réellement utilisée dans le panneau des polices rendues. Inclure des caractères accentués dans le test. La valeur CSS de `font-family` indique seulement les familles demandées.

## 6. Afficher un avatar rond sans avertissement NG02952

Sur [Explore](../src/app/pages/explore/explore.ts), les deux avatars existent dans le DOM. Selon la largeur de la fenêtre, `display: none` masque l’un des deux. En mode `fill`, Angular peut alors mesurer une hauteur nulle, même si le conteneur utilise `position: relative`.

Sans `fill`, `NgOptimizedImage` vérifie les proportions déclarées dans le HTML et celles de l’élément rendu. La photo actuelle mesure 150 × 100 px. Avec `object-fit: cover`, une balise `img` carrée déclenche encore NG02952, même si la photo semble bien cadrée.

### 6.1 Recadrer la photo dans le conteneur

Déclarer les dimensions de la source dans [explore-card.html](../src/app/shared/components/explore-card/explore-card.html). Le nom du profil figure déjà à côté de la photo, d’où le texte alternatif vide.

```html
<span class="avatar">
  <img [ngSrc]="profileData().avatarURL" alt="" width="150" height="100" />
</span>
```

Dans [explore-card.css](../src/app/shared/components/explore-card/explore-card.css), centrer la photo et masquer ce qui dépasse du cercle. La largeur automatique conserve les proportions. Les règles `flex: none` et `max-width: none` empêchent la photo de rétrécir à la largeur du conteneur.

```css
.avatar {
  display: flex;
  justify-content: center;
  overflow: hidden;
  border-radius: 50%;
  flex-shrink: 0;
  width: 3rem;
  height: 3rem;
}

.avatar img {
  flex: none;
  width: auto;
  max-width: none;
  height: 100%;
}
```

[profile-card.css](../src/app/shared/components/profile-card/profile-card.css) applique le même principe à `.img-wrapper` avec un diamètre de 3,75 rem. Ce réglage convient aux photos au format paysage. Pour une photo verticale, adapter les attributs aux dimensions de la source, fixer la largeur à 100 %, laisser la hauteur automatique et centrer verticalement avec `align-items: center`.

### 6.2 Vérifier dans Chrome

Recharger `/explore` en mode développement à chaque largeur et vérifier que la console ne signale aucun NG02952. Avec une taille de police racine de 16 px, les dimensions mesurées dans Chrome sont les suivantes.

| Largeur de fenêtre | Image visible avant recadrage | Diamètre du cercle |
| --- | --- | --- |
| 800 px | 72 × 48 px | 48 px |
| 1 440 px | 90 × 60 px | 60 px |

## 7. Lancer Fotomate en développement et en production

Depuis la racine du projet, lancer `npm start` puis ouvrir [localhost:4200](http://localhost:4200). Le script exécute `ng serve` avec la configuration `development` de [angular.json](../angular.json). Pour transmettre des options à Angular, les placer après `--`.

### 7.1 Choisir quand recharger la page

| Commande | Effet après une modification |
| --- | --- |
| `npm start` | Angular remplace à chaud les styles et les templates compatibles (HMR). Les autres changements peuvent recharger la page. |
| `npm start -- --hmr=false` | Angular recompile puis recharge toute la page. |
| `npm start -- --hmr=false --live-reload=false` | Angular recompile en arrière-plan. Actualiser la page manuellement pour voir le résultat. |
| `npm start -- --watch=false` | Angular compile une seule fois. Relancer le serveur pour intégrer les changements. |

Pour vérifier le focus à l’ouverture de la boîte de recherche, utiliser `npm start -- --hmr=false --open`. Après chaque rechargement, rouvrir la boîte et vérifier quel champ reçoit le focus. Le remplacement à chaud peut conserver l’état du composant et éviter de rejouer son initialisation.

### 7.2 Adapter le serveur de développement

| Commande | Quand l’utiliser |
| --- | --- |
| `npm start -- --port=4300 --open` | Ouvrir automatiquement le navigateur sur le port 4300 si le port 4200 est occupé. |
| `npm start -- --ssl` | Tester en HTTPS local. Le navigateur peut signaler un certificat non reconnu. |
| `npm start -- --poll=1000` | Vérifier les fichiers chaque seconde quand Angular ne détecte pas les modifications. |
| `npm start -- --prebundle=false --verbose` | Désactiver la précompilation des dépendances par Vite et afficher les journaux détaillés. |

Si le problème persiste et semble lié au cache de compilation, arrêter le serveur, exécuter `npm run ng -- cache clean` puis relancer `npm start`.

#### Tester depuis un iPhone sur le même réseau Wi-Fi de confiance

Si Angular affiche seulement `Local`, le serveur écoute probablement sur `localhost`. Sur l’iPhone, `localhost` désigne l’iPhone lui-même. Pour joindre le Mac, récupérer son adresse IPv4 dans un terminal macOS.

```bash
ipconfig getifaddr en0
```

Sur ce Mac, le Wi-Fi utilise `en0`. Si la commande ne renvoie rien, repérer l’interface Wi-Fi avec `networksetup -listallhardwareports` et remplacer `en0` par son identifiant.

Si le serveur tourne déjà, l’arrêter avec Ctrl+C puis le relancer en remplaçant l’adresse d’exemple par celle du Mac.

```bash
npm start -- --host=0.0.0.0 --allowed-hosts=192.168.1.104
```

Repérer la ligne `Network` dans le terminal et ouvrir l’URL correspondante dans Safari sur l’iPhone, par exemple `http://192.168.1.104:4200/`.

L’option `--host=0.0.0.0` permet au serveur d’écouter sur toutes les interfaces. En cas d’erreur `Header "host" ... is not allowed`, vérifier que `--allowed-hosts` contient bien l’adresse du Mac demandée par Safari. Cette option autorise cet hôte pour le rendu côté serveur pendant la session de développement.

#### L’adresse IP locale change-t-elle souvent ?

Il n’y a pas de fréquence fixe. La box attribue généralement une adresse au Mac pour une durée appelée *bail DHCP*. Le renouvellement peut conserver la même adresse pendant des mois. Un changement de réseau, une longue déconnexion ou un redémarrage de la box peuvent entraîner une nouvelle attribution. Si un favori Safari cesse de fonctionner, vérifier l’adresse actuelle et la mettre à jour dans la commande et dans Safari.

#### Garder la même URL avec Bonjour

Sur un réseau qui prend en charge Bonjour (mDNS), utiliser le nom local du Mac évite de modifier le favori à chaque changement d’IP. Pour connaître ce nom, exécuter sur le Mac la commande suivante.

```bash
scutil --get LocalHostName
```

Si elle renvoie `MacBook-Pro`, ajouter `.local` et autoriser ce nom lors du lancement d’Angular.

```bash
npm start -- --host=0.0.0.0 --allowed-hosts=MacBook-Pro.local
```

Enregistrer `http://MacBook-Pro.local:4200/` dans les favoris de Safari sur l’iPhone. Si le nom ne fonctionne pas, revenir à la méthode par adresse IPv4 ci-dessus.

Pour conserver une **adresse IP fixe sur ce réseau**, configurer une réservation DHCP dans l’interface d’administration de la box. Associer le Mac à l’adresse souhaitée. Cette réservation ne s’applique qu’à ce réseau.

### 7.3 Tester la production en local

#### Prévisualiser les optimisations avec Angular CLI

Pour prévisualiser les optimisations de production avec le serveur de développement, lancer la commande suivante.

```bash
npm start -- --configuration=production --hmr=false --live-reload=false
```

Ouvrir [localhost:4200](http://localhost:4200/). Pour tester le serveur Node compilé, suivre la procédure ci-dessous. Pour reproduire le déploiement statique de Fotomate sur Vercel, suivre la section 5.3.

#### Lancer le serveur Node compilé (SSR)

Depuis la racine du projet, arrêter avec Ctrl+C toute instance précédente du serveur SSR dans son terminal. Sur macOS avec zsh ou bash, compiler puis lancer le serveur en autorisant le nom d’hôte local.

```bash
npm run build && NG_ALLOWED_HOSTS=localhost npm run serve:ssr:fotomate
```

Ouvrir [l’accueil](http://localhost:4000/) puis [Explore](http://localhost:4000/explore). Pour vérifier la réponse depuis un deuxième terminal, exécuter la commande suivante. Le résultat attendu est `200`.

```bash
curl -sS -o /dev/null -w '%{http_code}\n' http://localhost:4000/
```

#### Corriger l’erreur `Header "host" with value "localhost:4000" is not allowed`

Le message `Node Express server listening` dans [server.ts](../src/server.ts) confirme qu’Express écoute sur le port. Angular vérifie ensuite l’en-tête HTTP `Host` de chaque requête qu’il traite. Dans [angular.json](../angular.json), `security.allowedHosts` est vide. Le serveur peut donc démarrer puis refuser la page avec une erreur HTTP 400, même si le build a réussi.

Si le build est déjà à jour, arrêter le serveur avec Ctrl+C et relancer **uniquement** cette commande.

```bash
NG_ALLOWED_HOSTS=localhost npm run serve:ssr:fotomate
```

La variable s’applique à cette exécution de Node. La placer juste avant `npm run serve:ssr:fotomate`, après le `&&` si on enchaîne les commandes. Avec la version d’Angular SSR installée dans Fotomate, écrire **`localhost` seul**, sans `http://`, port ni barre finale. Utiliser le même nom dans le navigateur. Pour accepter aussi `127.0.0.1`, utiliser `NG_ALLOWED_HOSTS=localhost,127.0.0.1`.

Si le port 4000 est occupé, choisir un autre port avec `PORT` et conserver le même nom d’hôte.

```bash
PORT=4001 NG_ALLOWED_HOSTS=localhost npm run serve:ssr:fotomate
```

Ouvrir alors [localhost:4001](http://localhost:4001/). Après une modification du code, relancer le build avant de redémarrer Node. Un avertissement de budget CSS, par exemple sur `nav-bar.css`, est indépendant du contrôle de l’hôte.

Pour une configuration permanente, Angular accepte aussi une liste dans `projects.fotomate.architect.build.options.security.allowedHosts` avant compilation. Pour les essais locaux, la variable d’environnement évite de modifier la configuration partagée. Garder une liste explicite pour préserver la [protection SSRF d’Angular](https://angular.dev/best-practices/security#preventing-server-side-request-forgery-ssrf).

### 7.4 Compiler sans démarrer de serveur

- `npm run build` utilise la configuration `production` par défaut.
- `npm run build -- --configuration=development` compile une fois avec les cartes de source pour le débogage.
- `npm run watch` recompile en mode développement à chaque modification.

## 8. Retrouver le curseur à la réouverture de la recherche sur Safari iPhone

Sur l’accueil, la première ouverture du dialogue fonctionnait. À la deuxième, le clavier apparaissait et le champ du dialogue avait le focus, mais le curseur pouvait rester invisible. Avec `ft` dans le champ, la sélection passait de `2–2` à `0–0` après le premier rendu. Le focus seul ne permettait donc pas de diagnostiquer le problème.

### 8.1 Placer le curseur à l’ouverture

Dans [SearchDialog](../src/app/shared/components/search-engine/search-dialog/search-dialog.ts), la méthode `open()` effectue ces opérations pendant le clic, sans attendre le prochain rendu Angular.

```ts
dialog.showModal();
const field = this.input();
field.focus();
const end = field.value.length;
field.setSelectionRange(end, end);
```

1. `showModal()` ouvre le dialogue.
2. `focus()` donne le focus au champ de recherche du dialogue.
3. `setSelectionRange(end, end)` place le début et la fin de la sélection au même endroit. Aucun caractère n’est sélectionné et le curseur se trouve à la fin du texte.

La méthode `guardOpeningSelection()` prend ensuite le relais. Son comportement dépend de la présence de texte.

### 8.2 Champ rempli — détecter le retour du curseur au début

Avec `blabla`, la position attendue est `6–6`. Voici le déroulement lorsque Safari réinitialise la sélection.

```text
Ouverture et focus        blabla|   6–6
Premier rendu             blabla|   6–6
Réinitialisation          |blabla   0–0
Événement selectionchange
Correction                blabla|   6–6
Fin de la surveillance
```

Le symbole `|` représente le curseur. Sur l’iPhone testé, la sélection était encore correcte au premier `requestAnimationFrame`. Une vérification à ce seul instant manquait donc la réinitialisation.

On écoute `selectionchange` pendant **500 ms au maximum**. Si la sélection revient à `0–0` alors que le dialogue est ouvert, que le champ a toujours le focus et que le texte est inchangé, on arrête la surveillance et on replace immédiatement le curseur à la fin. Les 500 ms limitent la surveillance sans retarder la correction.

### 8.3 Champ vide — réappliquer la position après le premier affichage

Dans un champ vide, la seule position possible est `0–0`. La comparaison des positions ne permet donc pas de savoir si le curseur a disparu. On réapplique la position une seule fois, sans attendre de changement de sélection.

```ts
// Séquence simplifiée, sans les contrôles d’annulation.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    field.setSelectionRange(0, 0);
  });
});
```

1. À l’ouverture, le champ reçoit le focus et la sélection vaut `0–0`.
2. Le premier rappel s’exécute avant le prochain affichage. Il programme le second.
3. Le navigateur a alors l’occasion d’afficher le dialogue avant le second rappel.
4. Si le dialogue est toujours ouvert et le champ toujours vide et actif, le second rappel réapplique `0–0`. Sur l’iPhone testé, le curseur redevient visible.

### 8.4 Respecter les gestes de l’utilisateur

Dans les deux cas, on annule la correction en attente dès que l’utilisateur touche le champ, appuie sur une touche, commence une saisie ou une composition de texte, quitte le champ ou ferme le dialogue. Il peut ainsi placer volontairement le curseur au début de `blabla` sans que le code le renvoie à la fin.

### 8.5 Vérifier sur iPhone

1. Sur l’accueil, ouvrir la recherche, la fermer sans rien saisir, puis la rouvrir. Vérifier que le curseur clignote et que la saisie fonctionne sans second appui.
2. Saisir `blabla`, fermer et rouvrir. Taper `!` immédiatement. Le champ doit afficher `blabla!`.
3. Fermer et rouvrir, puis toucher le début du texte. Vérifier que le curseur reste à la position choisie.

Les [tests de recherche](../src/app/shared/components/search-engine/search-engine.spec.ts) simulent les changements de sélection. La visibilité du curseur et le clavier virtuel se vérifient sur l’appareil.

## 9. Pourquoi TypeScript accepte `createSearch(this)`

Dans [SearchEngine](../src/app/shared/components/search-engine/search-engine.ts), `this` désigne l’instance du composant. On peut la passer directement à `createSearch` grâce au **typage structurel** de TypeScript (*structural typing*). Le compilateur vérifie que cette instance possède les propriétés publiques demandées par `SearchSource`, avec des types compatibles. La déclaration `implements SearchSource` est facultative.

### 9.1 Comparer le contrat et le composant

Dans [SearchService](../src/app/services/search-service.ts), le paramètre de `createSearch(source: SearchSource)` doit respecter cette interface.

```ts
interface SearchSource {
  query: Signal<string>;
  history: WritableSignal<string[]>;
  featured: Signal<string[]>;
  remoteMatches: Signal<string[]>;
}
```

Voici les propriétés concernées dans le composant.

```ts
export class SearchEngine {
  query = signal('');
  history = signal(mockHistory);
  readonly featured = input(mockFeatured);
  readonly remoteMatches = input<string[]>([]);

  protected readonly search = inject(SearchService).createSearch(this);
}
```

| Propriété | Type demandé par le service | Type fourni par le composant |
| --- | --- | --- |
| `query` | `Signal<string>` | `WritableSignal<string>` |
| `history` | `WritableSignal<string[]>` | `WritableSignal<string[]>` |
| `featured` | `Signal<string[]>` | `InputSignal<string[]>` |
| `remoteMatches` | `Signal<string[]>` | `InputSignal<string[]>` |

Les quatre propriétés sont compatibles. Le composant peut aussi avoir d’autres membres, comme `panel` ou `fieldFocused`. Dans le service, TypeScript limite l’accès via `source` aux membres déclarés dans `SearchSource`.

### 9.2 Pourquoi seul l’historique exige un signal modifiable

Un `Signal<T>` permet de lire une valeur en appelant le signal. Un `WritableSignal<T>` et un `InputSignal<T>` permettent tous deux cette lecture. Le service peut donc lire `source.query()`, `source.featured()` et `source.remoteMatches()` dans ses calculs réactifs.

Même si le composant peut appeler `this.query.set('Paris')`, le contrat expose seulement `source.query()` en lecture. TypeScript refuserait `source.query.set('Paris')` dans le service.

Pour supprimer une recherche de l’historique, le service a aussi besoin de la méthode `update`.

```ts
source.history.update((queries) => queries.filter((item) => item !== query));
```

C’est pourquoi `history` exige un `WritableSignal<string[]>`. Si on remplaçait `signal(mockHistory)` par `input(mockHistory)`, TypeScript signalerait une incompatibilité à l’appel de `createSearch(this)`.

### 9.3 Passer les quatre signaux explicitement

On peut construire un objet qui contient uniquement les propriétés du contrat.

```ts
protected readonly search = inject(SearchService).createSearch({
  query: this.query,
  history: this.history,
  featured: this.featured,
  remoteMatches: this.remoteMatches,
});
```

Cette variante donne le même résultat dans le code actuel. On transmet les signaux eux-mêmes. Par exemple, `this.query` transmet le signal, tandis que `this.query()` renvoie la chaîne de caractères au moment de l’appel. En conservant le signal, les `computed` du service peuvent suivre ses changements.

Cette écriture est utile si les noms diffèrent. Par exemple, avec un signal nommé `searchText` dans le composant, on écrirait `query: this.searchText`.

### 9.4 Rendre le contrat explicite avec `implements`

Pour déclarer cette relation sur la classe, il faudrait d’abord exporter l’interface dans `search-service.ts` avec `export interface SearchSource`, puis importer le type dans `search-engine.ts`.

```ts
import type { SearchSource } from '../../../services/search-service';

export class SearchEngine implements SearchSource {
  // Les quatre propriétés et l’appel à createSearch(this) restent identiques.
}
```

Avec `implements`, TypeScript vérifie aussi le contrat à la déclaration de la classe. Dans Fotomate, les quatre noms coïncident déjà et le compilateur vérifie la compatibilité à l’appel. On garde donc `createSearch(this)` pour éviter de répéter les propriétés.

## 10. Choisir entre `readonly`, `private` et `#` dans Angular

Deux questions permettent de choisir une déclaration.

- **Qui peut accéder au membre ?** La visibilité dépend de `public`, `protected`, `private` ou `#`.
- **Peut-on remplacer la propriété après la construction ?** Le modificateur TypeScript `readonly` interdit cette réassignation.

### 10.1 Ce que protège `readonly` avec un signal

Avec `readonly query = signal('')`, la propriété contient une référence vers un signal modifiable. Dans une méthode du composant, TypeScript accepte les deux premières opérations et refuse la troisième.

```ts
this.query.set('Paris');          // Modifie la valeur du signal.
this.query.update(q => q + '!');  // Modifie aussi sa valeur.
this.query = signal('Lyon');      // Erreur : remplace le signal lui-même.
```

Sans modificateur de visibilité, la propriété est publique. Du code extérieur peut donc aussi appeler `component.query.set('Paris')`. Le contrôle de `readonly` disparaît à la compilation et ne gèle pas les objets en mémoire.

### 10.2 Différence entre `private readonly` et `readonly #`

Voici deux déclarations possibles pour la même dépendance interne. On choisit une seule des deux dans la classe.

```ts
private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
// Accès dans la classe via this.host.nativeElement
```

```ts
readonly #host = inject<ElementRef<HTMLElement>>(ElementRef);
// Accès dans la classe via this.#host.nativeElement
```

- **`private`** limite l’accès pendant la vérification TypeScript. En JavaScript, le champ reste une propriété ordinaire. TypeScript refuse `component.host` depuis l’extérieur, mais autorise la notation `component['host']` pour ce champ privé.
- **`#`** désigne un champ privé JavaScript. L’accès direct à `component.#host` hors de la classe qui le déclare est une erreur de syntaxe. La clé texte `'#host'` désigne une autre propriété. Le champ privé ne figure pas dans `Object.keys(component)`.
- **`readonly`** se combine avec les deux formes. On écrit `readonly #host`, jamais `private #host`. Avec `#host` seul, une méthode de la classe peut encore remplacer la référence.

Une sous-classe ne peut accéder directement à aucun de ces deux champs privés. Pour partager un membre avec les sous-classes ou avec le template Angular, utiliser `protected`.

### 10.3 Comparer les déclarations

Chaque propriété est initialisée avec `signal('')`. La colonne « Réassignation » concerne le remplacement du signal dans une méthode après la construction.

| Déclaration | Accès public en TypeScript | Template Angular | Réassignation | Confidentialité à l’exécution |
| --- | --- | --- | --- | --- |
| `query` | Oui | Oui | Oui | Non |
| `readonly query` | Oui | Oui | Non | Non |
| `protected readonly query` | Non | Oui | Non | Non |
| `private query` | Non | Non | Oui | Non |
| `private readonly query` | Non | Non | Non | Non |
| `#query` | Non | Non | Oui | Oui |
| `readonly #query` | Non | Non | Non | Oui |

### 10.4 Application à Fotomate

Dans [SearchEngine](../src/app/shared/components/search-engine/search-engine.ts), les usages déterminent la visibilité des propriétés.

- `query` et `history` doivent rester publiques pour satisfaire `SearchSource` avec `createSearch(this)` (section 9). On pourrait ajouter `readonly` aux deux sans empêcher les appels à `.set()` ou `.update()`.
- `panel` est `protected readonly`. Le [template](../src/app/shared/components/search-engine/search-engine.html) peut lire `panel()` et appeler `panel.set('results')`.
- `host`, `field` et `dialog` sont `private readonly`. Leur usage reste interne à la classe. Passer à `readonly #host` impliquerait aussi de remplacer chaque accès `this.host` par `this.#host`.

### 10.5 Exposer un signal en lecture seule avec `asReadonly()`

Pour réserver les modifications à la classe tout en autorisant la lecture publique, on peut exposer une vue du même signal.

```ts
readonly #query = signal('');
readonly query = this.#query.asReadonly();

protected updateQuery(value: string): void {
  this.#query.set(value);
}
```

Le service peut toujours lire `source.query()` via `createSearch(this)`, car `SearchSource` demande un `Signal<string>` pour cette propriété. Le code extérieur peut lire `component.query()`, mais la vue publique ne propose ni `.set()` ni `.update()`.

Cette variante demanderait deux adaptations dans le template actuel. La saisie appellerait `updateQuery(field.value)` et la liaison bidirectionnelle `[(query)]="query"` deviendrait `[query]="query()" (queryChange)="updateQuery($event)"`. Pour `history`, une vue publique en lecture seule ne satisferait plus le contrat actuel, car le service appelle `history.update()`.

## 11. Distinguer `readonly` et `signal.asReadonly()`

**`readonly` protège la référence de la propriété. `asReadonly()` expose une vue du signal sans ses méthodes d’écriture.** Les deux mécanismes se combinent.

### 11.1 Comparer les opérations autorisées

Prenons deux propriétés qui donnent accès à la même recherche.

```ts
readonly source = signal('Paris');
readonly query = this.source.asReadonly();
```

| Opération après construction | `source` | `query` |
| --- | --- | --- |
| Type déduit | `WritableSignal<string>` | `Signal<string>` |
| Lire la valeur avec `()` | Oui | Oui |
| Remplacer la valeur avec `.set()` | Oui | Non |
| Calculer une nouvelle valeur avec `.update()` | Oui | Non |
| Réassigner la propriété en TypeScript | Non | Non |
| Suivre les changements dans un template ou un `computed` | Oui | Oui |

Les deux propriétés sont déclarées `readonly`. Si on retirait ce mot-clé de `query`, le code pourrait lui affecter un autre signal compatible. La vue renvoyée par `asReadonly()` resterait dépourvue de `.set()` et de `.update()`.

### 11.2 Une vue réactive sans copie

Dans une méthode de la classe précédente, on peut observer ce que devient la vue après une écriture sur la source.

```ts
const previous = this.query();   // 'Paris'
this.source.set('Lyon');
const current = this.query();    // 'Lyon'
```

`previous` conserve la chaîne lue avant la modification. La prochaine lecture de `query()` renvoie la nouvelle valeur. Aucun `effect` de synchronisation n’est nécessaire.

Dans cet exemple, `source` est publique pour faciliter la comparaison. Pour réserver les écritures à la classe, garder la source privée avec `readonly #source` ou `private readonly source`, comme en section 10.

### 11.3 Attention aux objets et aux tableaux

La vue en lecture seule renvoie le même objet que la source. Avec un tableau modifiable, ce code reste donc possible.

```ts
readonly #history = signal(['Paris']);
readonly history = this.#history.asReadonly();

addCity(): void {
  this.history().push('Lyon'); // Autorisé, mais modifie le tableau en place.
}
```

Ce `push` contourne les méthodes d’écriture du signal. À lui seul, il ne signale aucun changement aux consommateurs réactifs. Un `computed` qui lit la longueur du tableau peut ainsi conserver une valeur périmée.

Pour éviter cette erreur, déclarer le tableau en lecture seule et produire un nouveau tableau lors de chaque ajout.

```ts
readonly #history = signal<readonly string[]>(['Paris']);
readonly history = this.#history.asReadonly();

addCity(city: string): void {
  this.#history.update(cities => [...cities, city]);
}
```

Ici, TypeScript refuse `this.history().push('Lyon')`. Le type `readonly string[]` protège la structure du tableau à la compilation. Pour un tableau d’objets, les propriétés de chaque objet restent modifiables si leur propre type le permet.

### 11.4 Choisir selon le responsable des modifications

**État local du composant.** Dans [SearchEngine](../src/app/shared/components/search-engine/search-engine.ts), le composant et son template pilotent directement le panneau ouvert. Un signal modifiable avec une référence stable suffit.

```ts
protected readonly panel = signal<'results' | 'visual' | null>(null);
```

**État partagé avec une règle d’écriture.** Si un service devait supprimer les espaces autour de chaque recherche, il pourrait exposer une méthode dédiée. Cet exemple est indépendant du [SearchService actuel](../src/app/services/search-service.ts).

```ts
import { Service, signal } from '@angular/core';

@Service()
export class SearchQueryService {
  readonly #query = signal('');
  readonly query = this.#query.asReadonly();

  updateQuery(value: string): void {
    this.#query.set(value.trim());
  }
}
```

Un composant qui appelle `service.updateQuery('  Paris  ')` lit ensuite `'Paris'` via `service.query()`. Il ne peut pas contourner le nettoyage avec `service.query.set(...)`.

Dans Fotomate, vérifier aussi le contrat du consommateur avant de changer le type exposé. Comme expliqué en section 9, `createSearch(this)` accepte une vue en lecture seule pour `query`, mais demande un signal modifiable pour `history` afin de supprimer des recherches.

## 12. Personnaliser un composant réutilisable avec `inherit` ou un token CSS

### 12.1 Quel élément reçoit la couleur ?

Prenons un composant Angular dont le template contient un `dialog`. Voici le DOM simplifié.

```html
<bottom-sheet>
  <dialog>Contenu</dialog>
</bottom-sheet>
```

Dans la feuille de style du consommateur, cette règle colore l’élément hôte (`app-bottom-sheet`).

```css
bottom-sheet {
  background-color: red;
}
```

Le `dialog` garde son propre fond car `background-color` ne s’hérite pas par défaut. C’est une règle CSS qui s’applique aussi en dehors d’Angular.

### 12.2 Utiliser `inherit` pour partager le fond de l’hôte

Si le fond de l’hôte et celui du panneau doivent toujours être identiques, le composant peut reprendre la valeur du parent direct.

```css
/* Dans le composant */
:host {
  background-color: black;
}

dialog {
  background-color: inherit;
}
```

Si la règle du consommateur l’emporte dans la cascade, le fond de l’hôte devient rouge et le `dialog` reprend ce rouge. Si on ajoute un conteneur entre les deux, le `dialog` héritera du fond de ce conteneur, souvent transparent.

### 12.3 Utiliser un token pour personnaliser uniquement le panneau

Les propriétés personnalisées CSS (`--…`) s’héritent par défaut. Le consommateur peut définir un token sur l’hôte et le composant peut le lire directement là où il en a besoin, même à travers plusieurs conteneurs.

```css
/* Dans le composant */
dialog {
    background-color: var(--background-color, black);
}
```

```css
/* Chez le consommateur */
bottom-sheet {
    --background-color: red;
}
```

Le panneau devient rouge sans colorer l’hôte. Pour appliquer la même couleur à toutes les instances, le consommateur peut définir le token sur `:root` dans sa feuille de style globale.

**Où placer la valeur par défaut ?** Si on déclare `--bottom-sheet-background: black` sur le `dialog`, cette valeur locale masque celle héritée de l’hôte. Sur `:host`, elle masque celle héritée de `:root`. Placer le noir dans `var()` laisse les deux possibilités de personnalisation ouvertes.

Pour prendre en charge un thème, on peut imbriquer les valeurs de repli.

```css
dialog {
    background-color: var(--background-color, var(--color-surface, black));
}
```

Le navigateur cherche d’abord le token du panneau, puis celui du thème, puis utilise le noir si les deux sont absents. Attention, si le token vaut `12px`, le navigateur substitue cette valeur et la déclaration de couleur devient invalide. Le fallback de `var()` ne vérifie pas que la valeur est une couleur.

### 12.4 Centraliser une valeur utilisée plusieurs fois

Quand plusieurs règles partagent une valeur de repli, une variable interne évite de la répéter.

```css
:host {
  --_radius: var(--bottom-sheet-radius, 24px);
}

dialog {
  border-radius: var(--_radius) var(--_radius) 0 0;
}
```

Le consommateur utilise `--bottom-sheet-radius`. Le préfixe `--_` signale une variable interne par convention uniquement. Elle reste accessible et héritable. Pour un usage unique, écrire directement `var(--bottom-sheet-radius, 24px)` suffit.

## 13. Garder un champ interactif avec `readonly`

**Un champ en lecture seule peut recevoir le focus.** On peut sélectionner et copier son texte, mais on ne peut pas le modifier au clavier ni par collage. JavaScript et Angular peuvent toujours mettre sa valeur à jour.

### 13.1 Comparer `readonly` et `disabled`

Dans cet exemple, appuyer sur Tab pour parcourir les champs, puis sur « Envoyer » pour observer les paramètres dans l’URL.

```html
<form method="get">
  <label>Ville <input name="ville" value="Paris" readonly /></label>
  <label>Pays <input name="pays" value="France" disabled /></label>
  <button type="submit">Envoyer</button>
</form>
```

| Comportement | `readonly` | `disabled` |
|---|---|---|
| Recevoir le focus avec Tab | Oui | Non |
| Modifier le texte par saisie | Non | Non |
| Inclure la valeur dans la soumission | Oui | Non |
| Modifier la valeur via JavaScript | Oui | Oui |

Tab passe directement de « Ville » à « Envoyer ». Le formulaire transmet uniquement `ville=Paris`.

### 13.2 Basculer entre saisie et lecture seule avec Angular

Dans [SearchEngine](../src/app/shared/components/search-engine/search-engine.html), le même champ sert à saisir une recherche ou à ouvrir un dialogue. Voici un extrait simplifié.

```html
<input #field
       type="search"
       aria-label="Find a photographer"
       [readOnly]="useDialog()"
       [value]="query()"
       (input)="query.set(field.value)"
       (click)="open($event)"
       (keydown.enter)="open()" />
```

- **Sous 800 px**, `useDialog()` vaut `true`. Le champ affiche la recherche et ouvre `SearchDialog` au clic ou avec Entrée. La saisie se fait dans le dialogue.
- **À partir de 800 px**, `useDialog()` vaut `false`. On saisit la recherche directement dans le champ.

En HTML, `readonly` est un attribut booléen. Sa présence suffit à activer la lecture seule, même si on écrit `readonly="false"`. En Angular, `[readOnly]` cible la propriété booléenne du DOM. Quand elle vaut `false`, le champ redevient éditable.

### 13.3 Garder la recherche par image accessible avec Tab

À la fermeture du dialogue, le navigateur peut rendre le focus au champ qui l’a ouvert. Si on masque le bouton de recherche par image quand ce champ a le focus, Tab saute le bouton. Le même problème se pose en saisie directe dès qu’on atteint le champ au clavier.

```html
@if (query()) {
  <!-- Bouton de soumission -->
} @else {
  <button type="button" (focus)="closeSuggestions()">Search by image</button>
}
```

Tant que le champ est vide, le bouton reste dans l’ordre de tabulation. Quand il reçoit le focus, on ferme uniquement les suggestions. Maj + Tab ramène au champ.

### 13.4 Adapter le style avec `:read-only` et `:read-write`

Le CSS peut suivre l’état du champ sans répéter le seuil de 800 px.

```css
input[type="search"]:enabled:read-only {
  cursor: pointer;
}

:host(:has(> input:read-write:focus)) {
  box-shadow: inset 0 0 0 2px var(--color-brown);
}
```

`:enabled` exclut les champs désactivés, qui correspondent aussi à `:read-only`. La seconde règle souligne le conteneur uniquement quand son champ éditable a le focus. Garder un indicateur de focus visible au clavier pour le champ en lecture seule.

## 14. Comprendre le parcours de Tab dans Safari sur macOS

### 14.1 Pourquoi Tab atteint-il le champ de recherche ?

Sur la page d’accueil, Safari peut atteindre le champ de recherche avec Tab et sauter les boutons « Search by image » et « Submit ». Pour comprendre ce comportement, distinguer trois façons de recevoir le focus.

| Mécanisme | Exemple | Quand le champ reçoit-il le focus ? |
|---|---|---|
| Navigation séquentielle | `<input type="search">` | Quand l’utilisateur l’atteint avec Tab ou Maj + Tab |
| Focus automatique | `<input type="search" autofocus>` | À l’affichage de la page ou à l’ouverture du dialogue qui le contient, si le navigateur l’autorise |
| Focus programmatique | `field.focus()` | Quand le code appelle la méthode |

Dans [SearchEngine](../src/app/shared/components/search-engine/search-engine.html), le champ est naturellement accessible au clavier, même avec `readonly`. Le binding `(focus)` réagit à l’arrivée du focus. On peut le supprimer et continuer à atteindre le champ avec Tab.

Sous 800 px, Tab permet de passer sur le champ sans ouvrir le dialogue. Entrée ou Espace ouvre le dialogue, puis [SearchDialog.open()](../src/app/shared/components/search-engine/search-dialog/search-dialog.ts) appelle `field.focus()` sur le champ éditable à l’intérieur.

### 14.2 Pourquoi Safari saute-t-il certains boutons ?

Selon les réglages de Safari et de macOS, Tab peut privilégier les champs de saisie. Dans la configuration observée sur Fotomate, **⌥ Option + Tab** permettait aussi d’atteindre les boutons. Ce comportement peut varier entre Safari et Chrome sur le même Mac.

Pour vérifier le réglage, ouvrir **Safari → Réglages → Avancés**, puis chercher l’option « Appuyer sur Tab pour mettre en surbrillance chaque élément d’une page web ». Vérifier aussi **Réglages Système → Clavier → Navigation au clavier**. [Raccourcis clavier de Safari — Apple](https://support.apple.com/fr-fr/guide/safari/cpsh003/mac)

### 14.3 Pourquoi Explore et Visual Search se comportaient-ils différemment ?

Dans l’ancienne version de la page d’accueil, Explore et Visual Search étaient deux boutons. Seul Explore portait `routerLink`. Dans la version d’Angular utilisée par Fotomate, cette directive ajoute `tabindex="0"` sur un bouton ou un span si aucun `tabindex` n’est déjà déclaré.

| Template Angular | DOM simplifié |
|---|---|
| `<span routerLink="/">` | `<span tabindex="0">` |
| `<button routerLink="/explore">` | `<button tabindex="0">` |
| `<button type="button">` | `<button type="button">` |
| `<a routerLink="/explore">` | `<a href="/explore">` |

Pour un bouton, WebKit tient compte de la présence explicite de l’attribut `tabindex`. Deux boutons peuvent donc avoir la même propriété JavaScript `tabIndex` égale à `0` et se comporter différemment avec Tab dans Safari. [Implémentation de la navigation clavier dans WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLFormControlElement.cpp#L181-L188)

Le [logo](../src/app/shared/components/nav-bar/nav-bar.html) et [Explore](../src/app/pages/home/home.html) utilisent maintenant des liens natifs. Angular renseigne leur `href`. On conserve ainsi Cmd + clic, la copie de l’adresse et l’activation avec Entrée. Le navigateur peut afficher la destination au survol.

### 14.4 Vérifier le DOM et le focus dans la console

Exécuter ce code sur la page d’accueil pour comparer l’attribut HTML et la propriété JavaScript.

```js
console.table(
  Array.from(document.querySelectorAll('.nav-brand, .explore, search-engine > input, search-engine > button'), el => ({
    element: el.getAttribute('aria-label') || el.textContent.trim(),
    attribut: el.getAttribute('tabindex'),
    propriete: el.tabIndex,
  }))
);
```

Pour suivre le parcours réel, exécuter ensuite ces deux lignes, revenir dans la page et comparer Tab avec Option + Tab.

```js
const logFocus = event => console.log(event.target);
document.addEventListener('focusin', logFocus);
```

Retirer l’écouteur après le test avec `document.removeEventListener('focusin', logFocus)`.

**Éviter `tabindex="-1"` sur le champ de recherche.** Cela le retire du parcours séquentiel dans tous les navigateurs, y compris Chrome, même si `.focus()` reste possible. Dans la grille de suggestions, ce choix est volontaire puisque le focus reste sur le champ et que les flèches permettent d’atteindre les actions.

## 15. Mini-cours d’accessibilité — du bouton à la recherche avec suggestions

Imagine que tu utilises Fotomate sans voir l’écran. Tu arrives sur une croix à côté de « polaroid ». Est-ce qu’elle ferme le panneau, efface le champ ou supprime une recherche de l’historique ? Le dessin seul ne donne pas cette information à un lecteur d’écran.

**Objectif du cours** — savoir nommer une action, décrire son état et la rendre utilisable au clavier. Les exemples reprennent les libellés anglais de Fotomate. Les extraits de grilles montrent le DOM à un instant donné. La navigation associée est expliquée ensuite.

### 15.1 Ce que le navigateur transmet au lecteur d’écran

Le navigateur construit un **arbre d’accessibilité** à partir du HTML, des styles et des attributs ARIA. VoiceOver sur Mac ou NVDA sur Windows s’appuient sur ces informations pour présenter l’interface.

| Question | Notion | Exemple dans Fotomate |
|---|---|---|
| De quel type de contrôle s’agit-il ? | Rôle | Bouton |
| À quoi sert-il ? | Nom accessible | Remove polaroid from search history |
| Dans quel état est-il ? | État | Disponible ou désactivé |
| Que dois-je savoir en plus ? | Description | Formats d’image acceptés pour un fichier |
| Où suis-je au clavier ? | Focus | Dans le champ de recherche |

Commence par le HTML qui fournit déjà le comportement souhaité.

```html
<a routerLink="/explore">Explore</a>
<button type="button" (click)="openPicker()">Choose a file</button>
<label for="photographer">Find a photographer</label>
<input id="photographer" type="search" />
```

Le lien mène à une page. Le bouton déclenche une action avec un clic, Entrée ou Espace. Le libellé nomme le champ et un clic sur le libellé lui donne le focus.

**ARIA décrit l’interface aux technologies d’assistance.** Écrire `role="button"` sur un `div` ne lui donne ni la navigation avec Tab, ni l’activation avec Entrée et Espace. Même principe pour une grille et les touches fléchées.

### 15.2 Donner un nom à un bouton qui ne contient qu’une icône

**Cas 1 — Le bouton contient déjà un texte visible.** Le texte fournit généralement son nom accessible. Un `aria-label` supplémentaire pourrait le remplacer et faire diverger le texte affiché de celui utilisé par la commande vocale.

```html
<button type="button">Search by image</button>
```

**Cas 2 — L’icône est seule.** Avec `aria-label`, on donne directement un nom au bouton. Dans une liste, préciser sur quel élément porte l’action.

```html
<button type="button"
        [attr.aria-label]="'Remove ' + suggestion.text + ' from search history'"
        (click)="removeFromHistory(suggestion.text)">
  <svg aria-hidden="true" icon="cross"></svg>
</button>
```

Pour « polaroid », un lecteur d’écran peut annoncer « Remove polaroid from search history, bouton ». Le nom décrit le résultat de l’action. `aria-hidden="true"` évite que l’icône décorative soit annoncée en plus. Ne le place jamais sur le bouton lui-même ni sur un parent contenant des contrôles accessibles au clavier.

**Cas 3 — On veut conserver le nom sous forme de texte HTML.** Dans [FileDropzone](../src/app/shared/components/file-dropzone/file-dropzone.html), le bouton contient un texte visuellement masqué.

```html
<button type="button" class="picker" (click)="openPicker()">
  <span class="sr-only">Choose a file</span>
</button>
```

`sr-only` signifie *screen reader only*. C’est une classe CSS fournie ici par Tailwind, importé dans [styles.css](../src/styles.css). Sans règle CSS associée, ce nom de classe n’a aucun effet particulier. Voici une version équivalente pour un projet sans Tailwind.

```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
```

| Technique | Visible à l’écran ? | Texte disponible dans l’arbre d’accessibilité ? |
|---|---|---|
| Texte ordinaire | Oui | Oui |
| Texte avec `sr-only` | Non | Oui |
| `aria-hidden="true"` | Oui, sauf autre style | Non |
| `hidden` ou `display: none` | Non | En général, non |

Applique `sr-only` au texte intérieur pour garder le bouton et son indicateur de focus visibles. Pour une même action, choisir une seule source de nom suffit.

### 15.3 Réutiliser un libellé et ajouter une description

`aria-labelledby` indique **quel texte nomme** le composant. `aria-describedby` indique **quel texte l’explique**. Leurs valeurs sont des identifiants HTML, sans `#`.

```html
<dialog aria-labelledby="visual-title" aria-describedby="visual-help">
  <h2 id="visual-title">Search by image</h2>
  <p id="visual-help">Choose a JPEG or PNG file.</p>
  <button type="button">Choose a file</button>
</dialog>
```

Le titre sert de nom au dialogue et la phrase précise les formats acceptés. Si le titre change, le nom change avec lui. Pour un champ classique, préférer `<label for="…">`. Un `placeholder` disparaît dès la saisie et ne suffit pas comme libellé persistant.

Si plusieurs sources de nom coexistent, `aria-labelledby` valide prend généralement le dessus sur `aria-label`, qui peut lui-même remplacer le texte du bouton. Vérifie le nom calculé dans l’inspecteur. [Guide W3C des noms et descriptions accessibles](https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/)

### 15.4 Quel attribut utiliser pour dire « actif » ?

Il n’existe pas d’attribut `aria-activated`. Le bon choix dépend de ce qui a changé pour l’utilisateur.

| Ce qu’on veut exprimer | Attribut | Exemple |
|---|---|---|
| Le panneau est ouvert | `aria-expanded="true"` | Champ avec suggestions visibles |
| Ce bouton fonctionne comme une bascule à deux états | `aria-pressed="true"` | Bouton « Favori » activé |
| Cette page est la page courante | `aria-current="page"` | Lien Explore dans la navigation |
| Cette option est sélectionnée | `aria-selected="true"` | Option d’une listbox ou cellule sélectionnable d’une grille |
| Le focus logique est sur cet élément | `aria-activedescendant="suggestion-2"` | Proposition parcourue avec ↓ |
| Le contrôle pilote cet élément | `aria-controls="suggestions"` | Champ associé à son panneau |
| Le contrôle ouvre ce type de panneau | `aria-haspopup="grid"` | Suggestions avec plusieurs actions |

Dans [IconToggle](../src/app/shared/components/icon-toggle/icon-toggle.html), le même bouton peut être activé puis désactivé. Garder un nom stable permet d’entendre ce qui change dans l’état.

```html
<button type="button" aria-label="Favorite"
        [attr.aria-pressed]="favorite()"
        (click)="toggleFavorite()">
  <svg icon="heart" aria-hidden="true"></svg>
</button>
```

Angular écrit `aria-pressed="false"` lorsque le signal vaut `false`. Le bouton est alors relâché et reste utilisable. Avec `[attr.aria-pressed]="null"`, Angular retire l’attribut et le bouton perd cette indication de bascule.

Attention à la différence entre les attributs ARIA et les attributs booléens HTML. `aria-expanded="false"` signifie « replié », tandis que `disabled="false"` désactive tout de même un bouton HTML. En Angular, utiliser `[disabled]="isDisabled()"`.

### 15.5 Choisir entre combobox, listbox et grid

Une **combobox** est un champ ou un contrôle de sélection associé à un panneau de choix. Dans Fotomate, l’utilisateur peut écrire dans le champ et parcourir les suggestions qui apparaissent.

Une **listbox** propose des options à choisir. Une **grid** organise des cellules que l’on peut parcourir au clavier. Le rôle s’appelle `grid`, sans « box ». Il est indépendant de `display: grid` en CSS.

| Besoin | Structure adaptée |
|---|---|
| Choisir une ville dans une liste fixe | `<select>` et `<option>` |
| Saisir un nom et choisir une proposition | `combobox` + `listbox` + `option` |
| Choisir une recherche ou la retirer de l’historique sur la même ligne | `combobox` + `grid` + `row` + `gridcell` |
| Afficher des liens vers les profils après validation | Liste de liens `<ul>`, `<li>`, `<a>` |

Une liste de liens disposée en colonnes peut rester une liste de liens. Choisir le rôle en fonction des interactions que le composant prend réellement en charge.

### 15.6 Premier exemple — une combobox avec une listbox

Imaginons que l’utilisateur ait saisi « por » puis appuyé sur ↓. Le champ conserve son texte pendant que « portrait » est proposé. Dans cet exemple, la sélection visuelle suit les flèches du clavier.

```html
<label for="style">Photography style</label>
<input id="style" type="text" role="combobox"
       value="por"
       aria-autocomplete="list"
       aria-expanded="true"
       aria-controls="styles"
       aria-activedescendant="style-0" />

<ul id="styles" role="listbox" aria-label="Styles">
  <li id="style-0" role="option" aria-selected="true">portrait</li>
  <li id="style-1" role="option" aria-selected="false">portrait studio</li>
</ul>
```

1. `aria-autocomplete="list"` décrit les propositions affichées pendant la saisie.
2. `aria-expanded` indique si le panneau est ouvert.
3. `aria-controls` pointe vers le panneau entier, ici `styles`.
4. `aria-activedescendant` pointe vers l’option active, ici `style-0`.
5. Avec ↓, le code déplace la référence vers `style-1` et met à jour les états des options. Avec Entrée, il valide la valeur dans le champ.

Une combobox annonce implicitement une listbox comme type de panneau. On peut donc omettre `aria-haspopup="listbox"`. Dans une option, éviter d’imbriquer un bouton de suppression ou un lien. Le modèle clavier de la listbox expose chaque option comme un choix unique. [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) et [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) dans le guide du W3C.

### 15.7 Deuxième exemple — la grille de Fotomate

Dans l’historique, « polaroid » possède deux actions. On peut reprendre cette recherche ou la supprimer. Voici un instantané simplifié après ↓ puis →.

```html
<input type="search" role="combobox"
       aria-label="Find a photographer"
       aria-autocomplete="list"
       aria-haspopup="grid"
       aria-expanded="true"
       aria-controls="search-grid-0"
       aria-activedescendant="search-grid-0-remove-0" />

<div id="search-grid-0" role="grid" aria-label="Search suggestions">
  <div role="row">
    <div role="gridcell" aria-selected="false">
      <button id="search-grid-0-value-0" type="button" tabindex="-1">
        polaroid
      </button>
    </div>
    <div role="gridcell" aria-selected="true">
      <button id="search-grid-0-remove-0" type="button" tabindex="-1"
              aria-label="Remove polaroid from search history">
        <svg aria-hidden="true" icon="cross"></svg>
      </button>
    </div>
  </div>
</div>
```

**Pourquoi les deux boutons ont-ils `tabindex="-1"` ?** Dans ce composant, Tab permet de passer au contrôle suivant hors de la grille. Les flèches permettent d’atteindre les actions dans la grille. Si on retire ces boutons de la tabulation, il faut impérativement programmer ce second parcours.

| Touche dans le champ éditable | Comportement de Fotomate |
|---|---|
| ↓ ou ↑ | Parcourir les suggestions, avec retour à l’autre extrémité de la liste |
| → sur une recherche de l’historique | Atteindre son bouton de suppression |
| ← depuis la suppression | Revenir au texte de la suggestion |
| Entrée sur le texte | Remplir le champ et fermer le panneau ou le dialogue |
| Entrée sur la suppression | Retirer la recherche de l’historique et garder le focus dans le champ |
| Saisie de texte | Filtrer les propositions et réinitialiser la cellule active |
| Échap | Fermer le panneau ou le dialogue |
| Tab | Continuer le parcours normal du clavier |

Ces interactions sont implémentées dans [SearchCombobox](../src/app/shared/components/search-engine/search-suggestions/search-combobox.ts). Le [template des suggestions](app/shared/components/search-engine/search-suggestions/search-suggestions.html) affiche les cellules. Le [composant](../src/app/shared/components/search-engine/search-suggestions/search-suggestions.ts) fait défiler la liste pour garder la cible active visible. [Guide W3C des grilles interactives](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)

Sous 800 px, le champ extérieur en lecture seule ouvre un dialogue. La combobox éditable se trouve **dans** ce dialogue. À partir de 800 px, c’est le champ extérieur qui pilote directement la grille.

### 15.8 Distinguer focus, sélection et survol

Pendant la navigation avec les flèches, trois informations existent simultanément.

- **Focus DOM** — `document.activeElement` reste le champ. Il reçoit les frappes.
- **Élément actif** — `aria-activedescendant` contient l’identifiant du bouton parcouru. Le lecteur d’écran peut annoncer ce bouton.
- **Valeur validée** — `query()` conserve la saisie jusqu’à la validation d’une suggestion.

Dans Fotomate, l’état `aria-selected` de la cellule suit l’action parcourue. Dans une grille où on sélectionne plusieurs photos, déplacer le focus ne devrait pas forcément modifier les photos sélectionnées. Focus et sélection ont des sens distincts.

Pour reproduire la surbrillance au clavier et au survol, on peut partager une règle CSS.

```css
[role="row"]:hover,
[role="row"]:has([aria-selected="true"]) {
  background-color: var(--color-brown-hover);
}

[aria-selected="true"] .remove {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
```

Pourquoi `.remove:focus-visible` seul ne marche-t-il pas ici ? Le bouton n’a pas reçu le focus DOM. Le contour suit donc la cellule active. Conserver en parallèle un indicateur sur le champ qui reçoit réellement le focus. Vérifier que la ligne active reste identifiable quand la souris survole une autre ligne.

### 15.9 Annoncer une modification sans déplacer le focus

Après une suppression, l’entrée disparaît. Pour confirmer l’action à une personne qui ne regarde pas l’écran, on peut prévoir une zone de statut. Voici une amélioration possible.

```html
<p role="status" class="sr-only">{{ feedback() }}</p>
```

```typescript
protected readonly feedback = signal('');

protected removeSuggestion(text: string) {
  this.search.removeFromHistory(text);
  this.feedback.set(text + ' removed from search history');
}
```

Garder la zone dans le DOM dès le départ, puis mettre son texte à jour. `role="status"` implique une annonce polie, comme `aria-live="polite"`. Le lecteur d’écran peut attendre une pause avant de lire le message. Éviter d’annoncer toute la grille à chaque frappe lorsque la combobox communique déjà les déplacements.

### 15.10 Travaux pratiques — vérifier le parcours sur Fotomate

1. Sur une fenêtre de plus de 800 px, atteindre le champ vide avec Tab. Vérifier que le focus est visible et que les suggestions s’affichent.
2. Appuyer sur ↓ puis → sur une entrée de l’historique. Vérifier que la ligne reste repérable et que le contour indique la suppression.
3. Appuyer sur ← puis Entrée. Le texte doit rejoindre le champ sans supprimer la recherche.
4. Vider le champ, puis appuyer sur Tab. Vérifier que le bouton de recherche par image est accessible. Dans Safari, comparer avec Option + Tab si nécessaire (section 14).
5. Sous 800 px, ouvrir le dialogue avec Entrée, parcourir les suggestions puis fermer avec Échap. Vérifier où revient le focus.
6. Refaire le parcours avec VoiceOver sur Mac. Écouter en particulier si l’on distingue le nom de la suggestion de l’action « Remove … from search history ».

Pour observer les changements sans quitter la page des yeux, exécuter ce code dans la console avant de revenir au champ.

```js
const inspectCombobox = event => {
  const field = event.target;
  if (!field.matches('input[role="combobox"]')) return;

  requestAnimationFrame(() => {
    const id = field.getAttribute('aria-activedescendant');
    console.log({
      focus: document.activeElement,
      ouvert: field.getAttribute('aria-expanded'),
      cible: id ? document.getElementById(id) : null,
      valeur: field.value
    });
  });
};

document.addEventListener('keyup', inspectCombobox);
```

Après le test, exécuter `document.removeEventListener('keyup', inspectCombobox)`. Si une cible est annoncée, son identifiant doit être unique et correspondre à un élément présent dans la grille. À la fermeture ou après filtrage, vérifier qu’aucune référence obsolète ne subsiste.

**Dernière vérification** — ouvrir l’arbre d’accessibilité de l’inspecteur et retrouver le rôle, le nom et les états de chaque contrôle. Un audit axe complète ce parcours. Il ne garantit ni que le nom choisi est compréhensible ni qu’une action de suppression est facile à trouver au clavier.
