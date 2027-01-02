/** Lien qui ouvre WhatsApp avec un message prêt à envoyer. */
export function whatsappShareUrl(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
}
