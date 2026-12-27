import { Ionicons } from '@expo/vector-icons';

/**
 * Navigation de l'application mobile, par rôle.
 * Ces listes alimentaient la barre latérale ; elles servent maintenant
 * à la barre d'onglets du bas et aux tuiles de la page Profil.
 */
export type IconName = keyof typeof Ionicons.glyphMap;

export interface NavItem {
  label: string;
  href: string;
  match: string;
  icon: IconName;
  exact?: boolean;
  /** Masqué en paiement direct (PAYMENT_MODE=direct) : paiement plateforme, caution, escrow. */
  escrowOnly?: boolean;
  /** Visible seulement en paiement direct : abonnements et mises en avant. */
  directOnly?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const CLIENT_SECTIONS: NavSection[] = [
  {
    title: 'Accueil',
    items: [
      { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
    ],
  },
  {
    title: 'Missions',
    items: [
      { label: 'Mes missions', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
      { label: 'Créer une mission', href: '/create-mission', match: '/create-mission', icon: 'add-circle-outline' },
      { label: 'Attribuer un prestataire', href: '/providers', match: '/providers', icon: 'person-add-outline' },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { label: 'Catalogue services', href: '/explore', match: '/explore', icon: 'storefront-outline' },
      { label: 'Négociations', href: '/negotiations', match: '/negotiations', icon: 'swap-horizontal-outline' },
      { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
    ],
  },
  {
    title: 'Suivi & argent',
    items: [
      { label: 'Suivi en temps réel', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
      { label: 'Paiements', href: '/payments', match: '/payments', icon: 'card-outline', escrowOnly: true },
      { label: 'Abonnement', href: '/subscription', match: '/subscription', icon: 'star-outline', directOnly: true },
      { label: 'Tarifs indicatifs', href: '/prices', match: '/prices', icon: 'pricetags-outline', directOnly: true },
      { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

export const PROVIDER_SECTIONS: NavSection[] = [
  {
    title: 'Accueil',
    items: [
      { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
    ],
  },
  {
    title: 'Missions',
    items: [
      { label: 'Missions assignées', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
      { label: 'Missions disponibles', href: '/(tabs)/available', match: '/available', icon: 'search-outline' },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { label: 'Mon catalogue', href: '/catalog', match: '/catalog', icon: 'storefront-outline' },
      { label: 'Négociations', href: '/negotiations', match: '/negotiations', icon: 'swap-horizontal-outline' },
      { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
    ],
  },
  {
    title: 'Emploi & réseau',
    items: [
      { label: 'Mes entreprises', href: '/my-enterprises', match: '/my-enterprises', icon: 'business-outline' },
      { label: 'Appels à candidature', href: '/appels', match: '/appels', icon: 'megaphone-outline' },
      { label: 'Invitations', href: '/invitations', match: '/invitations', icon: 'mail-open-outline' },
    ],
  },
  {
    title: 'Terrain & gains',
    items: [
      { label: 'Suivi GPS', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
      { label: 'Mes revenus', href: '/earnings', match: '/earnings', icon: 'cash-outline' },
      { label: 'Réputation', href: '/reputation', match: '/reputation', icon: 'star-outline' },
      { label: 'Caution', href: '/deposit', match: '/deposit', icon: 'shield-checkmark-outline', escrowOnly: true },
      { label: 'Abonnement Pro', href: '/subscription', match: '/subscription', icon: 'star-outline', directOnly: true },
      { label: 'Tarifs indicatifs', href: '/prices', match: '/prices', icon: 'pricetags-outline', directOnly: true },
      { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

export const ENTERPRISE_SECTIONS: NavSection[] = [
  {
    title: 'Accueil',
    items: [
      { label: 'Tableau de bord', href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
    ],
  },
  {
    title: 'Missions',
    items: [
      { label: 'Missions', href: '/(tabs)/missions', match: '/missions', icon: 'briefcase-outline' },
      { label: 'Catalogue services', href: '/explore', match: '/explore', icon: 'storefront-outline' },
      { label: 'Négociations', href: '/negotiations', match: '/negotiations', icon: 'swap-horizontal-outline' },
      { label: 'Sollicitations', href: '/solicitations', match: '/solicitations', icon: 'paper-plane-outline' },
      { label: 'Attribuer un prestataire', href: '/providers', match: '/providers', icon: 'person-add-outline' },
    ],
  },
  {
    title: 'Organisation',
    items: [
      { label: 'Employés', href: '/employees', match: '/employees', icon: 'people-outline' },
      { label: 'Équipes', href: '/teams', match: '/teams', icon: 'git-network-outline' },
      { label: 'Affectations', href: '/assignments', match: '/assignments', icon: 'clipboard-outline' },
      { label: 'Appels à candidature', href: '/enterprise-appels', match: '/enterprise-appels', icon: 'megaphone-outline' },
      { label: 'Invitations', href: '/enterprise-invitations', match: '/enterprise-invitations', icon: 'mail-open-outline' },
    ],
  },
  {
    title: 'Ops & finance',
    items: [
      { label: 'Suivi en temps réel', href: '/tracking', match: '/tracking', icon: 'navigate-outline' },
      { label: 'Finances', href: '/finances', match: '/finances', icon: 'wallet-outline' },
      { label: 'Salaires', href: '/payroll', match: '/payroll', icon: 'cash-outline' },
      { label: 'Analytics', href: '/analytics', match: '/analytics', icon: 'bar-chart-outline' },
      { label: 'Caution', href: '/deposit', match: '/deposit', icon: 'shield-checkmark-outline', escrowOnly: true },
      { label: 'Paiements', href: '/payments', match: '/payments', icon: 'card-outline', escrowOnly: true },
      { label: 'Litiges', href: '/disputes', match: '/disputes', icon: 'alert-circle-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon entreprise', href: '/enterprise-profile', match: '/enterprise-profile', icon: 'business-outline' },
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

export const ADMIN_SECTIONS: NavSection[] = [
  {
    title: 'Pilotage',
    items: [
      { label: "Vue d'ensemble", href: '/(tabs)', match: '/', icon: 'grid-outline', exact: true },
      { label: 'Statistiques', href: '/admin/analytics', match: '/admin/analytics', icon: 'stats-chart-outline' },
    ],
  },
  {
    title: 'Utilisateurs',
    items: [
      { label: 'Comptes', href: '/admin/users', match: '/admin/users', icon: 'people-outline' },
      { label: 'Vérifications KYC', href: '/admin/kyc', match: '/admin/kyc', icon: 'shield-checkmark-outline' },
      { label: 'Entreprises', href: '/admin/enterprises', match: '/admin/enterprises', icon: 'business-outline' },
    ],
  },
  {
    title: 'Activité',
    items: [
      { label: 'Missions', href: '/admin/missions', match: '/admin/missions', icon: 'briefcase-outline' },
      { label: 'Litiges', href: '/admin/disputes', match: '/admin/disputes', icon: 'hammer-outline' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { label: 'Cautions & registre', href: '/admin/finance', match: '/admin/finance', icon: 'receipt-outline', escrowOnly: true },
      { label: 'Escrow & transactions', href: '/admin/escrow', match: '/admin/escrow', icon: 'wallet-outline', escrowOnly: true },
    ],
  },
  {
    title: 'Plateforme',
    items: [
      { label: 'Catégories', href: '/admin/categories', match: '/admin/categories', icon: 'pricetags-outline' },
      { label: 'Base de données', href: '/admin/data', match: '/admin/data', icon: 'server-outline' },
      { label: 'Paramètres', href: '/admin/settings', match: '/admin/settings', icon: 'options-outline' },
    ],
  },
  {
    title: 'Compte',
    items: [
      { label: 'Mon profil', href: '/(tabs)/profile', match: '/profile', icon: 'person-circle-outline' },
      { label: 'Aide & Support', href: '/help', match: '/help', icon: 'help-circle-outline' },
      { label: 'Sécurité & confidentialité', href: '/security', match: '/security', icon: 'shield-checkmark-outline' },
    ],
  },
];

/** Sections du rôle, filtrées selon le mode de paiement (séquestre ou direct). */
export function sectionsFor(role: string | null | undefined, directPayment: boolean): NavSection[] {
  const base =
    role === 'admin'
      ? ADMIN_SECTIONS
      : role === 'provider'
        ? PROVIDER_SECTIONS
        : role === 'enterprise'
          ? ENTERPRISE_SECTIONS
          : CLIENT_SECTIONS;
  return base
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => (directPayment ? !item.escrowOnly : !item.directOnly)),
    }))
    .filter((section) => section.items.length > 0);
}
