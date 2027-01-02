export type SpaceRole = 'client' | 'provider' | 'enterprise' | 'admin';

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  exact?: boolean;
  /** Mots-clés supplémentaires pour la palette de commandes. */
  keywords?: string;
  /** Masqué en paiement direct (PAYMENT_MODE=direct) : paiement plateforme, caution, escrow. */
  escrowOnly?: boolean;
  /** Visible seulement en paiement direct (abonnements, mises en avant). */
  directOnly?: boolean;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export interface SpaceConfig {
  role: SpaceRole;
  label: string;
  /** Personnalité de l'espace, affichée sous le nom de l'utilisateur. */
  tagline: string;
  icon: string;
  primaryAction?: { label: string; path: string; icon: string };
  groups: NavGroup[];
}

export const SPACES: Record<SpaceRole, SpaceConfig> = {
  client: {
    role: 'client',
    label: 'Client',
    tagline: 'Marketplace',
    icon: 'storefront',
    primaryAction: { label: 'Nouvelle mission', path: '/client/missions/create', icon: 'add' },
    groups: [
      {
        items: [
          { path: '/client/dashboard', label: 'Accueil', icon: 'space_dashboard', keywords: 'tableau de bord' },
        ],
      },
      {
        label: 'Missions',
        items: [
          { path: '/client/explore', label: 'Explorer le catalogue', icon: 'storefront', keywords: 'services prix fixe commander' },
          { path: '/client/missions', label: 'Mes missions', icon: 'inventory_2', exact: true },
          { path: '/client/missions/create', label: 'Publier une mission', icon: 'add_circle_outline', keywords: 'nouvelle créer' },
          { path: '/client/negotiations', label: 'Négociations', icon: 'handshake', keywords: 'offre prix contre-proposition' },
          { path: '/client/tracking', label: 'Suivi en direct', icon: 'near_me', keywords: 'gps carte' },
        ],
      },
      {
        label: 'Prestataires',
        items: [
          { path: '/client/providers', label: 'Trouver un prestataire', icon: 'person_search', keywords: 'attribuer assigner' },
          { path: '/client/solicitations', label: 'Sollicitations envoyées', icon: 'send' },
        ],
      },
      {
        label: 'Argent',
        items: [
          { path: '/client/payments', label: 'Paiements & escrow', icon: 'account_balance_wallet', keywords: 'remboursement transaction', escrowOnly: true },
          { path: '/client/disputes', label: 'Litiges', icon: 'gavel' },
          { path: '/client/reports', label: 'Signalements', icon: 'flag', keywords: 'signaler sanction' },
          { path: '/client/subscription', label: 'Client régulier', icon: 'star', keywords: 'abonnement conseiller bilan', directOnly: true },
          { path: '/client/prices', label: 'Tarifs indicatifs', icon: 'sell', keywords: 'prix combien coût', directOnly: true },
        ],
      },
      {
        label: 'Compte',
        items: [
          { path: '/client/profile', label: 'Profil', icon: 'person_outline', keywords: 'paramètres sécurité' },
        ],
      },
    ],
  },

  provider: {
    role: 'provider',
    label: 'Prestataire',
    tagline: 'Espace pro',
    icon: 'handyman',
    primaryAction: { label: 'Trouver une mission', path: '/provider/missions/available', icon: 'search' },
    groups: [
      {
        items: [
          { path: '/provider/dashboard', label: 'Accueil', icon: 'space_dashboard', keywords: 'tableau de bord' },
        ],
      },
      {
        label: 'Travail',
        items: [
          { path: '/provider/catalog', label: 'Mon catalogue', icon: 'storefront', keywords: 'services tarifs prix fixe' },
          { path: '/provider/missions/available', label: 'Missions disponibles', icon: 'travel_explore' },
          { path: '/provider/missions', label: 'Mes missions', icon: 'inventory_2', exact: true },
          { path: '/provider/negotiations', label: 'Négociations', icon: 'handshake', keywords: 'offre prix contre-proposition' },
          { path: '/provider/missions/solicitations', label: 'Sollicitations', icon: 'move_to_inbox' },
          { path: '/provider/tracking', label: 'Suivi GPS', icon: 'near_me', keywords: 'position carte' },
        ],
      },
      {
        label: 'Revenus & confiance',
        items: [
          { path: '/provider/earnings', label: 'Revenus', icon: 'payments', keywords: 'argent paiement' },
          { path: '/provider/deposit', label: 'Caution', icon: 'shield', keywords: 'dépôt garantie', escrowOnly: true },
          { path: '/provider/reputation', label: 'Réputation', icon: 'workspace_premium', keywords: 'avis note' },
          { path: '/provider/disputes', label: 'Litiges', icon: 'gavel' },
          { path: '/provider/reports', label: 'Signalements', icon: 'flag', keywords: 'signaler impayé sanction' },
          { path: '/provider/subscription', label: 'Abonnement Pro', icon: 'star', keywords: 'quota mise en avant boost', directOnly: true },
          { path: '/provider/prices', label: 'Tarifs indicatifs', icon: 'sell', keywords: 'prix combien coût', directOnly: true },
        ],
      },
      {
        label: 'Réseau',
        items: [
          { path: '/provider/enterprises', label: 'Mes entreprises', icon: 'apartment' },
          { path: '/provider/appels', label: 'Appels à candidature', icon: 'campaign' },
          { path: '/provider/invitations', label: 'Invitations', icon: 'mail_outline' },
        ],
      },
      {
        label: 'Compte',
        items: [
          { path: '/provider/profile', label: 'Profil professionnel', icon: 'badge', keywords: 'compétences portfolio' },
        ],
      },
    ],
  },

  enterprise: {
    role: 'enterprise',
    label: 'Entreprise',
    tagline: 'Business',
    icon: 'apartment',
    primaryAction: { label: 'Publier une mission', path: '/enterprise/missions/create', icon: 'add' },
    groups: [
      {
        items: [
          { path: '/enterprise/dashboard', label: 'Vue d\'ensemble', icon: 'space_dashboard', keywords: 'tableau de bord' },
          { path: '/enterprise/analytics', label: 'Rapports', icon: 'insights', keywords: 'analytics statistiques' },
        ],
      },
      {
        label: 'Opérations',
        items: [
          { path: '/enterprise/missions', label: 'Missions', icon: 'inventory_2', exact: true },
          { path: '/enterprise/missions/available', label: 'Marché des missions', icon: 'travel_explore', keywords: 'disponibles' },
          { path: '/enterprise/catalog', label: 'Catalogue collectif', icon: 'storefront', keywords: 'services tarifs' },
          { path: '/enterprise/providers', label: 'Attribuer une mission', icon: 'person_search' },
          { path: '/enterprise/solicitations', label: 'Sollicitations reçues', icon: 'move_to_inbox', exact: true },
          { path: '/enterprise/solicitations/sent', label: 'Sollicitations envoyées', icon: 'send' },
          { path: '/enterprise/tracking', label: 'Interventions en direct', icon: 'near_me', keywords: 'gps carte suivi' },
        ],
      },
      {
        label: 'Équipe',
        items: [
          { path: '/enterprise/employees', label: 'Collaborateurs', icon: 'group', keywords: 'employés' },
          { path: '/enterprise/teams', label: 'Équipes', icon: 'groups' },
          { path: '/enterprise/appels', label: 'Recrutement', icon: 'campaign', keywords: 'appels candidature' },
          { path: '/enterprise/invitations', label: 'Invitations', icon: 'mail_outline' },
        ],
      },
      {
        label: 'Finance',
        items: [
          { path: '/enterprise/finances', label: 'Trésorerie', icon: 'account_balance', keywords: 'finances' },
          { path: '/enterprise/payments', label: 'Paiements & escrow', icon: 'account_balance_wallet', escrowOnly: true },
          { path: '/enterprise/payroll', label: 'Rémunérations', icon: 'request_quote', keywords: 'salaires paie commissions' },
          { path: '/enterprise/deposit', label: 'Caution', icon: 'shield', escrowOnly: true },
          { path: '/enterprise/disputes', label: 'Litiges', icon: 'gavel' },
          { path: '/enterprise/reports', label: 'Signalements', icon: 'flag', keywords: 'signaler sanction' },
          { path: '/enterprise/subscription', label: 'Abonnement', icon: 'star', keywords: 'quota mise en avant boost', directOnly: true },
        ],
      },
      {
        label: 'Organisation',
        items: [
          { path: '/enterprise/profile', label: 'Profil de l\'entreprise', icon: 'business_center', keywords: 'paramètres' },
        ],
      },
    ],
  },

  admin: {
    role: 'admin',
    label: 'Administration',
    tagline: 'Console',
    icon: 'admin_panel_settings',
    groups: [
      {
        items: [
          { path: '/admin/dashboard', label: 'Vue d\'ensemble', icon: 'space_dashboard', keywords: 'tableau de bord' },
          { path: '/admin/analytics', label: 'Statistiques', icon: 'insights', keywords: 'analytics' },
        ],
      },
      {
        label: 'Utilisateurs',
        items: [
          { path: '/admin/users', label: 'Comptes', icon: 'group', keywords: 'utilisateurs prestataires clients' },
          { path: '/admin/kyc', label: 'Vérifications KYC', icon: 'verified_user' },
          { path: '/admin/enterprises', label: 'Entreprises', icon: 'apartment' },
        ],
      },
      {
        label: 'Activité',
        items: [
          { path: '/admin/missions', label: 'Missions', icon: 'inventory_2' },
          { path: '/admin/disputes', label: 'Litiges', icon: 'gavel', keywords: 'preuves arbitrage' },
          { path: '/admin/reports', label: 'Signalements', icon: 'flag', keywords: 'sanction suspension bannissement' },
        ],
      },
      {
        label: 'Finance',
        items: [
          { path: '/admin/finance', label: 'Cautions & ledger', icon: 'receipt_long', keywords: 'caution contestation commission registre', escrowOnly: true },
          { path: '/admin/blockchain', label: 'Escrow & transactions', icon: 'account_balance_wallet', keywords: 'blockchain cautions journal', escrowOnly: true },
        ],
      },
      {
        label: 'Plateforme',
        items: [
          { path: '/admin/categories', label: 'Catégories', icon: 'category' },
          { path: '/admin/data', label: 'Base de données', icon: 'storage', keywords: 'admin django tables crud données modèles' },
          { path: '/admin/settings', label: 'Paramètres', icon: 'tune' },
          { path: '/admin/profile', label: 'Mon profil', icon: 'person_outline' },
        ],
      },
    ],
  },
};

