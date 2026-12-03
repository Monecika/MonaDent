import { Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LucidePlus, LucideStethoscope } from '@lucide/angular';
import { VisitResponse } from '../../../../core/models/visit';
import { Container } from '../../../../components/container/container';
import { Button } from '../../../../components/custom-inputs/button/button';

@Component({
  selector: 'app-visits',
  imports: [Container, DatePipe, LucideStethoscope, Button, LucidePlus],
  templateUrl: './visits.html',
})
export class Visits {
  readonly visits = input<VisitResponse[]>([]);
  readonly isLoading = input(false);
  readonly errorMessage = input('');
  readonly create = output<void>();

  readonly sortedVisits = computed(() =>
    [...this.visits()].sort((a, b) => Date.parse(b.visitDate) - Date.parse(a.visitDate)),
  );

  visitStatusLabel(status: VisitResponse['status']): string {
    return status === 'IN_PROGRESS' ? 'In progress' : 'Completed';
  }
}
