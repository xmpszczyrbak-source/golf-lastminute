import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';
import { PriceDisplay, Badge } from './index';

export function OfferCard({ offer, onPress, compact = false }) {
  const teeDate = new Date(offer.teeTime || offer.tee_time);
  const timeStr  = format(teeDate, 'HH:mm', { locale: de });
  const dateStr  = format(teeDate, 'EEE, dd. MMM', { locale: de });
  const slots    = offer.slotsAvailable ?? offer.slots_available ?? 0;
  const totalSlots = offer.slotsTotal ?? offer.slots_total ?? 4;
  const club     = offer.club || {};
  const origCents = offer.originalPriceCents ?? offer.original_price_cents ?? 0;
  const offerCents = offer.offerPriceCents ?? offer.offer_price_cents ?? 0;
  const distKm   = offer.distance_km != null ? parseFloat(offer.distance_km) : null;
  const holesCount = club.holesCount ?? club.holes_count;

  if (compact) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={styles.compact}>
        <View style={styles.compactTime}>
          <Text style={styles.compactTimeText}>{timeStr}</Text>
          <Text style={styles.compactDateText}>{format(teeDate, 'dd.MM')}</Text>
        </View>
        <View style={styles.compactBody}>
          <Text style={styles.compactClub} numberOfLines={1}>{club.name || '—'}</Text>
          <Text style={styles.compactMeta}>{slots} Platz{slots !== 1 ? 'e' : ''} frei</Text>
        </View>
        <PriceDisplay originalCents={origCents} offerCents={offerCents} size="sm" />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={styles.card}>
      {/* Header gradient */}
      <LinearGradient
        colors={['#14532d', '#166534']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        {/* Date / time */}
        <View style={styles.headerLeft}>
          <Text style={styles.headerTime}>{timeStr} Uhr</Text>
          <Text style={styles.headerDate}>{dateStr}</Text>
        </View>

        {/* Discount pill */}
        <View style={styles.discountPill}>
          <Text style={styles.discountText}>
            -{Math.round((1 - offerCents / origCents) * 100)}%
          </Text>
        </View>
      </LinearGradient>

      {/* Body */}
      <View style={styles.body}>
        <View style={styles.bodyTop}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.clubName} numberOfLines={1}>{club.name || '—'}</Text>
            <Text style={styles.clubAddr} numberOfLines={1}>
              {club.address ? `${club.address}, ${club.city}` : club.city || ''}
            </Text>
          </View>
          <PriceDisplay originalCents={origCents} offerCents={offerCents} />
        </View>

        <View style={styles.metaRow}>
          {distKm != null && (
            <MetaChip icon="📍" label={`${distKm.toFixed(1)} km`} />
          )}
          {holesCount && (
            <MetaChip icon="⛳" label={`${holesCount} Loch`} />
          )}
          <MetaChip
            icon="👥"
            label={`${slots}/${totalSlots} Plätze`}
            highlight={slots === 1}
          />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function MetaChip({ icon, label, highlight }) {
  return (
    <View style={[styles.chip, highlight && styles.chipHighlight]}>
      <Text style={styles.chipText}>{icon} {label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    marginBottom: Spacing[3],
    ...Shadow.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
  },
  headerLeft:  {},
  headerTime:  { color: Colors.white, fontSize: Typography.xl, fontWeight: '700', letterSpacing: -0.5 },
  headerDate:  { color: 'rgba(255,255,255,0.65)', fontSize: Typography.sm, marginTop: 1 },
  discountPill:{
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  discountText:{ color: Colors.white, fontWeight: '700', fontSize: Typography.sm },

  body:    { padding: Spacing[4] },
  bodyTop: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing[3], marginBottom: Spacing[3] },

  clubName:{ fontSize: Typography.base, fontWeight: '700', color: Colors.gray900 },
  clubAddr:{ fontSize: Typography.xs, color: Colors.gray500, marginTop: 2 },

  metaRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 8, paddingVertical: 4,
    backgroundColor: Colors.gray100, borderRadius: Radius.full,
  },
  chipHighlight: { backgroundColor: Colors.warningBg },
  chipText:      { fontSize: Typography.xs, color: Colors.gray600, fontWeight: '500' },

  // Compact
  compact: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing[3],
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing[3], marginBottom: Spacing[2],
    ...Shadow.sm,
  },
  compactTime: {
    width: 48, alignItems: 'center',
    backgroundColor: Colors.primaryBg, borderRadius: Radius.md,
    padding: Spacing[2],
  },
  compactTimeText:{ fontSize: Typography.sm, fontWeight: '700', color: Colors.primary },
  compactDateText:{ fontSize: 10, color: Colors.gray400, marginTop: 1 },
  compactBody:    { flex: 1 },
  compactClub:    { fontSize: Typography.sm, fontWeight: '600', color: Colors.gray800 },
  compactMeta:    { fontSize: Typography.xs, color: Colors.gray400, marginTop: 2 },
});
