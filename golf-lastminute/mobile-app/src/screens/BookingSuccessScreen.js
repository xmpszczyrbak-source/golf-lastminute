import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Colors, Typography, Spacing, Radius } from '../theme';

export default function BookingSuccessScreen({ route, navigation }) {
  const { confirmationCode } = route.params || {};

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  return (
    <LinearGradient
      colors={['#14532d', '#166534', '#15803d']}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          {/* Success icon */}
          <View style={styles.iconCircle}>
            <Text style={{ fontSize: 56 }}>✅</Text>
          </View>

          <Text style={styles.title}>Buchung bestätigt!</Text>
          <Text style={styles.subtitle}>
            Dein Greenfee ist gebucht. Eine Bestätigung wurde an deine E-Mail gesendet.
          </Text>

          {/* Confirmation code */}
          {confirmationCode && (
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>BUCHUNGSCODE</Text>
              <Text style={styles.code}>{confirmationCode}</Text>
              <Text style={styles.codeHint}>Zeige diesen Code beim Club vor</Text>
            </View>
          )}

          <Text style={styles.emoji}>🏌️ Viel Spaß auf dem Platz! ⛳</Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Bookings')}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Meine Buchungen</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Home')}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Zurück zur Startseite</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'space-between', padding: Spacing[6] },
  content:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing[5] },

  iconCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  title:    { fontSize: Typography['3xl'], fontWeight: '800', color: Colors.white, textAlign: 'center', letterSpacing: -0.5 },
  subtitle: { fontSize: Typography.base, color: 'rgba(255,255,255,0.75)', textAlign: 'center', lineHeight: 24, paddingHorizontal: Spacing[4] },

  codeBox: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: Radius.xl, padding: Spacing[5],
    alignItems: 'center', width: '100%',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  codeLabel:{ fontSize: Typography.xs, color: 'rgba(255,255,255,0.6)', fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase', marginBottom: Spacing[2] },
  code:     { fontSize: 36, fontWeight: '800', color: Colors.white, letterSpacing: 4, fontVariant: ['tabular-nums'] },
  codeHint: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.5)', marginTop: Spacing[2] },

  emoji:    { fontSize: Typography.lg, color: 'rgba(255,255,255,0.8)' },

  actions:      { gap: Spacing[3], paddingBottom: Spacing[2] },
  primaryBtn:   { backgroundColor: Colors.white, borderRadius: Radius.lg, height: 52, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText:{ fontSize: Typography.base, fontWeight: '700', color: Colors.primary },
  secondaryBtn: { height: 52, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { fontSize: Typography.base, fontWeight: '600', color: 'rgba(255,255,255,0.75)' },
});
