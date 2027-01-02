/** Contenus Aide & Support / Sécurité — partagés mobile (alignés avec le web). */

export const SUPPORT_CONTACT = {
  email: 'support@kliq.app',
  phoneDisplay: '+223 70 00 00 00',
  phoneTel: '+22370000000',
  whatsappDisplay: 'WhatsApp Support',
  /** Numéro placeholder WhatsApp (Bamako) — à remplacer en prod. */
  whatsappUrl: 'https://wa.me/22370000000',
  hours: 'Lun–Sam, 8h–18h (Bamako)',
} as const;

export type FaqItem = { q: string; a: string };
export type FaqCategory = { id: string; title: string; items: FaqItem[] };

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'compte',
    title: 'Compte',
    items: [
      {
        q: 'Comment créer un compte ?',
        a: 'Inscrivez-vous avec votre e-mail, confirmez-le, puis complétez votre profil (téléphone, ville, adresse). Vous pourrez ensuite publier ou accepter des missions.',
      },
      {
        q: 'Comment devenir prestataire ?',
        a: 'Depuis votre espace client, activez le profil prestataire, complétez le KYC (téléphone + pièce d’identité) et ajoutez un numéro Mobile Money pour recevoir vos gains.',
      },
      {
        q: 'Puis-je être client et prestataire ?',
        a: 'Oui. Vous pouvez changer d’espace depuis le menu profil. Un espace est principal, l’autre secondaire.',
      },
    ],
  },
  {
    id: 'missions',
    title: 'Missions',
    items: [
      {
        q: 'Comment publier une mission ?',
        a: 'Choisissez le type de service, décrivez le besoin, indiquez le lieu (adresse ou carte), le budget (min. 2 500 FCFA), puis payez via Mobile Money. La mission est publiée après confirmation.',
      },
      {
        q: 'Comment accepter une mission en tant que prestataire ?',
        a: 'Consultez les missions disponibles, candidatez avec un prix proposé, ou répondez à une sollicitation. Après acceptation, déposez la caution si demandée, puis démarrez avec preuves et suivi GPS si requis.',
      },
      {
        q: 'Comment suivre une mission en cours ?',
        a: 'Ouvrez la mission : chat, localisation et preuves y sont regroupés. Le suivi GPS s’affiche quand le prestataire a partagé sa position.',
      },
    ],
  },
  {
    id: 'paiements',
    title: 'Paiements & escrow',
    items: [
      {
        q: 'Comment sont protégés mes fonds ?',
        a: 'Le paiement du client est bloqué en escrow jusqu’à validation de la mission. Le prestataire peut devoir déposer une caution. Ne payez jamais en dehors de Kliq.',
      },
      {
        q: 'Quels moyens de paiement ?',
        a: 'Mobile Money Orange et Moov Money (FCFA). Le retrait des gains se fait vers le numéro enregistré dans votre profil.',
      },
      {
        q: 'Quand le prestataire est-il payé ?',
        a: 'Après validation par le client, ou automatiquement après le délai d’auto-validation si aucune action n’est prise.',
      },
    ],
  },
  {
    id: 'litiges',
    title: 'Litiges',
    items: [
      {
        q: 'Que faire en cas de problème ?',
        a: 'Ouvrez un litige depuis la mission concernée, joignez photos et messages. L’équipe Kliq examine les preuves et arbitre.',
      },
      {
        q: 'Dans quel délai ouvrir un litige ?',
        a: 'Dès que possible, idéalement dans les 48 heures après le problème signalé, pour conserver les preuves GPS et photos.',
      },
    ],
  },
];

export const DEMO_FAQ: FaqItem = {
  q: 'Paiement Mobile Money en mode démo',
  a: 'En environnement de démonstration uniquement, utilisez le code OTP 1234 pour confirmer paiements et retraits. Ce code ne fonctionne pas en production.',
};

export type GuideCard = {
  id: string;
  title: string;
  body: string;
  icon: 'add-circle-outline' | 'briefcase-outline' | 'card-outline' | 'alert-circle-outline';
};

export const HELP_GUIDES: GuideCard[] = [
  {
    id: 'publish',
    title: 'Publier une mission',
    body: 'Type de service → détails → lieu → budget → paiement Mobile Money.',
    icon: 'add-circle-outline',
  },
  {
    id: 'receive',
    title: 'Recevoir une mission',
    body: 'Parcourez les missions, candidatez ou acceptez une sollicitation, puis démarrez.',
    icon: 'briefcase-outline',
  },
  {
    id: 'pay',
    title: 'Payer ou recevoir',
    body: 'Les fonds restent bloqués jusqu’à validation. Les gains partent sur votre Mobile Money.',
    icon: 'card-outline',
  },
  {
    id: 'dispute',
    title: 'Ouvrir un litige',
    body: 'Depuis la mission : expliquez le problème et ajoutez vos preuves.',
    icon: 'alert-circle-outline',
  },
];

