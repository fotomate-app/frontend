import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Button } from './button';

@Component({
  imports: [Button],
  template: `
    <button fButton [raised]="true">Save</button>
    <a fButton href="/public" [raised]="raised()">Home</a>
  `,
})
class ButtonHost {
  readonly raised = signal(false);
}

it('reflects raised as a presence attribute on buttons and links', () => {
  const fixture = TestBed.createComponent(ButtonHost);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  expect(host.querySelector('button')!.getAttribute('data-raised')).toBe('');
  const link = host.querySelector('a')!;
  expect(link.hasAttribute('data-raised')).toBe(false);
  fixture.componentInstance.raised.set(true);
  fixture.detectChanges();
  expect(link.getAttribute('data-raised')).toBe('');
  fixture.componentInstance.raised.set(false);
  fixture.detectChanges();
  expect(link.hasAttribute('data-raised')).toBe(false);
});
