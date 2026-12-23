## CSS Rules

### 1. Prefer `:host` for component-wide styles

When styling a custom Angular component, use `:host` to target the component's own HTML element. You can apply layout and styles to the entire component without adding a wrapper to its template.

**Avoid an extra layout wrapper**

```html
<div class="component-content-wrapper">
  <div class="content">...</div>
  <div class="actions">...</div>
</div>
```

```css
.component-content-wrapper {
  max-width: var(--page-max-width);
  margin-inline: auto;
}
```

**Prefer styling the host**

The component's host element already contains both `<div>` elements. Use `:host` to center the component and limit its width.

```html
<div class="content">...</div>
<div class="actions">...</div>
```

**Set `display: block` explicitly on `:host` by default.** Custom elements default to `inline`, so sizing constraints, centering with `margin-inline: auto`, and overflow clipping won’t work as expected. Flex and grid parents automatically blockify their items, but avoid relying on the parent for this behavior.

```css
:host {
  display: block;
  max-width: var(--page-max-width);
  margin-inline: auto;
}
```

Use `display: flex` or `display: grid` when the host needs that layout. 

**Note** — If the component view needs to carry component-wide attributes, classes, property bindings, or event listeners at the top level, put them inside the `host` object in the component's TypeScript file. 

See [rules 1 and 2 of the TypeScript guidelines]().

### 2. Stylesheet structure

**Between rules**

Place the `:host` rule at the top of the stylesheet. Leave **three blank lines** after its closing brace before the next rule.

Follow the template order. Leave **one blank line** between CSS rules by default. Leave **two blank lines** when moving to another major element at the top level of the component template, whether it’s a `header`, `section`, `div`, or `footer`.

**Inside a rule**

- Group related properties together with **no blank lines** within a group. For example, keep `position`, `inset`, and `z-index` together.
- Leave **one blank line** between property groups.
- Place nested rules after all property groups. Leave **one blank line** before the first nested rule and between consecutive nested rules.

```css
:host {
  display: block;
}



header {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;

  display: flex;
  align-items: center;

  img {
    width: 3rem;
  }

  button {
    margin-inline-start: auto;
  }
}

.title {
  font-size: 1.5rem;
}


main {
  padding: 1rem;
}
```

### 3. Use simple class names and `--` for modifiers

BEM (Block, Element, Modifier) is a CSS naming convention that describes how a UI component, its parts, and its variants relate to each other.

- **Block** — `card` represents a self-contained unit. Separate words with `-` in multi-word names.
- **Element** — `card__title` is part of the card.
- **Modifier** — `card--featured` is a variant of the card.

```html
<article class="card card--featured">
  <h2 class="card__title">New arrivals</h2>
</article>
```

```css
.card {
  padding: 1rem;
  border: 1px solid #ccc;
}

.card__title {
  margin: 0;
  font-size: 1.25rem;
}

.card--featured {
  border-color: royalblue;
}
```

In a global stylesheet, the `card__` prefix helps prevent a title rule from affecting unrelated titles. Angular's default view encapsulation scopes component styles to the component's own template. That makes the prefix redundant when the template already makes it clear which title the class refers to.

**In component styles, use only BEM's `--` modifier convention.** Choose short, descriptive class names. Keep the base class when applying a modifier and define only the styles that change in the modifier.

For the same card, replace `.card__title` with `.title` in the stylesheet and use the following markup.

```html
<article class="card card--featured">
  <h2 class="title">New arrivals</h2>
</article>
```

### 4. Avoid deep CSS nesting

Deep nesting can increase bundle size and make styles harder to override. When the build flattens nested CSS, it repeats parent selectors in each resulting rule. Angular's default emulated view encapsulation adds scoping attributes to those selectors. Each extra ancestor class also increases specificity.

**Depth 0 is ideal. Depth 1 is the maximum.** A top-level selector has depth 0. Each nested selector increases the depth by one.

```css
.gallery-item { /* Depth 0 — no nesting */
  position: relative;
  
  img { /* Depth 1 — maximum */
    object-fit: cover;
  }
}
```

Use the shortest selector that targets the intended elements. For example, if every `.gallery-item` in the component shares the same styles, target it directly.

```css
/* Avoid */
.gallery-wrapper {     /* Depth 0 */
  .gallery {           /* Depth 1 */
    .gallery-item {    /* Depth 2 — exceeds the limit */
      position: relative;
    }
  }
}

/* Prefer */
.gallery-item {
  position: relative;
}
```

Writing `.gallery-wrapper .gallery .gallery-item` on one line is equivalent to nesting `.gallery-item` inside `.gallery` inside `.gallery-wrapper`. Both forms compile to the same selector with the same specificity. To reduce the compiled CSS size, remove unnecessary ancestor selectors.

### 5. Define base colors in hex and use relative OKLCH for adjustments

Define palette variables in hex. Derive hover colors, tints, and gradient stops from those variables with `oklch(from …)`. Adjust lightness (`l`) for a lighter or darker shade, or reduce chroma (`c`) for a softer color. Keep hue (`h`) unchanged.

**Why OKLCH?** 

Its lightness channel tracks how light or dark a color looks more closely than HSL lightness does. Subtracting `0.12` from `l` tends to produce a more consistent darkening across different hues. Relative syntax also keeps each variation tied to its base color, so changing one hex value updates every shade derived from it.

```css
:root {
  --accent: #c1543e;
  --accent-tint: oklch(from var(--accent) calc(l + 0.2) calc(c * 0.5) h);
}
```

**How to use OKLCH?** 

For example, we can increase the contrast of a button with its surrounding surface on hover. 

To achieve that, we darken the background color on a lighter container and lightening it on a darker one. Check contrast in both states.

```css
button {
  background-color: 1px solid var(--color-smoke);

  &:hover {
    background-color: light-dark(
      oklch(from var(--color-smoke) calc(l - 0.12) c h),
      oklch(from var(--color-smoke) calc(l + 0.12) c h)
    );
  }
}
```

`light-dark()` follows the element’s `color-scheme`. For an inverted surface, choose the adjustment based on its actual background. For a translucent surface, check the content visible behind it.

**Subtle hover backgrounds**

Use `--color-blue-hover` and `--color-brown-hover` for a subtle tint on white or black backgrounds. Both variables use `light-dark()` to adjust the base color’s lightness while keeping its chroma and hue unchanged.

| Theme | OKLCH lightness change | Opacity |
| --- | ---: | ---: |
| Light | −0.08 | 10% |
| Dark | +0.12 | 14% |

The slightly higher opacity in dark mode helps the tint show up against black.

```css
button:hover {
  background-color: var(--color-blue-hover);
}

button.delete:hover {
  background-color: var(--color-brown-hover);
}
```

### 6. Keep reusable component defaults in `@layer components`

In `button.css`, keep the default styles for `fButton` in the `components` layer so callers can override them with Tailwind utilities or unlayered CSS in the parent component.

```css
@layer components {
  :host {
    border-radius: 9999px;
  }
}
```

```html
<button fButton class="rounded-none">Save</button>
```

The button has square corners because Tailwind places `utilities` after `components`. Moving the default radius outside the layer would give it priority over `rounded-none`. For normal declarations, unlayered CSS wins over layered CSS regardless of selector specificity.
