import { Component, HostListener, OnInit } from '@angular/core';
import { CurrencyLabelPipe } from '../../shared/pipes/currency-label.pipe';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import type { User } from '../../core/services/auth.service';
import {
  LandingService,
  LandingCategory,
  LandingEnterprise,
  LandingMission,
  LandingProvider,
  LandingStats,
} from '../../core/services/landing.service';
import { MarketService } from '../../core/services/market.service';
import { ProviderProfileDialogComponent } from './provider-profile-dialog/provider-profile-dialog.component';
import { ProvidersListDialogComponent } from './providers-list-dialog/providers-list-dialog.component';
import { EnterpriseProfileDialogComponent } from './enterprise-profile-dialog/enterprise-profile-dialog.component';
import { EnterprisesListDialogComponent } from './enterprises-list-dialog/enterprises-list-dialog.component';
import { AssignMissionDialogComponent } from './assign-mission-dialog/assign-mission-dialog.component';
import { ServiceCategoryDialogComponent } from './service-category-dialog/service-category-dialog.component';
import { mediaUrl } from '../../core/utils/media-url';
import { categoryVisual } from '../../core/utils/category-visual';
import { BrandMarkComponent } from '../../shared/components/brand/brand-mark.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    CurrencyLabelPipe,
    CommonModule,
    RouterModule,
    FormsModule,
    MatIconModule,
    MatDialogModule,
    BrandMarkComponent,
  ],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
})
export class LandingComponent implements OnInit {
  currentUser$: Observable<User | null>;
  loading = true;
  stats: LandingStats | null = null;
  categories: LandingCategory[] = [];
  missions: LandingMission[] = [];
  providers: LandingProvider[] = [];
  enterprises: LandingEnterprise[] = [];
  searchQuery = '';
  activeQuery = '';
  totalProviders = 0;
  totalEnterprises = 0;

  private readonly categoryColors = ['#0B1B3F', '#13254D', '#1849D6', '#2F6BFF'];
  private readonly providerGradients = [
    'linear-gradient(135deg, #13254D 0%, #0B1B3F 100%)',
    'linear-gradient(135deg, #2F6BFF 0%, #1849D6 100%)',
    'linear-gradient(135deg, #1D3466 0%, #0B1B3F 100%)',
    'linear-gradient(135deg, #4C7DFF 0%, #13254D 100%)',
  ];

  isScrolled = false;
  menuOpen = false;
  profileOpen = false;

  private readonly howStepsEscrow = [
    { title: 'Publiez ou trouvez une mission', text: 'Décrivez le besoin, le lieu et le budget, ou parcourez les missions déjà financées.' },
    { title: 'Le paiement est sécurisé', text: 'Le client paie via Mobile Money. Les fonds restent bloqués pendant l’intervention.' },
    { title: 'Validez, le prestataire est payé', text: 'Après les preuves et votre validation, le paiement est libéré en FCFA.' },
  ];

  private readonly clientBenefitsEscrow = [
    'Prestataires avec profil et identité contrôlés',
    'Paiement bloqué jusqu’à votre validation',
    'Suivi des étapes et des preuves de mission',
    'Litige encadré si quelque chose ne va pas',
  ];

  private readonly providerBenefitsEscrow = [
    'Des missions déjà financées avant de démarrer',
    'Une caution et des règles claires selon le service',
    'Un suivi qui protège votre intervention',
    'Un paiement versé après validation du client',
  ];

  private readonly escrowStepsEscrow = [
    { title: 'Le client finance', text: 'Le budget est payé à la publication de la mission.' },
    { title: 'Les fonds sont bloqués', text: 'L’argent reste en escrow, hors de portée des deux parties.' },
    { title: 'Le prestataire intervient', text: 'La mission avance avec suivi et preuves.' },
    { title: 'Le client valide', text: 'La validation libère le paiement, ou ouvre un litige.' },
    { title: 'Le prestataire est payé', text: 'Les fonds sont versés en FCFA après clôture.' },
  ];

  private readonly faqsEscrow = [
    { q: 'Quand le prestataire est-il payé ?', a: 'Après votre validation. Tant que la mission n’est pas validée, le paiement reste bloqué.' },
    { q: 'Comment se fait le paiement ?', a: 'Le client finance la mission via Mobile Money. Les fonds sont conservés en escrow jusqu’à la fin de l’intervention.' },
    { q: 'Les prestataires sont-ils vérifiés ?', a: 'L’identité est contrôlée avant qu’un prestataire puisse intervenir. La réputation vient ensuite des missions réalisées.' },
    { q: 'Que se passe-t-il en cas de litige ?', a: 'Les fonds restent gelés jusqu’à la décision. Rien n’est versé tant que le désaccord n’est pas tranché.' },
  ];

  /** Paiement direct (PAYMENT_MODE=direct) : client et prestataire se paient entre eux. */
  direct = false;

