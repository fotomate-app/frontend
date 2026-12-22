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
