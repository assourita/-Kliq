// Parcours navigateur du mode paiement direct. Voir README.md.
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:4200';
const MISSION = process.argv[2];
require('fs').mkdirSync('./captures', { recursive: true });
const out = [];
async function login(page, email) {
  await page.goto(BASE + '/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'Demo12345!');
  await page.click('button[type=submit]');
  await page.waitForTimeout(3500);
}
async function shot(page, name) { await page.screenshot({ path: `./captures/${name}.png`, fullPage: false }); }
async function text(page) { return (await page.innerText('body')).replace(/\s+/g, ' '); }
function check(label, cond) { out.push(`${cond ? 'OK ' : 'KO '} ${label}`); }
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const mk = async () => { const c = await browser.newContext({ viewport: { width: 1360, height: 900 } }); const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e))); return p; };

  // Accueil
  let page = await mk();
  await page.goto(BASE + '/'); await page.waitForTimeout(3000);
  let t = await text(page);
  check('Accueil : texte paiement direct', t.includes('Vous payez le prestataire directement'));
  check('Accueil : plus de "Paiement en escrow"', !t.includes('Paiement en escrow'));
  await shot(page, '01-accueil');
  await page.goto(BASE + '/terms'); await page.waitForTimeout(2000);
  t = await text(page);
  check('CGU paiement direct', t.includes('paiement direct'));

  // Client
  await login(page, 'awa@demo.ml');
  check('Client connecté (url=' + page.url() + ')', !page.url().includes('/login'));
  t = await text(page);
  check('Tableau de bord client sans "Fonds bloqués en escrow"', !t.includes('Fonds bloqués en escrow'));
  await shot(page, '02-client-tableau-de-bord');
  await page.goto(BASE + '/client/missions/create'); await page.waitForTimeout(3000);
  t = await text(page);
  check('Création : bouton "Publier la mission" ou pas d\'étape Paiement', !/Étape.*Paiement/.test(t));
  await shot(page, '03-client-creation');
  await page.goto(BASE + '/client/missions/' + MISSION); await page.waitForTimeout(3500);
  t = await text(page);
  check('Fiche mission client : carte "J’ai payé"', t.includes('J’ai payé le prestataire'));
  check('Fiche mission client : bouton Signaler', t.includes('Signaler le prestataire'));
  await shot(page, '04-client-mission');

  // Prestataire
  page = await mk();
  await login(page, 'moussa@demo.ml');
  t = await text(page);
  check('Prestataire connecté', !page.url().includes('/login'));
  check('Tableau de bord prestataire sans bannière caution', !t.includes('Aucune caution disponible'));
  await shot(page, '05-prestataire-tableau-de-bord');
  await page.goto(BASE + '/provider/missions/' + MISSION); await page.waitForTimeout(3500);
  t = await text(page);
  check('Fiche mission prestataire : "Signaler un impayé"', t.includes('Signaler un impayé'));
  await page.getByText('Signaler un impayé ou le client').click(); await page.waitForTimeout(1000);
  await page.locator('mat-select').last().click(); await page.waitForTimeout(500);
  await page.getByRole('option', { name: 'Client qui ne paie pas' }).click();
  await page.fill('textarea', 'Travail terminé et validé il y a trois jours, toujours pas payé malgré mes appels.');
  await shot(page, '06-prestataire-signalement');
  await page.getByText('Envoyer le signalement').click(); await page.waitForTimeout(2000);
  t = await text(page);
  check('Signalement envoyé', t.includes('Signalement envoyé'));
  await page.goto(BASE + '/provider/subscription'); await page.waitForTimeout(3000);
  t = await text(page);
  check('Page Abonnement : quota affiché', t.includes('/ 5 gratuites') || t.includes('Illimitées'));
  await page.getByRole('button', { name: /S'abonner|Prolonger/ }).first().click(); await page.waitForTimeout(800);
  await page.fill('input[placeholder="+223 70 00 00 00"]', '+22370002222');
  await page.getByText(/Payer/).click(); await page.waitForTimeout(2500);
  t = await text(page);
  check('Abonnement payé (simulateur)', t.includes('Paiement reçu'));
  await shot(page, '07-prestataire-abonnement');

  // Admin
  page = await mk();
  await login(page, 'admin@demo.ml');
  await page.goto(BASE + '/admin/dashboard'); await page.waitForTimeout(3500);
  t = await text(page);
  check('Admin : revenus du mois affichés', t.includes('Revenus du mois'));
  check('Admin : file "À traiter" sans escrow', t.includes('Signalements à traiter') && !t.includes('Opérations escrow en attente'));
  await shot(page, '08-admin-tableau-de-bord');
  await page.goto(BASE + '/admin/reports'); await page.waitForTimeout(3000);
  t = await text(page);
  check('Admin : signalement visible', t.includes('Client qui ne paie pas'));
  await page.getByRole('button', { name: 'Fondé' }).first().click(); await page.waitForTimeout(2500);
  t = await text(page);
  check('Admin : sanction appliquée', t.includes('Sanction appliquée') || t.includes('Avertissement'));
  await shot(page, '09-admin-signalements');

  console.log(out.join('\n'));
  console.log('Erreurs JS :', errors.length ? errors.slice(0, 5).join(' | ') : 'aucune');
  await browser.close();
})().catch(e => { console.log(out.join('\n')); console.error('ECHEC', e.message); process.exit(1); });
