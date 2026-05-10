import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { userApi, bookingsApi } from '../api/client';
import { Card, Badge, EmptyState, LoadingScreen } from '../components';
import { Colors, Typography, Spacing, Radius } from '../theme';

const STATUS_MAP = {
  PAID:     { color: 'green', label: 'Bezahlt' },
  PENDING:  { color: 'amber', label: 'Ausstehend' },
  REFUNDED: { color: 'blue',  label: 'Erstattet' },
  FAILED:   { color: 'red',   label: 'Fehlgeschlagen' },
};

export default function BookingsScreen({ navigation }) {
  const qc = useQueryClient();

  const { data: bookings, isLoading } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => userApi.getMyBookings({ limit: 50 }),
    select: (r) => r.data.data,
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => bookingsApi.cancel(id),
    onSuccess: (res) => {
      const { refundAmountCents, refundNote } = res.data.data;
      qc.invalidateQueries({ queryKey: ['my-bookings'] });
      Alert.alert(
        'Storniert',
        refundAmountCents > 0
          ? `Buchung storniert. Erstattung: ${(refundAmountCents / 100).toFixed(2)} €\n${refundNote}`
          : `Buchung storniert. ${refundNote}`
      );
    },
    onError: (err) => Alert.alert('Fehler', err.response?.data?.error || 'Stornierung fehlgeschlagen'),
  });

  const handleCancel = (booking) => {
    const teeTime = new Date(booking.offer.teeTime);
    const hoursLeft = (teeTime - new Date()) / (1000 * 60 * 60);
    const refundMsg = hoursLeft > 24
      ? 'Du erhältst eine vollständige Erstattung.'
      : 'Da die Startzeit in weniger als 24 Stunden ist, erfolgt keine Erstattung.';

    Alert.alert(
      'Buchung stornieren?',
      refundMsg,
      [
        { text: 'Abbrechen', style: 'cancel' },
        { text: 'Stornieren', style: 'destructive', onPress: () => cancelMutation.mutate(booking.id) },
      ]
    );
  };

  if (isLoading) return <LoadingScreen />;

  const upcoming = bookings?.filter((b) => !b.cancelledAt && new Date(b.offer?.teeTime) > new Date()) || [];
  const past     = bookings?.filter((b) => b.cancelledAt || new Date(b.offer?.teeTime) <= new Date()) || [];

  const BookingCard = ({ booking }) => {
    const offer   = booking.offer || {};
    const club    = offer.club || {};
    const teeDate = new Date(offer.teeTime);
    const isUpcoming = !booking.cancelledAt && teeDate > new Date();
    const status  = STATUS_MAP[booking.paymentStatus] || { color: 'gray', label: booking.paymentStatus };

    return (
      <Card style={styles.bookingCard}>
        <View style={styles.bookingHeader}>
          <View style={[styles.dateBadge, !isUpcoming && styles.dateBadgePast]}>
            <Text style={[styles.dateDay, !isUpcoming && styles.dateDayPast]}>
              {format(teeDate, 'dd', { locale: de })}
            </Text>
            <Text style={[styles.dateMonth, !isUpcoming && styles.dateMonthPast]}>
              {format(teeDate, 'MMM', { locale: de })}
            </Text>
          </View>

          <View style={styles.bookingBody}>
            <Text style={styles.clubName} numberOfLines={1}>{club.name || '—'}</Text>
            <Text style={styles.bookingTime}>
              {format(teeDate, 'HH:mm', { locale: de })} Uhr · {booking.slotsBooked} Platz{booking.slotsBooked > 1 ? 'e' : ''}
            </Text>
          </View>

          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text style={styles.price}>
              {(booking.totalPriceCents / 100).toFixed(2).replace('.', ',')} €
            </Text>
            <Badge label={status.label} color={status.color} />
          </View>
        </View>

        <View style={styles.bookingFooter}>
          <View style={styles.codeRow}>
            <Text style={styles.codeLabel}>Code:</Text>
            <Text style={styles.codeValue}>{booking.confirmationCode}</Text>
          </View>
          {isUpcoming && booking.paymentStatus === 'PAID' && (
            <TouchableOpacity
              onPress={() => handleCancel(booking)}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelBtnText}>Stornieren</Text>
            </TouchableOpacity>
          )}
          {booking.cancelledAt && (
            <Text style={styles.cancelledText}>
              Storniert am {format(new Date(booking.cancelledAt), 'dd.MM.yyyy')}
            </Text>
          )}
        </View>
      </Card>
    );
  };

  if (!bookings?.length) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Meine Buchungen</Text>
        </View>
        <EmptyState
          icon="📋"
          title="Noch keine Buchungen"
          description="Buche dein erstes Last-Minute Greenfee und es erscheint hier."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }} edges={['top']}>
      <FlatList
        data={[
          ...(upcoming.length ? [{ type: 'header', title: 'Bevorstehend', id: 'h1' }] : []),
          ...upcoming.map((b) => ({ ...b, type: 'booking' })),
          ...(past.length ? [{ type: 'header', title: 'Vergangen & Storniert', id: 'h2' }] : []),
          ...past.map((b) => ({ ...b, type: 'booking' })),
        ]}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: Spacing[4], paddingBottom: Spacing[10] }}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Meine Buchungen</Text>
          </View>
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return <Text style={styles.sectionTitle}>{item.title}</Text>;
          }
          return <BookingCard booking={item} />;
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header:       { marginBottom: Spacing[4] },
  headerTitle:  { fontSize: Typography.xl, fontWeight: '700', color: Colors.gray900 },
  sectionTitle: { fontSize: Typography.sm, fontWeight: '700', color: Colors.gray500, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing[2], marginTop: Spacing[3] },

  bookingCard:   { marginBottom: Spacing[3] },
  bookingHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing[3] },
  dateBadge:     { width: 48, alignItems: 'center', backgroundColor: Colors.primaryBg, borderRadius: Radius.md, paddingVertical: Spacing[1], borderWidth: 1, borderColor: Colors.primaryLight },
  dateBadgePast: { backgroundColor: Colors.gray100, borderColor: Colors.gray200 },
  dateDay:       { fontSize: Typography.xl, fontWeight: '800', color: Colors.primary, lineHeight: 26 },
  dateDayPast:   { color: Colors.gray400 },
  dateMonth:     { fontSize: Typography.xs, fontWeight: '600', color: Colors.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  dateMonthPast: { color: Colors.gray400 },
  bookingBody:   { flex: 1, gap: 3 },
  clubName:      { fontSize: Typography.base, fontWeight: '700', color: Colors.gray900 },
  bookingTime:   { fontSize: Typography.sm, color: Colors.gray500 },
  price:         { fontSize: Typography.base, fontWeight: '700', color: Colors.gray900 },

  bookingFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: Spacing[3], paddingTop: Spacing[2], borderTopWidth: 1, borderTopColor: Colors.gray100 },
  codeRow:       { flexDirection: 'row', alignItems: 'center', gap: 4 },
  codeLabel:     { fontSize: Typography.xs, color: Colors.gray400, fontWeight: '500' },
  codeValue:     { fontSize: Typography.sm, fontWeight: '700', color: Colors.gray700, fontVariant: ['tabular-nums'], letterSpacing: 1 },
  cancelBtn:     { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.errorBg },
  cancelBtnText: { fontSize: Typography.xs, color: Colors.error, fontWeight: '600' },
  cancelledText: { fontSize: Typography.xs, color: Colors.gray400 },
});
