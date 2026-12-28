import { WheelTrace } from '../../shared/directives/wheel-trace';
import { WheelPanel } from './wheel-panel';
import { afterNextRender, Component, inject, isDevMode } from '@angular/core';
import { ExploreCard } from '../../shared/components/explore-card/explore-card';
import { Button } from '../../shared/components/button/button';
import { injectNavBarState, setDefaultNavBar } from '../../shared/components/nav-bar/nav-bar';
import { SpriteSvgIcon } from '../../shared/components/sprite-svg-icon/sprite-svg-icon';
import { PhotographerService } from '../../webservices/photographer-service';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  providers: [WheelTrace],
  imports: [WheelPanel, SpriteSvgIcon, ExploreCard, Button],
  selector: 'app-explore',
  styleUrl: './explore.css',
  templateUrl: './explore.html',
})
export class Explore {
  protected readonly trace = inject(WheelTrace);
  private readonly navBarState = injectNavBarState();
  private readonly photographerService = inject(PhotographerService);

  readonly photographers = toSignal(this.photographerService.photographers$, { requireSync: true });

  constructor() {
    afterNextRender(() => {
      if (isDevMode()) {
        this.trace.enabled.set(new URLSearchParams(location.search).has('wheelDebug'));
      }
      setDefaultNavBar(this.navBarState, { position: 'fixed' });
    });

    this.photographerService.getExplorePhotographers().subscribe();
  }
}
