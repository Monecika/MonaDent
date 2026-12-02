import { Component, inject, signal, viewChild } from '@angular/core';
import { Searchbar } from '../../components/custom-inputs/searchbar/searchbar';
import { UserDropdown } from '../user-dropdown/user-dropdown';
import { CustomSelect } from '../../components/custom-inputs/custom-select/custom-select';
import { Router } from '@angular/router';
import { UserStore } from '../../core/stores/user-store';

@Component({
  selector: 'app-navbar',
  imports: [Searchbar, UserDropdown, CustomSelect],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  private router = inject(Router);
  private readonly userStore = inject(UserStore);

  searchbar = viewChild(Searchbar);

  searchTerm = signal('');
  readonly user = this.userStore.user;
  readonly userLoadError = this.userStore.loadError;
  onSearch = async (input: string) => {
    const search = input.trim();

    const navigated = await this.router.navigate(['/patients'], {
      queryParams: {
        search: search || null,
      },
      replaceUrl: true,
    });

    if (navigated) {
      this.searchTerm.set(search);
      this.searchbar()?.clear();
    }
  };
}
