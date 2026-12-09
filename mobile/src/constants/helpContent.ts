/** Contenus Aide & Support / Sécurité — partagés mobile (alignés avec le web). */

export const SUPPORT_CONTACT = {
  email: 'support@blocktask.ml',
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
        a: 'Depuis votre espace client, activez le profil prestataire, complétez le KYC (pièce d’identité + NINA) et ajoutez un numéro Mobile Money pour recevoir vos gains.',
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
        a: 'Le paiement du client est bloqué en escrow jusqu’à validation de la mission. Le prestataire peut devoir déposer une caution. Ne payez jamais en dehors de BlockTask.',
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
        a: 'Ouvrez un litige depuis la mission concernée, joignez photos et messages. L’équipe BlockTask examine les preuves et arbitre.',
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
  'BlockTask traite vos données (compte, localisation de mission, preuves) pour fournir le service de délégation et sécuriser les paiements. Nous ne vendons pas vos données à des tiers.';

export const LEGAL_STUB_NOTICE =
  'Version provisoire — textes juridiques à finaliser avec un conseil avant mise en production.';

export const PRIVACY_BODY = `${PRIVACY_SUMMARY}

Données concernées : identité, contact, pièces KYC, positions GPS liées aux missions, messages et preuves d’exécution, historiques de paiement.

Conservation : le temps nécessaire au service, aux obligations légales et au règlement des litiges.

Vos droits : accès, rectification, suppression dans la limite de la loi applicable au Mali / UEMOA.

Contact privacy : ${SUPPORT_CONTACT.email}

${LEGAL_STUB_NOTICE}`;

export const TERMS_BODY = `Conditions générales d’utilisation (provisoires)

1. BlockTask met en relation clients, prestataires et entreprises pour des missions payées en FCFA.
2. Les paiements transitent par escrow / Mobile Money ; les parties s’engagent à ne pas contourner la plateforme.
3. Les utilisateurs s’engagent à fournir des informations exactes et des preuves sincères.
4. BlockTask peut suspendre un compte en cas de fraude, abus ou non-respect des règles.
5. Les litiges sont traités via le module intégré, puis par l’équipe support si besoin.

${LEGAL_STUB_NOTICE}`;
