import { Routes } from '@angular/router';

import { Layout } from './layout/layout/layout';
import { authGuard } from './core/authGuard';
import { roleGuard } from './core/roleGuard';
import { LoginComponent } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';
import { Appointments } from './pages/appointments/appointments';
import { Patients } from './pages/patients/patients';
import { AccountSettings } from './pages/account-settings/account-settings';
import { UserManagement } from './pages/user-management/user-management';
import { BranchManagement } from './pages/branch-management/branch-management';
import { PatientDetails } from './pages/patient-details/patient-details';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
  },

  {
    path: '',
    component: Layout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        component: Dashboard,
      },
      {
        path: 'appointments',
        component: Appointments,
      },
      {
        path: 'patients',
        component: Patients,
      },
      {
        path: 'account',
        component: AccountSettings,
      },
      {
        path: 'users',
        component: UserManagement,
        canActivate: [roleGuard('ADMIN', 'MANAGER')],
      },
      {
        path: 'branches',
        component: BranchManagement,
        canActivate: [roleGuard('ADMIN')],
      },
      {
        path: 'patients/:id',
        component: PatientDetails,
      },
    ],
  },

  {
    path: '**',
    redirectTo: '',
  },
];
