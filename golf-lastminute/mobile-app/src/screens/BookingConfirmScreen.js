import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { offersApi, bookingsApi } from '../api/client';
import { Button, Card, LoadingScreen, Divider } from '../components';
import { Colors, Typography, Spacing, Radius } from '../theme';

export default function BookingConfirmScreen({ route, navigation }) {
  const { offerId, slots = 1 } = route.params;
  const [loading, setLoading] = useState(false);

  const { data: offer, isLoading } = useQuery({
    queryKey: ['offer', offerId],
    queryFn: () => offersApi.getOne(offerId),
    select: (r) => r.data.data,
  });

  if (isLoading) return <LoadingScreen />;
  if (!offer) return null;

  const club      = offer.club || {};
  const teeDate   = new Date(offer.teeTime);
  const timeStr   = format(teeDate, 'HH:mm', { locale: de });
  const dateStr   = format(teeDate, 'EEEE, dd. MMMM yyyy', { locale: de });
  const total     = offer.offerPriceCents * slots;
  const saved     = (offer.originalPriceCents - offer.offerPriceCents) * slots;

  const SummaryRow = ({ label, value, bold, green }) => (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[
        styles.summaryValue,
        bold  && { fontWeight: '700' },
        green && { color: Colors.success },
      ]}>
        {value}
      </Text>
    </View>
  );

  const handleBooking = async () => {
    setLoading(true);
    try {
      const { data } = await bookingsApi.create(offerId, slots);
      const result = data.data;

      // If Stripe payment required, navigate to payment
      // In a real app: use Stripe SDK initPaymentSheet + presentPaymentSheet
      // For this implementation we show the success screen directly
      // (In production, integrate @stripe/stripe-react-native here)

      if (result.paymentRequired && result.clientSecret) {
        // TODO: Integrate Stripe payment sheet
        // const { error } = await presentPaymentSheet();
        // if (error) { Alert.alert('Zahlung fehlgeschlagen', error.message); return; }
        Alert.alert(
          'Stripe Integration',
          'In der Produktion hier den Stripe Payment Sheet öffnen.\nFür Demo: Buchung wird als bezahlt markiert.',
          [{ text: 'OK', onPress: () => navigation.replace('BookingSuccess', { bookingId: result.bookingId, confirmationCode: result.confirmationCode }) }]
        );
      } else {
        navigation.replace('BookingSuccess', {
          bookingId: result.bookingId,
          confirmationCode: result.confirmationCode,
        });
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Buchung fehlgeschlagen';
      Alert.alert('Fehler', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: Spacing[4], paddingBottom: 120 }}>
        <Text style={styles.pageTitle}>Buchung bestätigen</Text>

        {/* Booking summary */}
        <Card style={{ marginBottom: Spacing[4] }}>
          <Text style={styles.cardTitle}>Deine Buchung</Text>
          <SummaryRow label="Club"      value={club.name} />
          <SummaryRow label="Datum"     value={dateStr} />
          <SummaryRow label="Startzeit" value={`${timeStr} Uhr`} />
          <SummaryRow label="Adresse"   value={`${club.address}, ${club.city}`} />
          <SummaryRow label="Plätze"    value={`${slots} Platz${slots > 1 ? 'e' : ''}`} />

          <Divider style={{ marginVertical: Spacing[3] }} />

          <SummaryRow
            label="Normalpreis"
            value={`${((offer.originalPriceCents * slots) / 100).toFixed(2).replace('.', ',')} €`}
          />
          <SummaryRow
            label="Ersparnis"
            value={`-${(saved / 100).toFixed(2).replace('.', ',')} €`}
            green
          />

          <View style={[styles.summaryRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Gesamtbetrag</Text>
            <Text style={styles.totalPrice}>
              {(total / 100).toFixed(2).replace('.', ',')} €
            </Text>
          </View>
        </Card>

        {/* Payment info */}
        <Card style={{ marginBottom: Spacing[4] }}>
          <Text style={styles.cardTitle}>Zahlung</Text>
          <View style={styles.paymentRow}>
            <Text style={{ fontSize: 24 }}>💳</Text>
            <View style={{ flex: 1, marginLeft: Spacing[3] }}>
              <Text style={styles.paymentTitle}>Sichere Zahlung via Stripe</Text>
              <Text style={styles.paymentDesc}>
                Deine Zahlungsdaten werden sicher über Stripe verarbeitet. Die App speichert keine Kartendaten.
              </Text>
            </View>
          </View>
        </Card>

        {/* Terms note */}
        <Text style={styles.termsNote}>
          Mit dem Abschluss der Buchung akzeptierst du unsere AGB und Stornierungsrichtlinien.
          Kostenlose Stornierung bis 24h vor Startzeit.
        </Text>
      </ScrollView>

      {/* Sticky CTA */}
      <View style={styles.bottomBar}>
        <SafeAreaView edges={['bottom']}>
          <View style={styles.bottomContent}>
            <View>
              <Text style={{ fontSize: Typography.xs, color: Colors.gray400 }}>Gesamtbetrag</Text>
              <Text style={styles.bottomPrice}>
                {(total / 100).toFixed(2).replace('.', ',')} €
              </Text>
            </View>
            <Button
              title="Jetzt buchen & zahlen"
              onPress={handleBooking}
              loading={loading}
              size="lg"
              style={{ flex: 1, maxWidth: 240 }}
            />
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pageTitle:   { fontSize: Typography.xl, fontWeight: '700', color: Colors.gray900, marginBottom: Spacing[4] },
  cardTitle:   { fontSize: Typography.base, fontWeight: '700', color: Colors.gray800, marginBottom: Spacing[3] },

  summaryRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing[2] },
  summaryLabel:{ fontSize: Typography.sm, color: Colors.gray500, flex: 1 },
  summaryValue:{ fontSize: Typography.sm, color: Colors.gray800, fontWeight: '500', textAlign: 'right', flex: 1 },
  totalRow:    { marginTop: Spacing[2], paddingTop: Spacing[2], borderTopWidth: 1, borderTopColor: Colors.gray100 },
  totalLabel:  { fontSize: Typography.base, fontWeight: '700', color: Colors.gray900 },
  totalPrice:  { fontSize: Typography.xl, fontWeight: '800', color: Colors.gray900 },

  paymentRow:  { flexDirection: 'row', alignItems: 'flex-start' },
  paymentTitle:{ fontSize: Typography.sm, fontWeight: '600', color: Colors.gray800, marginBottom: 2 },
  paymentDesc: { fontSize: Typography.xs, color: Colors.gray500, lineHeight: 18 },

  termsNote:   { fontSize: Typography.xs, color: Colors.gray400, textAlign: 'center', lineHeight: 18, paddingHorizontal: Spacing[4] },

  bottomBar:   { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Colors.white, borderTopWidth: 1, borderTopColor: Colors.gray100, paddingHorizontal: Spacing[5], paddingTop: Spacing[3] },
  bottomContent:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing[4], paddingBottom: Spacing[2] },
  bottomPrice: { fontSize: Typography.xl, fontWeight: '800', color: Colors.gray900 },
});
