import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  imports: [],
  templateUrl: './page-header.html',
})
export class PageHeader {
  page = input.required<string>();
  title = input.required<string>();
  note = input.required<string>();
}
