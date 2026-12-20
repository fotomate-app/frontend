import { Component, inject, signal } from '@angular/core';

import { defaultState, NavBar, NavBarState } from './shared/components/nav-bar/nav-bar';
import { RouterOutlet } from '@angular/router';
import { SmoothScrollService } from './services/smooth-scroll-service';

@Component({
  imports: [NavBar, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  navBarState = signal<NavBarState>(defaultState);

  constructor() {
    inject(SmoothScrollService);
  }
}
