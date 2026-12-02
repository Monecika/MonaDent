import { Component, OnInit, computed, inject, input, output } from '@angular/core';
import {
  LucideBuildingComplex,
  LucideCalendarDays,
  LucideIcon,
  LucideLayoutDashboard,
  LucideShieldCheck,
  LucideSettings,
  LucideUsersRound,
} from '@lucide/angular';
import { NgComponentOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UserRole } from '../../core/models/user';
import { UserStore } from '../../core/stores/user-store';

interface Page {
  icon: LucideIcon;
  title: string;
  route: string;
  roles?: UserRole[];
}

interface AsideBar {
  section: string;
  pages: Page[];
}

@Component({
  selector: 'app-aside',
  imports: [NgComponentOutlet, RouterLinkActive, RouterLink],
  templateUrl: './aside.html',
  styleUrl: './aside.css',
})
export class Aside implements OnInit {
  readonly mobileOpen = input(false);
  readonly navigationSelected = output<void>();
  private readonly userStore = inject(UserStore);
  readonly role = computed<UserRole | null>(() => this.userStore.user()?.role ?? null);

  readonly asideBar: AsideBar[] = [
    {
      section: 'SPAȚIU DE LUCRU',
      pages: [
        {
          icon: LucideLayoutDashboard,
          title: 'Panou de control',
          route: '/',
        },
        {
          icon: LucideCalendarDays,
          title: 'Programări',
          route: '/appointments',
        },
        {
          icon: LucideUsersRound,
          title: 'Pacienți',
          route: '/patients',
        },
      ],
    },
    {
      section: 'CONT',
      pages: [
        {
          icon: LucideSettings,
          title: 'Setări cont',
          route: '/account',
        },
        {
          icon: LucideShieldCheck,
          title: 'Gestionare utilizatori',
          route: '/users',
          roles: ['ADMIN', 'MANAGER'],
        },
        {
          icon: LucideBuildingComplex,
          title: 'Gestionare filiale',
          route: '/branches',
          roles: ['ADMIN'],
        },
        {
          icon: LucideBuildingComplex,
          title: 'Gestionare organizație',
          route: '/organization',
          roles: ['ADMIN'],
        },
        {
          icon: LucideShieldCheck,
          title: 'Listă de acces IP',
          route: '/ip-addresses',
          roles: ['ADMIN'],
        },
      ],
    },
  ];

  ngOnInit(): void {
    this.userStore.loadUser();
  }

  canViewPage(page: Page): boolean {
    const role = this.role();
    return !page.roles || (role !== null && page.roles.includes(role));
  }
}
