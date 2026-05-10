import {
  View, Text, TouchableOpacity, ActivityIndicator,
  TextInput, StyleSheet, Pressable,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, Shadow } from '../theme';

// ── Button ────────────────────────────────────────────────────────────────
export function Button({ title, onPress, variant = 'primary', size = 'md', loading, disabled, icon, style }) {
  const isDisabled = disabled || loading;

  const containerStyle = [
    styles.btn,
    styles[`btn_${variant}`],
    styles[`btn_${size}`],
    isDisabled && styles.btn_disabled,
    style,
  ];
  const textStyle = [styles.btnText, styles[`btnText_${variant}`], styles[`btnText_${size}`]];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.75}
      style={containerStyle}
    >
      {loading
        ? <ActivityIndicator color={variant === 'primary' ? Colors.white : Colors.primary} size="small" />
        : <>
            {icon && <Text style={{ marginRight: 6, fontSize: size === 'sm' ? 14 : 16 }}>{icon}</Text>}
            <Text style={textStyle}>{title}</Text>
          </>
      }
    </TouchableOpacity>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────
export function Card({ children, style, onPress }) {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper onPress={onPress} activeOpacity={0.8} style={[styles.card, style]}>
      {children}
    </Wrapper>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────
export function Input({ label, error, hint, containerStyle, inputStyle, ...props }) {
  return (
    <View style={[styles.inputContainer, containerStyle]}>
      {label && <Text style={styles.inputLabel}>{label}</Text>}
      <TextInput
        style={[styles.input, error && styles.inputError, inputStyle]}
        placeholderTextColor={Colors.gray400}
        {...props}
      />
      {error && <Text style={styles.inputErrorText}>{error}</Text>}
      {hint && !error && <Text style={styles.inputHint}>{hint}</Text>}
    </View>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────
export function Badge({ label, color = 'gray' }) {
  const colorMap = {
    green:  { bg: Colors.successBg,  text: Colors.success },
    red:    { bg: Colors.errorBg,    text: Colors.error },
    amber:  { bg: Colors.warningBg,  text: Colors.warning },
    blue:   { bg: Colors.infoBg,     text: Colors.info },
    gray:   { bg: Colors.gray100,    text: Colors.gray600 },
  };
  const c = colorMap[color] || colorMap.gray;
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.text }]}>{label}</Text>
    </View>
  );
}

// ── Section header ────────────────────────────────────────────────────────
export function SectionHeader({ title, action, actionLabel }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && (
        <TouchableOpacity onPress={action}>
          <Text style={styles.sectionAction}>{actionLabel || 'Alle'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────
export function EmptyState({ icon = '📭', title, description, action }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description && <Text style={styles.emptyDesc}>{description}</Text>}
      {action}
    </View>
  );
}

// ── Loading screen ────────────────────────────────────────────────────────
export function LoadingScreen() {
  return (
    <View style={styles.loadingScreen}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

// ── Divider ───────────────────────────────────────────────────────────────
export function Divider({ style }) {
  return <View style={[styles.divider, style]} />;
}

// ── Row ───────────────────────────────────────────────────────────────────
export function Row({ children, style }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

// ── Price display ─────────────────────────────────────────────────────────
export function PriceDisplay({ originalCents, offerCents, size = 'md' }) {
  const offerEur    = (offerCents / 100).toFixed(2).replace('.', ',');
  const originalEur = (originalCents / 100).toFixed(2).replace('.', ',');
  const discount    = Math.round((1 - offerCents / originalCents) * 100);

  return (
    <View style={{ alignItems: 'flex-end' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ backgroundColor: Colors.successBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm }}>
          <Text style={{ color: Colors.success, fontWeight: '700', fontSize: Typography.xs }}>
            -{discount}%
          </Text>
        </View>
        <Text style={{
          fontWeight: '700',
          fontSize: size === 'lg' ? Typography['2xl'] : size === 'sm' ? Typography.base : Typography.lg,
          color: Colors.primary,
        }}>
          {offerEur} €
        </Text>
      </View>
      <Text style={{ fontSize: Typography.xs, color: Colors.gray400, textDecorationLine: 'line-through' }}>
        statt {originalEur} €
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Button
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: Radius.md, paddingHorizontal: Spacing[4],
  },
  btn_primary:   { backgroundColor: Colors.primary },
  btn_secondary: { backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.gray200 },
  btn_ghost:     { backgroundColor: 'transparent' },
  btn_danger:    { backgroundColor: Colors.errorBg },
  btn_outline:   { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.primary },
  btn_md:        { height: 48, paddingHorizontal: Spacing[5] },
  btn_sm:        { height: 36, paddingHorizontal: Spacing[3] },
  btn_lg:        { height: 56, paddingHorizontal: Spacing[6] },
  btn_disabled:  { opacity: 0.5 },
  btnText:       { fontWeight: '600', textAlign: 'center' },
  btnText_primary:   { color: Colors.white, fontSize: Typography.base },
  btnText_secondary: { color: Colors.gray700, fontSize: Typography.base },
  btnText_ghost:     { color: Colors.primary, fontSize: Typography.base },
  btnText_danger:    { color: Colors.error, fontSize: Typography.base },
  btnText_outline:   { color: Colors.primary, fontSize: Typography.base },
  btnText_md:    { fontSize: Typography.base },
  btnText_sm:    { fontSize: Typography.sm },
  btnText_lg:    { fontSize: Typography.lg },

  // Card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing[4],
    ...Shadow.sm,
  },

  // Input
  inputContainer: { gap: 4 },
  inputLabel:     { fontSize: Typography.sm, fontWeight: '500', color: Colors.gray700, marginBottom: 2 },
  input: {
    height: 48, paddingHorizontal: Spacing[3],
    borderWidth: 1.5, borderColor: Colors.gray200,
    borderRadius: Radius.md, fontSize: Typography.base,
    color: Colors.gray900, backgroundColor: Colors.white,
  },
  inputError:     { borderColor: Colors.error },
  inputErrorText: { fontSize: Typography.xs, color: Colors.error },
  inputHint:      { fontSize: Typography.xs, color: Colors.gray400 },

  // Badge
  badge:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full },
  badgeText: { fontSize: Typography.xs, fontWeight: '600' },

  // Section
  sectionHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing[3] },
  sectionTitle:   { fontSize: Typography.lg, fontWeight: '700', color: Colors.gray900 },
  sectionAction:  { fontSize: Typography.sm, color: Colors.primary, fontWeight: '500' },

  // Empty
  emptyState:  { alignItems: 'center', paddingVertical: Spacing[12], paddingHorizontal: Spacing[6] },
  emptyIcon:   { fontSize: 48, marginBottom: Spacing[3] },
  emptyTitle:  { fontSize: Typography.lg, fontWeight: '700', color: Colors.gray800, marginBottom: Spacing[2], textAlign: 'center' },
  emptyDesc:   { fontSize: Typography.sm, color: Colors.gray500, textAlign: 'center', lineHeight: 20 },

  // Loading
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.bg },

  // Misc
  divider: { height: 1, backgroundColor: Colors.gray100, marginVertical: Spacing[3] },
});