export const SECURITY_TIPS: string[] = [
  'Ne payez jamais en dehors de la plateforme — l’escrow protège client et prestataire.',
  'Vérifiez les preuves photo et le suivi GPS avant de valider une mission.',
  'Ne partagez jamais votre code OTP Mobile Money ni votre mot de passe.',
  'En cas de problème, ouvrez un litige depuis la mission dans les 48 h.',
  'Activez la double authentification (2FA) pour protéger votre compte.',
  'Complétez la vérification d’identité (KYC) pour débloquer toutes les fonctions.',
];

export const PRIVACY_SUMMARY =
  'Kliq traite vos données (compte, localisation de mission, preuves) pour fournir le service de délégation et sécuriser les paiements. Nous ne vendons pas vos données à des tiers.';

export const LEGAL_STUB_NOTICE =
  'Version provisoire — textes juridiques à finaliser avec un conseil avant mise en production.';

export const PRIVACY_BODY = `${PRIVACY_SUMMARY}

Données concernées : identité, contact, pièces KYC, positions GPS liées aux missions, messages et preuves d’exécution, historiques de paiement.

Conservation : le temps nécessaire au service, aux obligations légales et au règlement des litiges.

Vos droits : accès, rectification, suppression dans la limite de la loi applicable au Mali / UEMOA.

Contact privacy : ${SUPPORT_CONTACT.email}

${LEGAL_STUB_NOTICE}`;

export const TERMS_BODY = `Conditions générales d’utilisation (provisoires)

1. Kliq met en relation clients, prestataires et entreprises pour des missions payées en FCFA.
2. Les paiements transitent par escrow / Mobile Money ; les parties s’engagent à ne pas contourner la plateforme.
3. Les utilisateurs s’engagent à fournir des informations exactes et des preuves sincères.
4. Kliq peut suspendre un compte en cas de fraude, abus ou non-respect des règles.
5. Les litiges sont traités via le module intégré, puis par l’équipe support si besoin.

${LEGAL_STUB_NOTICE}`;

/* ── Paiement direct (PAYMENT_MODE=direct) ───────────────────────────────── */

const DIRECT_FAQ_OVERRIDES: Record<string, FaqCategory> = {
  missions: {
    id: 'missions',
    title: 'Missions',
    items: [
      {
        q: 'Comment publier une mission ?',
        a: 'Choisissez le type de service, décrivez le besoin, indiquez le lieu et le budget. La mission est publiée tout de suite, gratuitement : rien n’est payé à l’avance.',
      },
      {
        q: 'Comment accepter une mission en tant que prestataire ?',
        a: 'Consultez les missions disponibles, candidatez avec un prix proposé, ou répondez à une sollicitation. Une fois retenu, démarrez la mission (aucune caution). Sans abonnement, vous avez 5 candidatures gratuites par mois.',
      },
      {
        q: 'Comment suivre une mission en cours ?',
        a: 'Ouvrez la mission : chat, localisation et preuves y sont regroupés. Le suivi GPS s’affiche quand le prestataire a partagé sa position.',
      },
    ],
  },
  paiements: {
    id: 'paiements',
    title: 'Paiements',
    items: [
      {
        q: 'Comment se passe le paiement ?',
        a: 'Le client paie directement le prestataire, au prix convenu, une fois le travail terminé : espèces, Orange Money ou Moov Money. Il indique ensuite « J’ai payé » et le prestataire confirme « Paiement reçu ».',
      },
      {
        q: 'Kliq prend-il une commission ?',
        a: 'Non. Kliq ne touche pas à l’argent des missions. La plateforme se rémunère avec les abonnements (Prestataire Pro, Entreprise, Client régulier) et les mises en avant.',
      },
      {
        q: 'Le client ne me paie pas, que faire ?',
        a: 'Si le paiement n’est pas confirmé 72 h après la fin de la mission, signalez le client depuis la mission (« Signaler un impayé »). Après examen : avertissement, puis suspension, puis fermeture de son compte.',
      },
    ],
  },
  litiges: {
    id: 'litiges',
    title: 'Signalements & litiges',
    items: [
      {
        q: 'Que faire en cas de problème ?',
        a: 'Depuis la mission, utilisez « Signaler » (impayé, travail non fait, absence, comportement, fraude, faux profil) et joignez une preuve. L’équipe Kliq examine chaque signalement.',
      },
      {
        q: 'Quelles sont les sanctions ?',
        a: 'Pour la même personne : 1er signalement fondé = avertissement, 2e = suspension de 7 jours, 3e = fermeture du compte.',
      },
    ],
  },
};