  private readonly howStepsDirect = [
    { title: 'Publiez ou trouvez une mission', text: 'Décrivez le besoin, le lieu et le budget. La publication est gratuite et immédiate.' },
    { title: 'Choisissez un prestataire vérifié', text: 'Identité contrôlée, avis des clients, badge « Vérifié » pour les plus fiables.' },
    { title: 'Payez-le directement', text: 'Une fois le travail fait, vous payez le prestataire en espèces ou par Mobile Money.' },
  ];

  private readonly clientBenefitsDirect = [
    'Prestataires avec identité contrôlée et badge « Vérifié »',
    'Rien à payer à l’avance : vous payez à la fin, directement',
    'Suivi des étapes et des preuves de mission',
    'Signalement et sanctions en cas de problème',
  ];

  private readonly providerBenefitsDirect = [
    'Aucune caution, aucune commission sur vos missions',
    'Payé directement par le client, sans attendre',
    'Avis et badge « Vérifié » pour gagner la confiance',
    'Signalement des clients qui ne paient pas',
  ];

  private readonly escrowStepsDirect = [
    { title: 'Le client publie', text: 'La mission est publiée gratuitement, sans paiement à l’avance.' },
    { title: 'Le prestataire est choisi', text: 'Profil vérifié, avis et badge aident à choisir.' },
    { title: 'Le prestataire intervient', text: 'La mission avance avec suivi et preuves.' },
    { title: 'Le client valide et paie', text: 'Il paie directement le prestataire, en espèces ou Mobile Money.' },
    { title: 'Chacun note l’autre', text: 'Les avis et les signalements protègent la communauté.' },
  ];

  private readonly faqsDirect = [
    { q: 'Quand le prestataire est-il payé ?', a: 'Directement par le client, une fois le travail terminé. Le client indique « J’ai payé » et le prestataire confirme.' },
    { q: 'Comment se fait le paiement ?', a: 'En espèces, Orange Money ou Moov Money, entre vous. BlockTask ne prend pas de commission sur la mission.' },
    { q: 'Les prestataires sont-ils vérifiés ?', a: 'L’identité est contrôlée avant qu’un prestataire puisse intervenir. Le badge « Vérifié » récompense ensuite les plus fiables.' },
    { q: 'Que se passe-t-il en cas de problème ?', a: 'Signalez la personne depuis la mission. Après examen : avertissement, puis suspension, puis fermeture du compte.' },
  ];

  get howSteps() { return this.direct ? this.howStepsDirect : this.howStepsEscrow; }
  get clientBenefits() { return this.direct ? this.clientBenefitsDirect : this.clientBenefitsEscrow; }
  get providerBenefits() { return this.direct ? this.providerBenefitsDirect : this.providerBenefitsEscrow; }
  get escrowSteps() { return this.direct ? this.escrowStepsDirect : this.escrowStepsEscrow; }
  get faqs() { return this.direct ? this.faqsDirect : this.faqsEscrow; }

  constructor(
    private market: MarketService,
    private authService: AuthService,
    private router: Router,
    private landingService: LandingService,
    private dialog: MatDialog,
  ) {
    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    this.market.isDirectPayment().subscribe((d) => (this.direct = d));
    this.loadLandingData();
  }

  catIcon(service: LandingCategory): string {
    return categoryVisual(service.name, service.slug).icon;
  }

  catImage(service: LandingCategory): string | undefined {
    return categoryVisual(service.name, service.slug).image || this.fallbackImage(service.name);
  }

  catBg(service: LandingCategory): string {
    return categoryVisual(service.name, service.slug).bg;
  }

  missionImage(mission: LandingMission): string | undefined {
    return categoryVisual(mission.category_name, mission.title).image || this.fallbackImage(mission.category_name || mission.title);
  }

  private fallbackImage(label: string): string | undefined {
    if (/transport|personne|moto|taxi/i.test(label)) return 'assets/images/landing/hero-mission.jpg';
    return undefined;
  }

  missionIcon(mission: LandingMission): string {
    return categoryVisual(mission.category_name, mission.title).icon;
  }

  missionBg(mission: LandingMission): string {
    return categoryVisual(mission.category_name, mission.title).bg;
  }

