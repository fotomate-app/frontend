import { filter, firstValueFrom } from 'rxjs';
import { PhotographerService } from './webservices/photographer-service';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { routes } from './app.routes';
import { SmoothScrollService } from './services/smooth-scroll-service';
import { defaultState } from './shared/components/nav-bar/nav-bar';
import { App } from './app';

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: { create: () => ({ kill: vi.fn() }) },
}));

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), { provide: SmoothScrollService, useValue: {} }],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('removes the backdrop when the navigation popover closes', async () => {
    const fixture = TestBed.createComponent(App);
    const host = fixture.nativeElement as HTMLElement;
    const state = fixture.componentInstance.navBarState;
    await fixture.whenStable();
    expect(host.querySelector('.nav-popover-backdrop')).toBeNull();

    state.update(value => ({ ...value, hasOpenPopover: true }));
    await fixture.whenStable();
    expect(host.querySelectorAll('.nav-popover-backdrop')).toHaveLength(1);

    state.update(value => ({ ...value, hasOpenPopover: false }));
    await fixture.whenStable();
    expect(host.querySelector('.nav-popover-backdrop')).toBeNull();
  });

  it('resets the navbar when returning from Explore to Home', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const state = fixture.componentInstance.navBarState;
    await fixture.whenStable();
    await router.navigateByUrl('/explore');
    await fixture.whenStable();
    state.update(value => ({ ...value, isHidden: true, isHovered: true }));

    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(state()).toEqual(defaultState);
  });

  it('should mount PhotoStack when navigating to Explore', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('photo-stack')).toBeNull();

    await TestBed.inject(Router).navigateByUrl('/explore');
    await firstValueFrom(TestBed.inject(PhotographerService).photographers$.pipe(
      filter(photographers => photographers.length > 0),
    ));
    await fixture.whenStable();
    expect(compiled.querySelector('photo-stack img')).not.toBeNull();
  });
});
