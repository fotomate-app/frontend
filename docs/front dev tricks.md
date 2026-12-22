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

Auparavant, [index.html](../src/index.html) préchargeait deux fichiers WOFF2 et chargeait séparément [fonts.css](../public/fonts/fonts.css). Le préchargement lance le téléchargement. Seules les règles `@font-face` de la feuille séparée associaient ces fichiers aux noms utilisés par Tailwind. Même si les deux téléchargements réussissaient, une feuille CSS indisponible ou un caractère absent du fichier local pouvait donc entraîner l’utilisation d’une police de secours.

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
