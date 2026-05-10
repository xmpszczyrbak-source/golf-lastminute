import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl,
  TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { offersApi } from '../api/client';
import { useLocation } from '../hooks/useNotifications';
import { useAuth } from '../store/auth';
import { OfferCard } from '../components/OfferCard';
import { EmptyState, SectionHeader, LoadingScreen } from '../components';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const { location, requestLocation } = useLocation();
  const [radius, setRadius] = useState(20);

  // Request location on mount
  useEffect(() => { requestLocation(); }, []);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['offers-nearby', location?.lat, location?.lng, radius],
    queryFn: () => {
      if (location) {
        return offersApi.nearby(location.lat, location.lng, radius);
      }
      return offersApi.search({ limit: 20 });
    },
    select: (r) => r.data.data,
    refetchInterval: 60_000, // refetch every minute
  });

  const offers = data || [];
  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Guten Morgen';
    if (h < 17) return 'Guten Tag';
    return 'Guten Abend';
  };

  const RadiusPill = ({ km }) => (
    <TouchableOpacity
      onPress={() => setRadius(km)}
      style={[styles.radiusPill, radius === km && styles.radiusPillActive]}
    >
      <Text style={[styles.radiusPillText, radius === km && styles.radiusPillTextActive]}>
        {km} km
      </Text>
    </TouchableOpacity>
  );

  if (isLoading && !data) return <LoadingScreen />;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <FlatList
        data={offers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.primary} />
        }
        ListHeaderComponent={
          <>
            {/* Header */}
            <LinearGradient
              colors={['#0f172a', '#14532d']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.header}
            >
              <SafeAreaView edges={['top']}>
                <View style={styles.headerContent}>
                  <View>
                    <Text style={styles.greeting}>{greeting()}, {user?.firstName}!</Text>
                    <Text style={styles.headerSub}>
                      {location
                        ? `${offers.length} Angebot${offers.length !== 1 ? 'e' : ''} in deiner Nähe`
                        : 'Aktuelle Last-Minute Angebote'}
                    </Text>
                  </View>
                  <View style={styles.headerIcon}>
                    <Text style={{ fontSize: 28 }}>⛳</Text>
                  </View>
                </View>

                {/* Radius filter */}
                {location && (
                  <View style={styles.radiusRow}>
                    <Text style={styles.radiusLabel}>Umkreis:</Text>
                    {[10, 20, 50, 100].map((km) => <RadiusPill key={km} km={km} />)}
                  </View>
                )}
              </SafeAreaView>
            </LinearGradient>

            {/* Location banner if no location */}
            {!location && (
              <TouchableOpacity onPress={requestLocation} style={styles.locationBanner}>
                <Text style={styles.locationBannerText}>
                  📍 Standort aktivieren für Angebote in deiner Nähe
                </Text>
              </TouchableOpacity>
            )}

            {offers.length > 0 && (
              <View style={styles.sectionRow}>
                <Text style={styles.sectionTitle}>
                  {location ? 'In deiner Nähe' : 'Alle Angebote'}
                </Text>
                <Text style={styles.sectionSub}>
                  {format(new Date(), 'EEEE, dd. MMMM', { locale: de })}
                </Text>
              </View>
            )}
          </>
        }
        renderItem={({ item }) => (
          <OfferCard
            offer={item}
            onPress={() => navigation.navigate('OfferDetail', { offerId: item.id })}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="🔍"
            title="Keine Angebote gefunden"
            description={location
              ? `Im Umkreis von ${radius} km gibt es gerade keine Last-Minute-Angebote. Erweitere deinen Suchradius oder schau später wieder vorbei.`
              : 'Gerade sind keine Angebote verfügbar. Aktiviere deinen Standort für Angebote in deiner Nähe.'}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list:         { paddingBottom: Spacing[10] },
  header:       { paddingHorizontal: Spacing[5], paddingBottom: Spacing[5] },
  headerContent:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: Spacing[4] },
  greeting:     { fontSize: Typography.xl, fontWeight: '700', color: Colors.white, marginBottom: 3 },
  headerSub:    { fontSize: Typography.sm, color: 'rgba(255,255,255,0.6)' },
  headerIcon:   {
    width: 52, height: 52, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  radiusRow:       { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: Spacing[4] },
  radiusLabel:     { fontSize: Typography.sm, color: 'rgba(255,255,255,0.6)', fontWeight: '500' },
  radiusPill:      { paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.12)' },
  radiusPillActive:{ backgroundColor: Colors.primaryLight },
  radiusPillText:  { fontSize: Typography.sm, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },
  radiusPillTextActive: { color: Colors.dark },

  locationBanner: {
    margin: Spacing[4], padding: Spacing[4],
    backgroundColor: Colors.primaryBg, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.primaryLight,
    alignItems: 'center',
  },
  locationBannerText: { fontSize: Typography.sm, color: Colors.primary, fontWeight: '600' },

  sectionRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: Spacing[4], paddingTop: Spacing[5], paddingBottom: Spacing[2] },
  sectionTitle:{ fontSize: Typography.lg, fontWeight: '700', color: Colors.gray900 },
  sectionSub:  { fontSize: Typography.xs, color: Colors.gray400 },
});
