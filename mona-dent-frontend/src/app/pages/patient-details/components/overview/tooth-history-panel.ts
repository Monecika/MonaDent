import { Component, computed, effect, input, output, signal } from '@angular/core';
import { LucideChevronLeft, LucideChevronRight, LucideChevronsLeft, LucideChevronsRight } from '@lucide/angular';
import { Container } from '../../../../components/container/container';
import { LocalizedDatePipe } from '../../../../core/pipes/localized-date-pipe';
import { PatientToothHistoryResponse } from '../../../../core/models/patient-tooth';
import {
  historyEventDescriptionHtml,
  historyEventLabel,
  historyToothTypeLabel,
} from './tooth-history-presentation';

@Component({
  selector: 'app-tooth-history-panel',
  imports: [
    Container,
    LocalizedDatePipe,
    LucideChevronLeft,
    LucideChevronRight,
    LucideChevronsLeft,
    LucideChevronsRight,
  ],
  templateUrl: './tooth-history-panel.html',
})
export class ToothHistoryPanel {
  readonly history = input.required<PatientToothHistoryResponse[]>();
  readonly toothFilter = input<number | null>(null);
  readonly loading = input(false);
  readonly error = input('');
  readonly showAll = output<void>();

  readonly page = signal(0);
  readonly pageSize = 10;
  readonly filteredHistory = computed(() => {
    const selected = this.toothFilter();
    return [...this.history()]
      .filter((event) => selected === null || event.toothNumber === selected || event.previousToothNumber === selected)
      .sort((first, second) => (second.changedAt ?? '').localeCompare(first.changedAt ?? ''));
  });
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredHistory().length / this.pageSize)));
  readonly visibleHistory = computed(() => {
    const start = this.page() * this.pageSize;
    return this.filteredHistory().slice(start, start + this.pageSize);
  });

  readonly historyEventLabel = historyEventLabel;
  readonly historyEventDescriptionHtml = historyEventDescriptionHtml;
  readonly historyToothTypeLabel = historyToothTypeLabel;

  constructor() {
    effect(() => {
      this.history();
      this.toothFilter();
      this.page.set(0);
    });
  }

  firstPage(): void {
    this.page.set(0);
  }

  previousPage(): void {
    this.page.update((page) => Math.max(0, page - 1));
  }

  nextPage(): void {
    this.page.update((page) => Math.min(this.pageCount() - 1, page + 1));
  }

  lastPage(): void {
    this.page.set(this.pageCount() - 1);
  }
}
