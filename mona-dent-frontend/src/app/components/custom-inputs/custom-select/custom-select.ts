import { Component, effect, ElementRef, inject, OnInit } from '@angular/core';
import { LucideBuildingComplex, LucideChevronDown } from '@lucide/angular';
import { Loader } from '../../loader/loader';
import { BranchStore } from '../../../core/stores/branch-store';
import { Branch } from '../../../core/models/branch';
import { UserStore } from '../../../core/stores/user-store';

@Component({
  selector: 'app-custom-select',
  imports: [LucideBuildingComplex, LucideChevronDown, Loader],
  templateUrl: './custom-select.html',
  styleUrl: './custom-select.css',
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'isOpen = false',
  },
})
export class CustomSelect implements OnInit {
  readonly branchStore = inject(BranchStore);
  private readonly userStore = inject(UserStore);

  constructor(private readonly elementRef: ElementRef<HTMLElement>) {
    effect(() => {
      const userId = this.userStore.user()?.userId;
      if (userId) this.branchStore.loadBranches(userId);
    });
  }

  isOpen = false;

  ngOnInit(): void {
    this.userStore.loadUser();
  }

  selectSubsidiary(branch: Branch): void {
    this.branchStore.selectBranch(branch);
    this.isOpen = false;
  }

  openSubsidiary(): void {
    this.isOpen = !this.isOpen;
  }

  closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target;

    if (this.isOpen && target instanceof Node && !this.elementRef.nativeElement.contains(target)) {
      this.isOpen = false;
    }
  }
}
