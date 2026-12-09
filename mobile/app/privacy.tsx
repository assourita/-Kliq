import { StyleSheet, Text } from 'react-native';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader, SoftCard } from '../src/components/widgets';
import { PRIVACY_BODY } from '../src/constants/helpContent';
import { colors } from '../src/constants/theme';

export default function PrivacyScreen() {
  return (
    <AppLayout>
      <PageHeader title="Politique de confidentialité" subtitle="Version provisoire" />
      <SoftCard>
        <Text style={styles.body}>{PRIVACY_BODY}</Text>
      </SoftCard>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 14, color: colors.text, lineHeight: 22 },
});
