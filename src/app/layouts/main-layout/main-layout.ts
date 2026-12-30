import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { defaultState, NavBar, NavBarState } from '../../shared/components/nav-bar/nav-bar';

@Component({
  selector: 'main-layout',
  imports: [NavBar, RouterOutlet],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.css',
})
export class MainLayout {
  readonly navBarState = signal<NavBarState>(defaultState);
}
