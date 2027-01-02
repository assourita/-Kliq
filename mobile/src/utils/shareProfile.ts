import { Alert, Linking } from 'react-native';
import { getProviderPublicProfile, type PublicProviderProfile } from '../api/profile';

/** Ouvre WhatsApp avec un message et le lien public du profil. */
export async function shareProfile(profile: PublicProviderProfile, text: string): Promise<void> {
  if (!profile.share_url) return;
  await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(`${text} ${profile.share_url}`)}`);
}

export async function shareOwnProfile(userId?: string): Promise<void> {
  if (!userId) return;
  try {
    await shareProfile(await getProviderPublicProfile(userId), 'Voici mon profil de prestataire sur Kliq :');
  } catch {
    Alert.alert('Partage impossible', 'Vérifiez votre connexion puis réessayez.');
  }
}
