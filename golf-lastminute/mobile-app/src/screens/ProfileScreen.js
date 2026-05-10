import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userApi } from '../api/client';
import { useAuth } from '../store/auth';
import { Card, Button, Divider } from '../components';
import { Colors, Typography, Spacing, Radius } from '../theme';

export default function ProfileScreen({ navigation }) {
  const { user, logout, updateUser } = useAuth();
  const qc = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: () => userApi.getProfile(),
    select: (r) => r.data.data,
  });

  const updateMutation = useMutation({
    mutationFn: (data) => userApi.updateProfile(data),
    onSuccess: (res) => {
      updateUser(res.data.data);
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });

  const handleLogout = () => {
    Alert.alert('Abmelden', 'Möchtest du dich wirklich abmelden?', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Abmelden', style: 'destructive', onPress: logout },
    ]);
  };

  const handleDataExport = async () => {
    try {
      const { data } = await userApi.exportData();
      Alert.alert('Datenexport', 'Deine Daten wurden exportiert. In der Vollversion als JSON-Datei herunterladbar.');
      console.log('GDPR Export:', JSON.stringify(data.data, null, 2));
    } catch {
      Alert.alert('Fehler', 'Export fehlgeschlagen');
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Account löschen',
      'Möchtest du deinen Account wirklich löschen? Deine persönlichen Daten werden anonymisiert. Buchungsdaten werden aus buchhalterischen Gründen aufbewahrt.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Account löschen',
          style: 'destructive',
          onPress: async () => {
            try {
              await userApi.deleteAccount();
              await logout();
            } catch { Alert.alert('Fehler', 'Löschen fehlgeschlagen'); }
          },
        },
      ]
    );
  };

  const SettingsRow = ({ icon, label, value, onPress, showArrow = true, rightComponent }) => (
    <TouchableOpacity onPress={onPress} style={styles.row} disabled={!onPress && !rightComponent}>
      <Text style={styles.rowIcon}>{icon}</Text>
      <View style={styles.rowBody}>
        <Text style={styles.rowLabel}>{label}</Text>
        {value && <Text style={styles.rowValue}>{value}</Text>}
      </View>
      {rightComponent || (showArrow && onPress && <Text style={styles.rowArrow}>›</Text>)}
    </TouchableOpacity>
  );

  const radius = profile?.notificationRadiusKm || 20;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: Spacing[4], paddingBottom: Spacing[12] }}>
        {/* Avatar header */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={{ fontSize: 36 }}>
              {user?.firstName?.charAt(0)?.toUpperCase() || '?'}
            </Text>
          </View>
          <Text style={styles.userName}>{user?.firstName} {user?.lastName}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          {profile?._count?.bookings != null && (
            <View style={styles.statBadge}>
              <Text style={styles.statBadgeText}>
                {profile._count.bookings} Buchung{profile._count.bookings !== 1 ? 'en' : ''}
              </Text>
            </View>
          )}
        </View>

        {/* Notifications */}
        <Text style={styles.sectionHeader}>Benachrichtigungen</Text>
        <Card style={styles.card}>
          <SettingsRow
            icon="📍" label="Benachrichtigungsradius"
            value={`${radius} km`} showArrow={false}
            rightComponent={
              <View style={styles.radiusBtns}>
                {[10, 20, 50].map((km) => (
                  <TouchableOpacity
                    key={km}
                    onPress={() => updateMutation.mutate({ notificationRadiusKm: km })}
                    style={[styles.radiusBtn, radius === km && styles.radiusBtnActive]}
                  >
                    <Text style={[styles.radiusBtnText, radius === km && styles.radiusBtnTextActive]}>
                      {km}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            }
          />
        </Card>

        {/* Account */}
        <Text style={styles.sectionHeader}>Account</Text>
        <Card style={styles.card}>
          <SettingsRow icon="📧" label="E-Mail" value={user?.email} showArrow={false} />
          <Divider style={{ marginVertical: 0 }} />
          <SettingsRow icon="📱" label="Telefon" value={user?.phone || 'Nicht angegeben'} showArrow={false} />
        </Card>

        {/* GDPR */}
        <Text style={styles.sectionHeader}>Datenschutz (DSGVO)</Text>
        <Card style={styles.card}>
          <SettingsRow
            icon="📤"
            label="Meine Daten exportieren"
            value="JSON-Export (Art. 20 DSGVO)"
            onPress={handleDataExport}
          />
          <Divider style={{ marginVertical: 0 }} />
          <SettingsRow
            icon="🔒"
            label="Datenschutzerklärung"
            onPress={() => Alert.alert('Info', 'In der App verlinkt')}
          />
          <Divider style={{ marginVertical: 0 }} />
          <SettingsRow
            icon="📋"
            label="AGB"
            onPress={() => Alert.alert('Info', 'In der App verlinkt')}
          />
        </Card>

        {/* Legal */}
        <Text style={styles.sectionHeader}>Rechtliches</Text>
        <Card style={styles.card}>
          <SettingsRow icon="🏢" label="Impressum" onPress={() => Alert.alert('Info', 'Impressum öffnen')} />
          <Divider style={{ marginVertical: 0 }} />
          <SettingsRow icon="ℹ️" label="App-Version" value="1.0.0" showArrow={false} />
        </Card>

        {/* Actions */}
        <Button
          title="Abmelden"
          variant="secondary"
          onPress={handleLogout}
          style={{ marginTop: Spacing[5], marginBottom: Spacing[3] }}
        />
        <Button
          title="Account löschen"
          variant="danger"
          onPress={handleDeleteAccount}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  avatarSection: { alignItems: 'center', marginBottom: Spacing[6], marginTop: Spacing[2] },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.primaryBg,
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing[3],
    borderWidth: 2, borderColor: Colors.primaryLight,
  },
  userName:  { fontSize: Typography.xl, fontWeight: '700', color: Colors.gray900, marginBottom: 2 },
  userEmail: { fontSize: Typography.sm, color: Colors.gray500 },
  statBadge: { marginTop: Spacing[2], backgroundColor: Colors.primaryBg, paddingHorizontal: 12, paddingVertical: 4, borderRadius: Radius.full },
  statBadgeText: { fontSize: Typography.sm, color: Colors.primary, fontWeight: '600' },

  sectionHeader: { fontSize: Typography.xs, fontWeight: '700', color: Colors.gray500, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing[2], marginTop: Spacing[4] },
  card:          { marginBottom: 0 },

  row:       { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing[3], gap: Spacing[3] },
  rowIcon:   { fontSize: 18, width: 24, textAlign: 'center' },
  rowBody:   { flex: 1 },
  rowLabel:  { fontSize: Typography.base, color: Colors.gray800, fontWeight: '500' },
  rowValue:  { fontSize: Typography.sm, color: Colors.gray400, marginTop: 1 },
  rowArrow:  { fontSize: 20, color: Colors.gray300, fontWeight: '700' },

  radiusBtns:        { flexDirection: 'row', gap: 4 },
  radiusBtn:         { width: 34, height: 28, borderRadius: 6, borderWidth: 1.5, borderColor: Colors.gray200, alignItems: 'center', justifyContent: 'center' },
  radiusBtnActive:   { borderColor: Colors.primary, backgroundColor: Colors.primaryBg },
  radiusBtnText:     { fontSize: Typography.xs, color: Colors.gray500, fontWeight: '600' },
  radiusBtnTextActive:{ color: Colors.primary },
});
