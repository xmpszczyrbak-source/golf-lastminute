import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { offersApi } from '../api/client';
import { Button, Card, Badge, LoadingScreen, PriceDisplay } from '../components';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';

export default function OfferDetailScreen({ route, navigation }) {
  const { offerId } = route.params;
  const [slots, setSlots] = useState(1);

  const { data: offer, isLoading } = useQuery({
    queryKey: ['offer', offerId],
    queryFn: () => offersApi.getOne(offerId),
    select: (r) => r.data.data,
  });

  if (isLoading) return <LoadingScreen />;
  if (!offer) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text>Angebot nicht gefunden</Text>
      </View>
    );
  }

  const club     = offer.club || {};
  const teeDate  = new Date(offer.teeTime);
  const dateStr  = format(teeDate, 'EEEE, dd. MMMM yyyy', { locale: de });
  const timeStr  = format(teeDate, 'HH:mm', { locale: de });
  const slotsAvail = offer.slotsAvailable;
  const maxSlots   = Math.min(slotsAvail, 4);
  const totalCents = offer.offerPriceCents * slots;
  const discount   = Math.round((1 - offer.offerPriceCents / offer.originalPriceCents) * 100);
  const isExpired  = offer.status !== 'ACTIVE';

  const InfoRow = ({ icon, label, value }) => (
    <View style={styles.infoRow}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Hero header */}
        <LinearGradient
          colors={['#0f172a', '#14532d']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <SafeAreaView edges={['top']}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>
            <View style={styles.heroContent}>
              <Text style={styles.heroClub}>{club.name}</Text>
              <Text style={styles.heroTime}>{timeStr} Uhr</Text>
              <Text style={styles.heroDate}>{dateStr}</Text>
              <View style={styles.discountBadge}>
                <Text style={styles.discountText}>-{discount}% Rabatt</Text>
              </View>
            </View>
          </SafeAreaView>
        </LinearGradient>

        {/* Price card */}
        <Card style={styles.priceCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={styles.priceLabel}>Angebotspreis pro Person</Text>
              <Text style={styles.originalPrice}>
                Normalpreis: {(offer.originalPriceCents / 100).toFixed(2).replace('.', ',')} €
              </Text>
            </View>
            <PriceDisplay originalCents={offer.originalPriceCents} offerCents={offer.offerPriceCents} size="lg" />
          </View>
        </Card>

        {/* Details */}
        <Card style={styles.detailsCard}>
          <Text style={styles.sectionTitle}>Details</Text>
          <InfoRow icon="📍" label="Adresse" value={`${club.address}, ${club.city}`} />
          <InfoRow icon="⛳" label="Platz"   value={`${club.holesCount} Loch`} />
          <InfoRow icon="👥" label="Freie Plätze" value={`${slotsAvail} von ${offer.slotsTotal} Plätzen frei`} />
          {offer.notes && (
            <InfoRow icon="💬" label="Hinweis" value={offer.notes} />
          )}
          {club.phone && (
            <InfoRow icon="📞" label="Telefon" value={club.phone} />
          )}
          {club.website && (
            <InfoRow icon="🌐" label="Website" value={club.website} />
          )}
          {club.description && (
            <>
              <View style={{ height: 1, backgroundColor: Colors.gray100, marginVertical: Spacing[3] }} />
              <Text style={styles.description}>{club.description}</Text>
            </>
          )}
        </Card>
      </ScrollView>

      {/* Sticky booking bar */}
      {!isExpired ? (
        <View style={styles.bookingBar}>
          <SafeAreaView edges={['bottom']}>
            {/* Slots picker */}
            {maxSlots > 1 && (
              <View style={styles.slotsPicker}>
                <Text style={styles.slotsLabel}>Anzahl Plätze:</Text>
                <View style={styles.slotsButtons}>
                  {Array.from({ length: maxSlots }, (_, i) => i + 1).map((n) => (
                    <TouchableOpacity
                      key={n} onPress={() => setSlots(n)}
                      style={[styles.slotBtn, slots === n && styles.slotBtnActive]}
                    >
                      <Text style={[styles.slotBtnText, slots === n && styles.slotBtnTextActive]}>{n}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.bookingFooter}>
              <View>
                <Text style={styles.totalLabel}>Gesamt</Text>
                <Text style={styles.totalPrice}>
                  {(totalCents / 100).toFixed(2).replace('.', ',')} €
                </Text>
                {slots > 1 && (
                  <Text style={{ fontSize: Typography.xs, color: Colors.gray400 }}>
                    {slots} × {(offer.offerPriceCents / 100).toFixed(2).replace('.', ',')} €
                  </Text>
                )}
              </View>
              <Button
                title="Jetzt buchen"
                size="lg"
                onPress={() => navigation.navigate('BookingConfirm', { offerId, slots })}
                style={{ flex: 1, maxWidth: 220 }}
              />
            </View>
          </SafeAreaView>
        </View>
      ) : (
        <View style={styles.expiredBar}>
          <SafeAreaView edges={['bottom']}>
            <Text style={styles.expiredText}>
              Dieses Angebot ist nicht mehr verfügbar
            </Text>
          </SafeAreaView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero:         { paddingHorizontal: Spacing[5], paddingBottom: Spacing[6] },
  backBtn:      { marginTop: Spacing[4], marginBottom: Spacing[4] },
  backIcon:     { color: Colors.white, fontSize: 24, fontWeight: '700' },
  heroContent:  { gap: 4 },
  heroClub:     { fontSize: Typography['2xl'], fontWeight: '800', color: Colors.white, letterSpacing: -0.5 },
  heroTime:     { fontSize: Typography['3xl'], fontWeight: '700', color: Colors.primaryLight, marginTop: 4, letterSpacing: -1 },
  heroDate:     { fontSize: Typography.base, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  discountBadge:{
    alignSelf: 'flex-start', marginTop: Spacing[3],
    backgroundColor: Colors.primaryLight, paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: Radius.full,
  },
  discountText: { color: Colors.dark, fontWeight: '700', fontSize: Typography.sm },

  priceCard:   { margin: Spacing[4], marginTop: -Spacing[4], ...Shadow.lg },
  priceLabel:  { fontSize: Typography.sm, color: Colors.gray500, fontWeight: '500' },
  originalPrice:{ fontSize: Typography.xs, color: Colors.gray400, marginTop: 2 },

  detailsCard: { marginHorizontal: Spacing[4], marginBottom: Spacing[4] },
  sectionTitle: { fontSize: Typography.base, fontWeight: '700', color: Colors.gray900, marginBottom: Spacing[3] },

  infoRow:   { flexDirection: 'row', gap: Spacing[3], marginBottom: Spacing[3], alignItems: 'flex-start' },
  infoIcon:  { fontSize: 18, marginTop: 1 },
  infoLabel: { fontSize: Typography.xs, color: Colors.gray400, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.4 },
  infoValue: { fontSize: Typography.base, color: Colors.gray800, fontWeight: '500', marginTop: 1 },
  description:{ fontSize: Typography.sm, color: Colors.gray600, lineHeight: 20 },

  bookingBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.gray100,
    paddingHorizontal: Spacing[5], paddingTop: Spacing[3],
    ...Shadow.lg,
  },
  slotsPicker:  { flexDirection: 'row', alignItems: 'center', gap: Spacing[3], marginBottom: Spacing[3] },
  slotsLabel:   { fontSize: Typography.sm, color: Colors.gray600, fontWeight: '500' },
  slotsButtons: { flexDirection: 'row', gap: 6 },
  slotBtn:      { width: 36, height: 36, borderRadius: 9, borderWidth: 1.5, borderColor: Colors.gray200, alignItems: 'center', justifyContent: 'center' },
  slotBtnActive:{ borderColor: Colors.primary, backgroundColor: Colors.primaryBg },
  slotBtnText:  { fontSize: Typography.base, color: Colors.gray600, fontWeight: '600' },
  slotBtnTextActive: { color: Colors.primary },
  bookingFooter:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing[4], paddingBottom: Spacing[2] },
  totalLabel:   { fontSize: Typography.xs, color: Colors.gray400, fontWeight: '500' },
  totalPrice:   { fontSize: Typography.xl, fontWeight: '800', color: Colors.gray900, letterSpacing: -0.5 },

  expiredBar:   { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Colors.gray100, padding: Spacing[4], alignItems: 'center' },
  expiredText:  { fontSize: Typography.sm, color: Colors.gray500, fontWeight: '500' },
});
