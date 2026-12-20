import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../icon/icon';

@Component({
  imports: [Icon, FormsModule],
  selector: 'search-engine',
  styleUrl: './search-engine.css',
  templateUrl: './search-engine.html',
})
export class SearchEngine {
  inputText = signal('');

  emptyInput = computed(() => this.inputText() === '');

  clearInput = () => this.inputText.set('');
}
