import { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { offersApi } from '../api/client';
import { OfferCard } from '../components/OfferCard';
import { EmptyState, Spinner } from '../components';
import { Colors, Typography, Spacing, Radius } from '../theme';

const SORT_OPTIONS = [
  { key: 'distance', label: 'Entfernung' },
  { key: 'price',    label: 'Preis' },
  { key: 'tee_time', label: 'Startzeit' },
];

const HOLES_OPTIONS = [
  { key: '',   label: 'Alle' },
  { key: '18', label: '18 Loch' },
  { key: '9',  label: '9 Loch' },
];

export default function SearchScreen({ navigation }) {
  const [searchDate, setSearchDate] = useState('');
  const [maxPrice, setMaxPrice]     = useState('');
  const [holes, setHoles]           = useState('');
  const [sort, setSort]             = useState('tee_time');

  const params = {
    date:      searchDate || undefined,
    maxPrice:  maxPrice ? parseInt(maxPrice) * 100 : undefined,
    holes:     holes || undefined,
    sort,
    limit:     40,
  };

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['offers-search', params],
    queryFn: () => offersApi.search(params),
    select: (r) => r.data.data,
  });

  const FilterChip = ({ label, active, onPress }) => (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={styles.pageTitle}>Suchen</Text>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersScroll}>
          {/* Date filter */}
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Datum</Text>
            <TextInput
              style={styles.dateInput}
              placeholder="TT.MM.JJJJ"
              placeholderTextColor={Colors.gray400}
              value={searchDate}
              onChangeText={setSearchDate}
              keyboardType="numbers-and-punctuation"
            />
          </View>

          <View style={styles.separator} />

          {/* Max price */}
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Max. Preis (€)</Text>
            <TextInput
              style={styles.dateInput}
              placeholder="100"
              placeholderTextColor={Colors.gray400}
              value={maxPrice}
              onChangeText={setMaxPrice}
              keyboardType="numeric"
            />
          </View>
        </ScrollView>

        {/* Holes */}
        <View style={styles.chipRow}>
          <Text style={styles.filterLabel}>Platz:</Text>
          {HOLES_OPTIONS.map((o) => (
            <FilterChip key={o.key} label={o.label} active={holes === o.key} onPress={() => setHoles(o.key)} />
          ))}
        </View>

        {/* Sort */}
        <View style={styles.chipRow}>
          <Text style={styles.filterLabel}>Sortierung:</Text>
          {SORT_OPTIONS.map((o) => (
            <FilterChip key={o.key} label={o.label} active={sort === o.key} onPress={() => setSort(o.key)} />
          ))}
        </View>
      </View>

      {/* Results */}
      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Spinner size={36} />
        </View>
      ) : (
        <FlatList
          data={data || []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: Spacing[4], paddingBottom: Spacing[10] }}
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              onPress={() => navigation.navigate('OfferDetail', { offerId: item.id })}
            />
          )}
          ListHeaderComponent={
            data && (
              <Text style={styles.resultCount}>
                {data.length} Ergebnis{data.length !== 1 ? 'se' : ''}
              </Text>
            )
          }
          ListEmptyComponent={
            <EmptyState
              icon="🔍"
              title="Keine Angebote gefunden"
              description="Passe deine Filtereinstellungen an oder schau später wieder vorbei."
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar:     { paddingHorizontal: Spacing[4], paddingVertical: Spacing[3] },
  pageTitle:  { fontSize: Typography.xl, fontWeight: '700', color: Colors.gray900 },

  filtersContainer: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.gray100,
    paddingBottom: Spacing[3],
  },
  filtersScroll:  { paddingHorizontal: Spacing[4], paddingVertical: Spacing[2], gap: Spacing[4] },
  filterGroup:    { gap: 4 },
  filterLabel:    { fontSize: Typography.xs, fontWeight: '600', color: Colors.gray500, textTransform: 'uppercase', letterSpacing: 0.5 },
  dateInput:      {
    height: 34, paddingHorizontal: 10, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.gray200,
    fontSize: Typography.sm, color: Colors.gray800, minWidth: 110,
  },
  separator:      { width: 1, backgroundColor: Colors.gray200, marginVertical: 4 },

  chipRow:         { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing[4], marginTop: 6 },
  chip:            { paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radius.full, backgroundColor: Colors.gray100 },
  chipActive:      { backgroundColor: Colors.primaryBg, borderWidth: 1, borderColor: Colors.primaryLight },
  chipText:        { fontSize: Typography.sm, color: Colors.gray600, fontWeight: '500' },
  chipTextActive:  { color: Colors.primary, fontWeight: '700' },

  resultCount: { fontSize: Typography.sm, color: Colors.gray400, marginBottom: Spacing[3] },
});
