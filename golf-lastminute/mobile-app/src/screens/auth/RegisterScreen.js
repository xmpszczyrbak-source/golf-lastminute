import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../store/auth';
import { Button, Input } from '../../components';
import { Colors, Typography, Spacing, Radius } from '../../theme';

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [form, setForm]       = useState({ email: '', password: '', firstName: '', lastName: '', phone: '' });
  const [gdpr, setGdpr]       = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors]   = useState({});

  const f = (field) => ({
    value: form[field],
    onChangeText: (v) => setForm((s) => ({ ...s, [field]: v }),),
    error: errors[field],
  });

  const validate = () => {
    const e = {};
    if (!form.firstName.trim()) e.firstName = 'Vorname erforderlich';
    if (!form.lastName.trim())  e.lastName  = 'Nachname erforderlich';
    if (!form.email.trim() || !form.email.includes('@')) e.email = 'Gültige E-Mail erforderlich';
    if (form.password.length < 8) e.password = 'Mindestens 8 Zeichen';
    if (!gdpr) e.gdpr = 'Bitte stimme der Datenschutzerklärung zu';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await register({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim() || undefined,
        gdprConsent: true,
      });
    } catch (err) {
      const msg = err.response?.data?.error || 'Registrierung fehlgeschlagen';
      Alert.alert('Fehler', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.subtitle}>
            Erstelle deinen Account um Last-Minute Greenfees zu buchen.
          </Text>

          <View style={styles.row}>
            <Input label="Vorname" placeholder="Max" autoCapitalize="words" style={{ flex: 1 }} containerStyle={{ flex: 1 }} {...f('firstName')} />
            <Input label="Nachname" placeholder="Mustermann" autoCapitalize="words" containerStyle={{ flex: 1 }} {...f('lastName')} />
          </View>

          <Input label="E-Mail" keyboardType="email-address" autoCapitalize="none" placeholder="max@example.de" containerStyle={{ marginBottom: Spacing[3] }} {...f('email')} />
          <Input label="Passwort" secureTextEntry placeholder="Mind. 8 Zeichen" containerStyle={{ marginBottom: Spacing[3] }} hint="Mindestens 8 Zeichen" {...f('password')} />
          <Input label="Telefon (optional)" keyboardType="phone-pad" placeholder="+49 151 ..." containerStyle={{ marginBottom: Spacing[4] }} {...f('phone')} />

          {/* GDPR consent */}
          <View style={styles.gdprBox}>
            <View
              style={[styles.checkbox, gdpr && styles.checkboxChecked]}
              onStartShouldSetResponder={() => true}
              onResponderGrant={() => setGdpr(!gdpr)}
            >
              {gdpr && <Text style={{ color: Colors.white, fontSize: 12, fontWeight: '700' }}>✓</Text>}
            </View>
            <Text style={styles.gdprText} onPress={() => setGdpr(!gdpr)}>
              Ich stimme der{' '}
              <Text style={{ color: Colors.primary, fontWeight: '600' }}>Datenschutzerklärung</Text>
              {' '}und den{' '}
              <Text style={{ color: Colors.primary, fontWeight: '600' }}>AGB</Text>
              {' '}zu. (Pflichtfeld)
            </Text>
          </View>
          {errors.gdpr && <Text style={{ color: Colors.error, fontSize: Typography.xs, marginBottom: Spacing[3], marginTop: -8 }}>{errors.gdpr}</Text>}

          <Button
            title="Account erstellen"
            onPress={handleRegister}
            loading={loading}
            size="lg"
            style={{ marginBottom: Spacing[4] }}
          />

          <Button
            title="Bereits registriert? Anmelden"
            variant="ghost"
            onPress={() => navigation.goBack()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: Spacing[5], gap: Spacing[3] },
  subtitle:  { fontSize: Typography.sm, color: Colors.gray500, marginBottom: Spacing[2] },
  row:       { flexDirection: 'row', gap: Spacing[3] },
  gdprBox:   { flexDirection: 'row', gap: Spacing[3], alignItems: 'flex-start', marginBottom: Spacing[3] },
  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 2, borderColor: Colors.gray300,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, marginTop: 1,
  },
  checkboxChecked: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  gdprText: { flex: 1, fontSize: Typography.sm, color: Colors.gray600, lineHeight: 20 },
});