export function spaceFromUrl(url: string): SpaceRole | null {
  const path = (url || '').split(/[?#]/)[0];
  if (path.startsWith('/client')) return 'client';
  if (path.startsWith('/provider')) return 'provider';
  if (path.startsWith('/enterprise')) return 'enterprise';
  if (path.startsWith('/admin')) return 'admin';
  return null;
}

/** Entrée de navigation correspondant le mieux à l'URL (préfixe le plus long). */
export function findNavItem(role: SpaceRole, url: string): NavItem | null {
  const path = (url || '').split(/[?#]/)[0].replace(/\/+$/, '');
  let best: NavItem | null = null;
  for (const group of SPACES[role].groups) {
    for (const item of group.items) {
      const matches = path === item.path || path.startsWith(item.path + '/');
      if (matches && (!best || item.path.length > best.path.length)) {
        best = item;
      }
    }
  }
  return best;
}

/** Espace sans les entrées liées au paiement plateforme quand le paiement est direct. */
export function spaceForPaymentMode(space: SpaceConfig, directPayment: boolean): SpaceConfig {
  return {
    ...space,
    groups: space.groups
      .map((g) => ({
        ...g,
        items: g.items.filter((i) => (directPayment ? !i.escrowOnly : !i.directOnly)),
      }))
      .filter((g) => g.items.length > 0),
  };
}
