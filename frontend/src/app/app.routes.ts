import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { RoleGuard } from './core/guards/role.guard';
import { ProfileCompleteGuard } from './core/guards/profile-complete.guard';

export const routes: Routes = [
  // Public routes
  {
    path: '',
    loadComponent: () => import('./features/landing/landing.component').then(m => m.LandingComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent)
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./features/auth/verify-email/verify-email.component').then(m => m.VerifyEmailComponent)
  },
  {
    path: 'wallet-connect',
    loadComponent: () => import('./features/auth/wallet-connect/wallet-connect.component').then(m => m.WalletConnectComponent)
  },
  {
    path: 'help',
    loadComponent: () => import('./features/help/help.component').then(m => m.HelpComponent)
  },
  {
    path: 'security',
    loadComponent: () => import('./features/help/security.component').then(m => m.SecurityComponent)
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/help/legal-page.component').then(m => m.LegalPageComponent),
    data: { legal: 'privacy' },
  },
  {
    // Adresse publique à déclarer dans la fiche Google Play (suppression de compte).
    path: 'supprimer-mon-compte',
    loadComponent: () => import('./features/help/delete-account.component').then(m => m.DeleteAccountComponent)
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/help/legal-page.component').then(m => m.LegalPageComponent),
    data: { legal: 'terms' },
  },
  {
    path: 'providers/:id',
    loadComponent: () => import('./features/providers/provider-public-profile/provider-public-profile.component').then(m => m.ProviderPublicProfileComponent)
  },
  
  // Client routes
  {
    path: 'client',
    canActivate: [AuthGuard, RoleGuard],
    canActivateChild: [ProfileCompleteGuard],
    data: { roles: ['client'] },
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/client/dashboard/dashboard.component').then(m => m.ClientDashboardComponent)
      },
      {
        path: 'subscription',
        loadComponent: () => import('./features/subscription/subscription.component').then(m => m.SubscriptionComponent)
      },
      {
        path: 'explore',
        loadComponent: () => import('./features/client/explore/explore.component').then(m => m.ClientExploreComponent)
      },
      {
        path: 'negotiations',
        loadComponent: () => import('./features/shared-negotiations/negotiations.component').then(m => m.NegotiationsComponent)
      },
      {
        path: 'missions/:id/offers',
        loadComponent: () => import('./features/client/offers/mission-offers.component').then(m => m.MissionOffersComponent)
      },
      {
        path: 'missions',
        loadComponent: () => import('./features/client/missions/missions.component').then(m => m.ClientMissionsComponent)
      },
      {
        path: 'missions/create',
        loadComponent: () => import('./features/client/missions/create-mission/create-mission.component').then(m => m.CreateMissionComponent)
      },
      {
        path: 'providers',
        loadComponent: () => import('./features/client/providers/assign-provider.component').then(m => m.ClientAssignProviderComponent)
      },
      {
        path: 'solicitations',
        loadComponent: () => import('./features/client/solicitations/sent-solicitations.component').then(m => m.ClientSentSolicitationsComponent)
      },
      {
        path: 'missions/:id',
        loadComponent: () => import('./features/client/missions/mission-detail/mission-detail.component').then(m => m.MissionDetailComponent)
      },
      {
        path: 'tracking',
        loadComponent: () => import('./features/client/tracking/tracking.component').then(m => m.ClientTrackingComponent)
      },
      {
        path: 'payments',
        loadComponent: () => import('./features/client/payments/payments.component').then(m => m.ClientPaymentsComponent)
      },
      {
        path: 'disputes',
        loadComponent: () => import('./features/client/disputes/disputes.component').then(m => m.ClientDisputesComponent)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/my-reports.component').then(m => m.MyReportsComponent)
      },
      {
        path: 'prices',
        loadComponent: () => import('./features/kliq/price-guide.component').then(m => m.PriceGuideComponent)
      },
      {
        path: 'receipt/:id',
        loadComponent: () => import('./features/kliq/receipt.component').then(m => m.ReceiptComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/client/profile/profile.component').then(m => m.ClientProfileComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  
  // Provider routes
  {
    path: 'provider',
    canActivate: [AuthGuard, RoleGuard],
    canActivateChild: [ProfileCompleteGuard],
    data: { roles: ['provider'] },
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/provider/dashboard/dashboard.component').then(m => m.ProviderDashboardComponent)
      },
      {
        path: 'catalog',
        loadComponent: () => import('./features/provider/catalog/catalog.component').then(m => m.ProviderCatalogComponent)
      },
      {
        path: 'negotiations',
        loadComponent: () => import('./features/shared-negotiations/negotiations.component').then(m => m.NegotiationsComponent)
      },
      {
        path: 'missions/:id/offer',
        loadComponent: () => import('./features/provider/offers/submit-offer.component').then(m => m.SubmitOfferComponent)
      },
      {
        path: 'enterprises',
        loadComponent: () => import('./features/provider/enterprises/enterprises.component').then(m => m.ProviderEnterprisesComponent)
      },
      {
        path: 'enterprises/:id',
        loadComponent: () => import('./features/provider/enterprises/enterprise-detail.component').then(m => m.ProviderEnterpriseDetailComponent)
      },
      {
        path: 'enterprises/:id/salaires',
        loadComponent: () => import('./features/provider/enterprises/enterprise-payroll.component').then(m => m.ProviderEnterprisePayrollComponent)
      },
      {
        path: 'invitations',
        loadComponent: () => import('./features/provider/invitations/invitations.component').then(m => m.ProviderInvitationsComponent)
      },
      {
        path: 'appels',
        loadComponent: () => import('./features/provider/appels/appels.component').then(m => m.ProviderAppelsComponent)
      },
      {
        path: 'missions/available',
        loadComponent: () => import('./features/provider/missions/available-missions/available-missions.component').then(m => m.AvailableMissionsComponent)
      },
      {
        path: 'missions/solicitations',
        loadComponent: () => import('./features/provider/missions/solicitations/solicitations.component').then(m => m.ProviderSolicitationsComponent)
      },
      {
        path: 'missions/solicitations/:id',
        loadComponent: () => import('./features/solicitations/solicitation-detail/solicitation-detail.component').then(m => m.SolicitationDetailComponent),
        data: { scope: 'provider' },
      },
      {
        path: 'missions/:id',
        loadComponent: () => import('./features/provider/missions/mission-detail/mission-detail.component').then(m => m.ProviderMissionDetailComponent)
      },
      {
        path: 'missions',
        loadComponent: () => import('./features/provider/missions/missions.component').then(m => m.ProviderMissionsComponent)
      },
      {
        path: 'earnings',
        loadComponent: () => import('./features/provider/earnings/earnings.component').then(m => m.ProviderEarningsComponent)
      },
      {
        path: 'reputation',
        loadComponent: () => import('./features/provider/reputation/reputation.component').then(m => m.ProviderReputationComponent)
      },
      {
        path: 'deposit',
        loadComponent: () => import('./features/provider/deposit/deposit.component').then(m => m.ProviderDepositComponent)
      },
      {
        path: 'tracking',
        loadComponent: () => import('./features/provider/tracking/tracking.component').then(m => m.ProviderTrackingComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/provider/profile/profile.component').then(m => m.ProviderProfileComponent)
      },
      {
        path: 'disputes',
        loadComponent: () => import('./features/client/disputes/disputes.component').then(m => m.ClientDisputesComponent)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/my-reports.component').then(m => m.MyReportsComponent)
      },
      {
        path: 'prices',
        loadComponent: () => import('./features/kliq/price-guide.component').then(m => m.PriceGuideComponent)
      },
      {
        path: 'receipt/:id',
        loadComponent: () => import('./features/kliq/receipt.component').then(m => m.ReceiptComponent)
      },
      {
        path: 'subscription',
        loadComponent: () => import('./features/subscription/subscription.component').then(m => m.SubscriptionComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  
  // Enterprise routes
  {
    path: 'enterprise',
    canActivate: [AuthGuard, RoleGuard],
    canActivateChild: [ProfileCompleteGuard],
    data: { roles: ['enterprise'] },
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/enterprise/dashboard/dashboard.component').then(m => m.EnterpriseDashboardComponent)
      },
      {
        path: 'employees',
        loadComponent: () => import('./features/enterprise/employees/employees.component').then(m => m.EnterpriseEmployeesComponent)
      },
      {
        path: 'teams',
        loadComponent: () => import('./features/enterprise/teams/teams.component').then(m => m.EnterpriseTeamsComponent)
      },
      {
        path: 'invitations',
        loadComponent: () => import('./features/enterprise/invitations/invitations.component').then(m => m.EnterpriseInvitationsComponent)
      },
      {
        path: 'appels',
        loadComponent: () => import('./features/enterprise/appels/appels.component').then(m => m.EnterpriseAppelsComponent)
      },
      {
        path: 'missions',
        loadComponent: () => import('./features/enterprise/missions/missions.component').then(m => m.EnterpriseMissionsComponent)
      },
      {
        path: 'missions/available',
        loadComponent: () => import('./features/provider/missions/available-missions/available-missions.component').then(m => m.AvailableMissionsComponent),
        data: { enterpriseContext: true },
      },
      {
        path: 'missions/available/:id',
        loadComponent: () => import('./features/provider/missions/mission-detail/mission-detail.component').then(m => m.ProviderMissionDetailComponent),
        data: { enterpriseContext: true, enterpriseScope: 'available' },
      },
      {
        path: 'missions/received/:id/deposit',
        loadComponent: () => import('./features/enterprise/missions/mission-deposit/mission-deposit.component').then(m => m.EnterpriseMissionDepositComponent),
      },
      {
        path: 'missions/received/:id',
        loadComponent: () => import('./features/provider/missions/mission-detail/mission-detail.component').then(m => m.ProviderMissionDetailComponent),
        data: { enterpriseContext: true, enterpriseScope: 'received' },
      },
      {
        path: 'solicitations',
        loadComponent: () => import('./features/enterprise/solicitations/solicitations.component').then(m => m.EnterpriseSolicitationsComponent)
      },
      {
        path: 'solicitations/sent',
        loadComponent: () => import('./features/client/solicitations/sent-solicitations.component').then(m => m.ClientSentSolicitationsComponent),
        data: { enterpriseContext: true },
      },
      {
        path: 'solicitations/:id',
        loadComponent: () => import('./features/solicitations/solicitation-detail/solicitation-detail.component').then(m => m.SolicitationDetailComponent),
        data: { scope: 'enterprise' },
      },
      {
        path: 'missions/create',
        loadComponent: () => import('./features/client/missions/create-mission/create-mission.component').then(m => m.CreateMissionComponent)
      },
      {
        path: 'providers',
        loadComponent: () => import('./features/client/providers/assign-provider.component').then(m => m.ClientAssignProviderComponent),
        data: { enterpriseContext: true },
      },
      {
        path: 'payments',
        loadComponent: () => import('./features/client/payments/payments.component').then(m => m.ClientPaymentsComponent),
      },
      {
        path: 'deposit',
        loadComponent: () => import('./features/enterprise/deposit/deposit.component').then(m => m.EnterpriseDepositComponent),
      },
      {
        path: 'missions/:id',
        loadComponent: () => import('./features/client/missions/mission-detail/mission-detail.component').then(m => m.MissionDetailComponent),
        data: { enterpriseContext: true },
      },
      {
        path: 'tracking',
        loadComponent: () => import('./features/enterprise/tracking/tracking.component').then(m => m.EnterpriseTrackingComponent)
      },
      {
        path: 'analytics',
        loadComponent: () => import('./features/enterprise/analytics/analytics.component').then(m => m.EnterpriseAnalyticsComponent)
      },
      {
        path: 'catalog',
        loadComponent: () => import('./features/provider/catalog/catalog.component').then(m => m.ProviderCatalogComponent),
        data: { enterpriseContext: true },
      },
      {
        path: 'finances',
        loadComponent: () => import('./features/enterprise/finances/finances.component').then(m => m.EnterpriseFinancesComponent)
      },
      {
        path: 'payroll',
        loadComponent: () => import('./features/enterprise/payroll/payroll.component').then(m => m.EnterprisePayrollComponent)
      },
      {
        path: 'payroll/:employeeId',
        loadComponent: () => import('./features/enterprise/payroll/payroll-employee.component').then(m => m.EnterprisePayrollEmployeeComponent)
      },
      {
        path: 'disputes',
        loadComponent: () => import('./features/enterprise/disputes/disputes.component').then(m => m.EnterpriseDisputesComponent)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/my-reports.component').then(m => m.MyReportsComponent)
      },
      {
        path: 'prices',
        loadComponent: () => import('./features/kliq/price-guide.component').then(m => m.PriceGuideComponent)
      },
      {
        path: 'receipt/:id',
        loadComponent: () => import('./features/kliq/receipt.component').then(m => m.ReceiptComponent)
      },
      {
        path: 'subscription',
        loadComponent: () => import('./features/subscription/subscription.component').then(m => m.SubscriptionComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/enterprise/profile/profile.component').then(m => m.EnterpriseProfileComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  
  // Admin routes
  {
    path: 'admin',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['admin'] },
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/admin/dashboard/dashboard.component').then(m => m.AdminDashboardComponent)
      },
      {
        path: 'users',
        loadComponent: () => import('./features/admin/users/users.component').then(m => m.AdminUsersComponent)
      },
      {
        path: 'missions',
        loadComponent: () => import('./features/admin/missions/missions.component').then(m => m.AdminMissionsComponent)
      },
      {
        path: 'enterprises',
        loadComponent: () => import('./features/admin/enterprises/enterprises.component').then(m => m.AdminEnterprisesComponent)
      },
      {
        path: 'enterprises/:id',
        loadComponent: () => import('./features/admin/enterprises/enterprise-detail.component').then(m => m.AdminEnterpriseDetailComponent)
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/admin/categories/categories.component').then(m => m.AdminCategoriesComponent)
      },
      {
        path: 'disputes',
        loadComponent: () => import('./features/admin/disputes/disputes.component').then(m => m.AdminDisputesComponent)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/admin/reports/admin-reports.component').then(m => m.AdminReportsComponent)
      },
      {
        path: 'disputes/:id',
        loadComponent: () => import('./features/admin/disputes/dispute-detail.component').then(m => m.AdminDisputeDetailComponent)
      },
      {
        path: 'kyc',
        loadComponent: () => import('./features/admin/kyc/kyc.component').then(m => m.AdminKycComponent)
      },
      {
        path: 'analytics',
        loadComponent: () => import('./features/admin/analytics/analytics.component').then(m => m.AdminAnalyticsComponent)
      },
      {
        path: 'finance',
        loadComponent: () => import('./features/admin/finance/finance.component').then(m => m.AdminFinanceComponent)
      },
      {
        path: 'blockchain',
        loadComponent: () => import('./features/admin/blockchain/blockchain.component').then(m => m.AdminBlockchainComponent)
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/admin/settings/settings.component').then(m => m.AdminSettingsComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/admin/profile/profile.component').then(m => m.AdminProfileComponent)
      },
      // Base de données : miroir générique de l'admin Django (toutes les tables)
      {
        path: 'data',
        loadComponent: () => import('./features/admin/data/data-home.component').then(m => m.AdminDataHomeComponent)
      },
      {
        path: 'data/:app/:model',
        loadComponent: () => import('./features/admin/data/model-list.component').then(m => m.AdminModelListComponent)
      },
      {
        path: 'data/:app/:model/:pk',
        loadComponent: () => import('./features/admin/data/model-form.component').then(m => m.AdminModelFormComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  
  // 404
  { path: '**', redirectTo: '' }
];
