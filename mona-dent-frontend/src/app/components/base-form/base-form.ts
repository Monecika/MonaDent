import { Component, input, output } from '@angular/core';
import { Popup } from '../popup/popup';
import { Button } from '../custom-inputs/button/button';

@Component({
  selector: 'app-base-form',
  imports: [Popup, Button],
  templateUrl: './base-form.html',
  styleUrl: './base-form.css',
})
export class BaseForm {
  formTitle = input<string>('');
  submitButton = input<string>('');
  submitDisabled = input<boolean>(false);
  formWidth = input<'compact' | 'wide'>('compact');

  close = output<void>();
  submit = output<void>();

  closeForm = () => {
    this.close.emit();
  };

  submitForm = (event: Event) => {
    event.preventDefault();
    this.submit.emit();
  };
}
