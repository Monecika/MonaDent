import { Component, signal } from '@angular/core';
import { Aside } from '../aside/aside';
import { Navbar } from '../navbar/navbar';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Footer } from '../footer/footer';
import { LucideMenu, LucideX } from '@lucide/angular';

@Component({
  selector: 'app-layout',
  imports: [Aside, Navbar, RouterLink, RouterOutlet, Footer, LucideMenu, LucideX],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
})
export class Layout {
  readonly mobileNavOpen = signal(false);
}
