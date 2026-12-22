import { useDirectPayment } from '../src/api/paymentMode';
import { StyleSheet, Text } from 'react-native';
import { AppLayout } from '../src/components/layout/AppLayout';
import { PageHeader, SoftCard } from '../src/components/widgets';
import { termsBodyFor } from '../src/constants/helpContent';
import { colors } from '../src/constants/theme';

export default function TermsScreen() {
  const directPayment = useDirectPayment();
  return (
    <AppLayout>
      <PageHeader title="Conditions d’utilisation" subtitle="Version provisoire" />
      <SoftCard>
        <Text style={styles.body}>{termsBodyFor(directPayment)}</Text>
      </SoftCard>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 14, color: colors.text, lineHeight: 22 },
});
