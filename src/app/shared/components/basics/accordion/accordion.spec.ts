import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Accordion } from './accordion';
import { AccordionItem } from './accordion-item';

@Component({
  imports: [Accordion, AccordionItem],
  template: `
    <accordion [multiple]="multiple()">
      <details fAccordionItem label="First" [(expanded)]="first">
        <p>Text</p>
        <button type="button">Action</button>
      </details>
      <details fAccordionItem [disabled]="disabled()" [(expanded)]="second">
        <span accordionLabel>Second</span>
        Text only
      </details>
    </accordion>
  `,
})
class TestAccordion {
  readonly multiple = signal(false);
  readonly disabled = signal(false);
  readonly first = signal(true);
  readonly second = signal(false);
}

afterEach(() => vi.unstubAllGlobals());

function setup() {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const fixture = TestBed.createComponent(TestAccordion);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const [first, second] = host.querySelectorAll('details');
  const [a, b] = host.querySelectorAll('summary');
  return { fixture, state: fixture.componentInstance, first, second, a, b };
}

it('syncs model changes and restores focus when a panel containing focus closes', () => {
  const { fixture, state, first, second, a } = setup();
  expect(first.open).toBe(true);
  first.querySelector('button')!.focus();
  state.second.set(true);
  fixture.detectChanges();
  expect(first.open).toBe(false);
  expect(state.first()).toBe(false);
  expect(second.open).toBe(true);
  expect(document.activeElement).toBe(a);
});

it('supports independent panels and prevents disabled summaries from toggling', () => {
  const { fixture, state, first, second, b } = setup();
  state.multiple.set(true);
  state.disabled.set(true);
  fixture.detectChanges();
  b.click();
  expect(second.open).toBe(false);
  state.disabled.set(false);
  fixture.detectChanges();
  b.click();
  expect(first.open).toBe(true);
  expect(second.open).toBe(true);
  expect(state.second()).toBe(true);
  b.click();
  expect(state.second()).toBe(false);
});

@Component({
  imports: [Accordion, AccordionItem],
  template: `
    <accordion [collapseDescendants]="cascade()">
      <details fAccordionItem label="Parent" [(expanded)]="parent">
        <accordion>
          <details fAccordionItem label="Child">
            <accordion>
              <details fAccordionItem label="Grandchild">Content</details>
            </accordion>
          </details>
        </accordion>
      </details>
    </accordion>
  `,
})
class NestedAccordion {
  readonly cascade = signal(false);
  readonly parent = signal(false);
}

it('preserves nested sections unless cascading closure is enabled on the parent group', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const fixture = TestBed.createComponent(NestedAccordion);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const [parent, child, grandchild] = host.querySelectorAll('summary');
  parent.click();
  child.click();
  grandchild.click();
  parent.click();
  expect(host.querySelectorAll('details[open]')).toHaveLength(2);

  fixture.componentInstance.cascade.set(true);
  parent.click();
  fixture.detectChanges();
  fixture.componentInstance.parent.set(false);
  fixture.detectChanges();
  expect(host.querySelectorAll('details[open]')).toHaveLength(0);
  parent.click();
  expect(host.querySelectorAll('details[open]')).toHaveLength(1);
});