export function faqCategoriesFor(direct: boolean): FaqCategory[] {
  if (!direct) return FAQ_CATEGORIES;
  return FAQ_CATEGORIES.map((c) => DIRECT_FAQ_OVERRIDES[c.id] || c);
}

export function helpGuidesFor(direct: boolean): GuideCard[] {
  if (!direct) return HELP_GUIDES;
  return HELP_GUIDES.map((g) => {
    if (g.id === 'publish') return { ...g, body: 'Type de service → détails → lieu → budget. Publication gratuite et immédiate.' };
    if (g.id === 'pay') return { ...g, body: 'Le client paie le prestataire directement à la fin, puis chacun le confirme dans la mission.' };
    if (g.id === 'dispute') return { ...g, title: 'Signaler un problème', body: 'Depuis la mission : « Signaler », choisissez le motif et ajoutez une preuve.' };
    return g;
  });
}

export const SECURITY_TIPS_DIRECT: string[] = [
  'Ne payez qu’une fois le travail terminé et vérifié, jamais à l’avance.',
  'Payez par Mobile Money quand c’est possible : vous gardez une trace du paiement.',
  'Choisissez de préférence un prestataire avec le badge « Vérifié » et de bons avis.',
  'Ne partagez jamais votre code secret Mobile Money ni votre mot de passe.',
  'En cas de problème, signalez la personne depuis la mission et joignez vos preuves.',
  'Activez la double authentification (2FA) pour protéger votre compte.',
];

export function securityTipsFor(direct: boolean): string[] {
  return direct ? SECURITY_TIPS_DIRECT : SECURITY_TIPS;
}

export const TERMS_BODY_DIRECT = `Conditions générales d’utilisation — paiement direct (provisoires)

1. Objet
Kliq est une plateforme de mise en relation entre clients, prestataires et entreprises au Mali. Le contrat de prestation est conclu directement entre le client et le prestataire (ou l’entreprise). Kliq n’est pas partie à ce contrat.

2. Comptes et vérification
Chaque utilisateur fournit des informations exactes et à jour. Un client doit vérifier son numéro de téléphone. Un prestataire ou une entreprise doit faire valider son identité (KYC) par Kliq avant d’exécuter des missions.

3. Publication et candidatures
La publication d’une mission est gratuite. Sans abonnement, un prestataire ou une entreprise dispose de 5 candidatures gratuites par mois. Pendant la période de lancement annoncée dans l’application, les candidatures sont illimitées.

4. Paiement des missions
Le client paie le prestataire directement, au prix convenu, une fois le travail terminé (espèces, Orange Money, Moov Money ou autre moyen convenu). Kliq ne reçoit, ne détient et ne reverse aucune somme liée aux missions et ne prélève aucune commission sur elles. Le client déclare le paiement dans la mission et le prestataire en confirme la réception. Kliq ne garantit pas le paiement et ne procède à aucun remboursement entre les parties.

5. Services payants de Kliq
Kliq propose des abonnements (Prestataire Pro, Entreprise, Client régulier) et des mises en avant de missions ou de profils. Leur prix et leur durée sont affichés avant le paiement, effectué par Mobile Money. Ils ne se renouvellent pas automatiquement. Une période payée n’est pas remboursable, sauf erreur technique imputable à Kliq.

6. Avis
Le client et le prestataire peuvent se noter après une mission terminée. Les avis sont publiés quand les deux parties ont noté, ou au bout de 7 jours. Ils doivent être sincères et porter sur la mission.

7. Signalements et sanctions
Chaque partie peut signaler l’autre depuis la mission. Kliq examine les signalements. Pour une même personne, un signalement jugé fondé entraîne : un avertissement la première fois, une suspension de 7 jours la deuxième, la fermeture du compte la troisième. En cas de fraude grave ou d’atteinte à la sécurité, Kliq peut suspendre ou fermer un compte immédiatement.

8. Litiges
Un désaccord sur une mission peut être soumis via le module de litiges. Kliq agit comme médiateur et statue sur l’issue de la mission (terminée ou annulée), sans mouvement d’argent.

9. Responsabilité
Kliq fournit l’outil de mise en relation, de suivi et de vérification. Il n’est pas responsable de l’exécution de la prestation, de sa qualité ni de son paiement, qui relèvent des parties.

10. Données personnelles
Le traitement des données est décrit dans la politique de confidentialité.

11. Modification
Kliq peut modifier ces conditions. Les utilisateurs sont informés avant l’entrée en vigueur des changements.

12. Droit applicable
Ces conditions sont soumises au droit malien.

${LEGAL_STUB_NOTICE}`;

export function termsBodyFor(direct: boolean): string {
  return direct ? TERMS_BODY_DIRECT : TERMS_BODY;
}
