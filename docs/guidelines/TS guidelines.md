## TypeScript Rules

### 1. Binding dynamic attributes to the host element

Use the `host` object in `@Component` to set attributes on the component's host element. Use `'[attr.attribute-name]'` as the key and an Angular expression as the value. Angular updates the attribute when the expression changes and removes it when the expression returns `null`.

For example, the navbar exposes its current state through three data attributes.

```ts
@Component({
  selector: 'nav-bar',
  host: {
    '[attr.data-nav-type]': 'state().type',
    '[attr.data-nav-position]': 'state().position',
    '[attr.data-nav-hidden]': "state().isHidden ? '' : null",
  },
  templateUrl: './nav-bar.html',
})
export class NavBar {
  state = model<NavBarState>(DEFAULT_STATE);
}
```

When `state().type` is `'minimal'`, Angular sets `data-nav-type="minimal"` on the `<nav-bar>` element. The component stylesheet can target that state with `:host([data-nav-type='minimal'])`.

Keep these bindings in `host` and avoid the `@HostBinding` decorator.

### 2. Declaring event listeners on the host element

Use the `host` object in `@Component` to listen for events on the component's host element. Use `'(eventName)'` as the key and a handler call as the value. Pass `$event` when the handler needs the event object. Avoid the `@HostListener` decorator.

For example, the navbar tracks when the pointer enters or leaves the entire `<nav-bar>` element.

```ts
host: {
  '(mouseenter)': 'setHover()',
  '(mouseleave)': 'unsetHover()',
},
```

To listen for events on the document, prefix the event name with `document:` in the same `host` object. For example, the navbar uses `'(document:scroll)': 'closeOpenPopovers()'` to close open popovers when the document scrolls.

Keep listeners for individual controls in the template, such as a button's `(click)` binding.
