import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../store/auth';
import { Button, Input } from '../../components';
import { Colors, Typography, Spacing, Radius } from '../../theme';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [errors, setErrors]     = useState({});

  const validate = () => {
    const e = {};
    if (!email.trim())    e.email    = 'E-Mail erforderlich';
    if (!password.trim()) e.password = 'Passwort erforderlich';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err) {
      const msg = err.response?.data?.error || 'Login fehlgeschlagen. Bitte versuche es erneut.';
      Alert.alert('Fehler', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={['#0f172a', '#14532d']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
          >
            {/* Logo */}
            <View style={styles.logoArea}>
              <View style={styles.logoIcon}>
                <Text style={{ fontSize: 36 }}>⛳</Text>
              </View>
              <Text style={styles.logoTitle}>Golf Last-Minute</Text>
              <Text style={styles.logoSub}>Last-Minute Greenfees zum Bestpreis</Text>
            </View>

            {/* Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Anmelden</Text>

              <Input
                label="E-Mail"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="deine@email.de"
                error={errors.email}
                containerStyle={{ marginBottom: Spacing[3] }}
              />
              <Input
                label="Passwort"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="••••••••"
                error={errors.password}
                containerStyle={{ marginBottom: Spacing[4] }}
              />

              <Button
                title="Anmelden"
                onPress={handleLogin}
                loading={loading}
                style={{ marginBottom: Spacing[3] }}
              />

              <TouchableOpacity style={{ alignItems: 'center' }}>
                <Text style={styles.forgotText}>Passwort vergessen?</Text>
              </TouchableOpacity>
            </View>

            {/* Register link */}
            <TouchableOpacity
              onPress={() => navigation.navigate('Register')}
              style={styles.registerLink}
            >
              <Text style={styles.registerText}>
                Noch kein Account?{' '}
                <Text style={{ color: Colors.primaryLight, fontWeight: '700' }}>
                  Jetzt registrieren
                </Text>
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1, justifyContent: 'center',
    padding: Spacing[5], gap: Spacing[5],
  },
  logoArea:  { alignItems: 'center', marginBottom: Spacing[2] },
  logoIcon: {
    width: 80, height: 80, borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing[4],
  },
  logoTitle: { fontSize: Typography['2xl'], fontWeight: '700', color: Colors.white, marginBottom: 6 },
  logoSub:   { fontSize: Typography.sm, color: 'rgba(255,255,255,0.55)', textAlign: 'center' },

  card: {
    backgroundColor: Colors.white, borderRadius: Radius.xl,
    padding: Spacing[5],
  },
  cardTitle: { fontSize: Typography.xl, fontWeight: '700', marginBottom: Spacing[4], color: Colors.gray900 },

  forgotText:    { fontSize: Typography.sm, color: Colors.gray400, fontWeight: '500' },
  registerLink:  { alignItems: 'center' },
  registerText:  { fontSize: Typography.sm, color: 'rgba(255,255,255,0.6)', textAlign: 'center' },
});