  loadLandingData(): void {
    this.loading = true;
    this.landingService.getLandingData(this.searchQuery).subscribe({
      next: (data) => {
        this.stats = data.stats;
        this.categories = data.categories;
        this.missions = data.featured_missions;
        this.providers = data.featured_providers;
        this.enterprises = (data.featured_enterprises || []).filter(e => this.getEnterpriseName(e));
        this.totalProviders = data.stats.total_providers;
        this.totalEnterprises = data.stats.total_enterprises;
        this.activeQuery = this.searchQuery.trim();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  onSearch(): void {
    this.loadLandingData();
    document.getElementById('missions')?.scrollIntoView({ behavior: 'smooth' });
  }

  searchByCategory(name: string): void {
    this.searchQuery = name;
    this.onSearch();
  }

  openServiceDetails(service: LandingCategory, index: number): void {
    this.dialog.open(ServiceCategoryDialogComponent, {
      data: {
        category: service,
        accent: this.getCategoryColor(index),
      },
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-service-dialog',
    });
  }

  scrollToSection(id: string, event?: Event): void {
    event?.preventDefault();
    this.closeNavDropdowns();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (typeof history !== 'undefined' && history.replaceState) {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
      }
    }
  }

  avatarUrl(path: string | null | undefined): string | null {
    return mediaUrl(path);
  }

  onAvatarImageError(holder: { profile_picture?: string | null }): void {
    holder.profile_picture = '';
  }

  getCategoryColor(index: number): string {
    return this.categoryColors[index % this.categoryColors.length];
  }

  getProviderGradient(index: number): string {
    return this.providerGradients[index % this.providerGradients.length];
  }

  getProviderName(provider: LandingProvider): string {
    const initial = provider.last_name ? ` ${provider.last_name.charAt(0)}.` : '';
    return `${provider.first_name}${initial}`.trim() || 'Prestataire';
  }

  getProviderInitial(provider: LandingProvider): string {
    return (provider.first_name?.charAt(0) || provider.last_name?.charAt(0) || 'P').toUpperCase();
  }

  getProviderRating(provider: LandingProvider): string {
    if (provider.avg_rating) {
      return provider.avg_rating.toFixed(1);
    }
    return (provider.reputation_score / 20).toFixed(1);
  }

  getProviderSkills(provider: LandingProvider): string {
    if (provider.skills?.length) {
      return provider.skills.slice(0, 3).map((skill) => skill.replace(/[_-]+/g, ' ')).join(', ');
    }
    return `Niveau ${provider.level}`;
  }

  /** Compétences affichées en pastilles (3 max), sinon le niveau. */
  getProviderSkillList(provider: LandingProvider): string[] {
    const skills = (provider.skills || [])
      .map((skill) => skill.replace(/[_-]+/g, ' ').trim())
      .filter(Boolean)
      .map((skill) => skill.charAt(0).toUpperCase() + skill.slice(1));
    return skills.slice(0, 3);
  }

  getEnterpriseName(ent: LandingEnterprise): string {
    return (ent.company_name || '').trim();
  }

  getEnterpriseCity(ent: LandingEnterprise): string {
    return (ent.city || '').trim() || 'Mali';
  }

  /** Complète la grille missions avec des catégories, sans inventer de tarifs. */
  get showcaseCategories(): LandingCategory[] {
    const taken = new Set(this.missions.map(m => (m.category_name || '').toLowerCase()));
    const room = Math.max(0, 6 - this.missions.length);
    return this.categories.filter(c => !taken.has(c.name.toLowerCase())).slice(0, room);
  }

  viewMission(mission: LandingMission): void {
    const user = this.authService.getCurrentUser();
    if (!user) {
      this.router.navigate(['/register']);
      return;
    }
    if (user.user_type === 'provider' || user.secondary_role === 'provider') {
      this.router.navigate(['/provider/missions', mission.id]);
      return;
    }
    this.router.navigate(['/client/missions/create']);
  }

  viewProviderProfile(provider: LandingProvider, index: number): void {
    this.dialog.open(ProviderProfileDialogComponent, {
      data: {
        provider,
        gradient: this.getProviderGradient(index),
      },
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-provider-dialog',
    });
  }

  openAllProviders(): void {
    this.dialog.open(ProvidersListDialogComponent, {
      data: { totalCount: this.totalProviders },
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-providers-list-dialog',
    });
  }

  viewEnterpriseProfile(ent: LandingEnterprise): void {
    this.dialog.open(EnterpriseProfileDialogComponent, {
      data: { enterprise: ent },
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-enterprise-dialog',
    });
  }

  assignToEnterprise(ent: LandingEnterprise): void {
    const user = this.authService.getCurrentUser();
    if (!user || (user.active_role || user.user_type) !== 'client') {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    this.dialog.open(AssignMissionDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      data: {
        enterprise: ent,
        enterpriseName: this.getEnterpriseName(ent),
      },
    });
  }

  openAllEnterprises(): void {
    this.dialog.open(EnterprisesListDialogComponent, {
      data: { totalCount: this.totalEnterprises },
      width: '640px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'landing-enterprises-list-dialog',
    });
  }

  goToMySpace(): void {
    this.authService.navigateAfterAuth();
  }

  logout(): void {
    this.authService.logout();
  }

  spaceOf(user: User): string {
    return user.active_role || user.user_type || 'client';
  }

  roleLabel(user: User): string {
    const role = this.spaceOf(user);
    const labels: Record<string, string> = {
      client: 'Client',
      provider: 'Prestataire',
      enterprise: 'Entreprise',
      admin: 'Admin',
    };
    return labels[role] || role;
  }

  toggleMenu(event: Event): void {
    event.stopPropagation();
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) this.profileOpen = false;
  }

  toggleProfile(event: Event): void {
    event.stopPropagation();
    this.profileOpen = !this.profileOpen;
    if (this.profileOpen) this.menuOpen = false;
  }

  closeNavDropdowns(): void {
    this.menuOpen = false;
    this.profileOpen = false;
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeNavDropdowns();
  }

  @HostListener('window:scroll', [])
  onWindowScroll() {
    this.isScrolled = window.scrollY > 12;
  }
}
