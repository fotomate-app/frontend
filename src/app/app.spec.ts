import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { routes } from './app.routes';
import { SmoothScrollService } from './services/smooth-scroll-service';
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

  it('should mount PhotoStack when navigating to Explore', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('photo-stack')).toBeNull();

    await TestBed.inject(Router).navigateByUrl('/explore');
    await fixture.whenStable();
    expect(compiled.querySelector('photo-stack img')).not.toBeNull();
  });
});
