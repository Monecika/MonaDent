import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { LucideGlobe, LucidePencil, LucidePlus, LucideTrash } from '@lucide/angular';
import { Button } from '../../components/custom-inputs/button/button';
import { ConfirmationDialog } from '../../components/confirmation-dialog/confirmation-dialog';
import { Container } from '../../components/container/container';
import { PageHeader } from '../../components/page-header/page-header';
import { HttpErrorService } from '../../core/services/http-error-service';
import { IpAddressService } from '../../core/services/ip-address-service';
import { IpAddress } from '../../core/models/ip-address';

const IPV4_OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4_PATTERN = new RegExp(
  `^(?:(?:${IPV4_OCTET}\\.){3}${IPV4_OCTET}(?:/(?:3[0-2]|[12]?\\d))?|(?:${IPV4_OCTET}\\.){3}\\*)$`,
);

@Component({
  selector: 'app-ip-address-management',
  imports: [
    ReactiveFormsModule,
    Button,
    ConfirmationDialog,
    Container,
    PageHeader,
    LucideGlobe,
    LucidePencil,
    LucidePlus,
    LucideTrash,
  ],
  templateUrl: './ip-address-management.html',
})
export class IpAddressManagement implements OnInit {
  private readonly ipAddressService = inject(IpAddressService);
  private readonly httpErrorService = inject(HttpErrorService);
  private readonly formBuilder = inject(FormBuilder);

  readonly addresses = signal<IpAddress[]>([]);
  readonly isLoading = signal(true);
  readonly isSubmitting = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly addressToDelete = signal<IpAddress | null>(null);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    address: ['', [Validators.required, Validators.pattern(IPV4_PATTERN)]],
  });


  ngOnInit(): void {
    this.loadAddresses();
  }

  loadAddresses(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.ipAddressService
      .getAll()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (addresses) => this.addresses.set(addresses),
        error: (error) => {
          console.error(error);
          this.errorMessage.set(
            this.httpErrorService.message(
              error,
              "Adresele IP înregistrate nu s-au putut încărca.",
            ),
          );
        },
      });
  }

  saveAddress(): void {
    if (this.isSubmitting()) return;

    this.errorMessage.set('');
    this.successMessage.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.form.getRawValue();
    const editingId = this.editingId();
    const request = editingId
      ? this.ipAddressService.updateName(editingId, { name: formValue.name.trim() })
      : this.ipAddressService.create({
          name: formValue.name.trim(),
          address: formValue.address.trim(),
        });

    request
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.cancelEdit();
          this.successMessage.set(
            editingId ? 'Numele adresei IP a fost actualizat.' : 'Adresa IP a fost înregistrată.',
          );
          this.loadAddresses();
        },
        error: (error) => {
          console.error(error);
          this.errorMessage.set(
            this.httpErrorService.message(
              error,
              editingId ? 'Numele adresei IP nu a putut fi actualizat.' : 'Adresa IP nu a putut fi înregistrată.',
            ),
          );
        },
      });
  }

  editAddress(address: IpAddress): void {
    if (this.isSubmitting() || this.deletingId()) return;

    this.errorMessage.set('');
    this.successMessage.set('');
    this.editingId.set(address.id);
    this.form.controls.address.disable();
    this.form.setValue({ name: address.name, address: address.address });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.controls.address.enable();
    this.form.reset();
  }

  requestDelete(address: IpAddress): void {
    if (this.addresses().length <= 1 || this.deletingId() || this.isSubmitting() || this.editingId()) {
      return;
    }
    this.addressToDelete.set(address);
  }

  confirmDelete(): void {
    const address = this.addressToDelete();
    if (!address || this.deletingId()) return;

    this.addressToDelete.set(null);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.deletingId.set(address.id);
    this.ipAddressService
      .delete(address.id)
      .pipe(finalize(() => this.deletingId.set(null)))
      .subscribe({
        next: () => {
          this.addresses.update((addresses) => addresses.filter((item) => item.id !== address.id));
          this.successMessage.set("Adresa IP a fost eliminată.");
        },
        error: (error) => {
          console.error(error);
          this.errorMessage.set(
            this.httpErrorService.message(error, "Adresa IP nu a putut fi eliminată."),
          );
        },
      });
  }
}
