import { WheelTrace } from '../../shared/directives/wheel-trace';
import { WheelPanel } from './wheel-panel';
import { afterNextRender, Component, inject, isDevMode } from '@angular/core';
import { ExploreCard } from '../../shared/components/explore-card/explore-card';
import { ButtonDirective } from '../../shared/directives/button.directive';
import { defaultState, injectNavBarState } from '../../shared/components/nav-bar/nav-bar';
import { Icon } from '../../shared/components/icon/icon';
import { PhotographerService } from '../../webservices/photographer-service';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  providers: [WheelTrace],
  imports: [WheelPanel, Icon, ExploreCard, ButtonDirective],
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
      this.navBarState.set({
        ...defaultState,
        position: 'fixed',
        appearance: 'solid',
        backgroundColor: '',
      });
    });

    this.photographerService.getExplorePhotographers().subscribe();
  }
}
