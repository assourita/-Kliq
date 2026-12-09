import { StyleSheet, Text } from 'react-native';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader, SoftCard } from '../src/components/widgets';
import { TERMS_BODY } from '../src/constants/helpContent';
import { colors } from '../src/constants/theme';

export default function TermsScreen() {
  return (
    <AppLayout>
      <PageHeader title="Conditions d’utilisation" subtitle="Version provisoire" />
      <SoftCard>
        <Text style={styles.body}>{TERMS_BODY}</Text>
      </SoftCard>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 14, color: colors.text, lineHeight: 22 },
});
