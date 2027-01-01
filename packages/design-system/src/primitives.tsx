import React, { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors } from './tokens';
export function Page({ children }: PropsWithChildren) {
  return <ScrollView automaticallyAdjustKeyboardInsets style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View style={s.width}>{children}</View>
  </ScrollView>;
}
export function Heading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return <View style={s.heading}><Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text>
    <Text accessibilityRole="header" style={s.title}>{title}</Text>{subtitle && <Text style={s.subtitle}>{subtitle}</Text>}</View>;
}
export function Card({ children, dark = false }: PropsWithChildren<{ dark?: boolean }>) {
  return <View style={[s.card, dark && s.dark]}>{children}</View>;
}
export function Title({ children, light = false }: PropsWithChildren<{ light?: boolean }>) {
  return <Text accessibilityRole="header" style={[s.cardTitle, light && s.light]}>{children}</Text>;
}
export function Body({ children, light = false }: PropsWithChildren<{ light?: boolean }>) {
  return <Text style={[s.body, light && s.light]}>{children}</Text>;
}
export function Amount({ children, light = false }: PropsWithChildren<{ light?: boolean }>) {
  return <Text style={[s.amount, light && s.light]}>{children}</Text>;
}
export function Button({ label, onPress, disabled = false, secondary = false, busy = false }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; busy?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }}
    disabled={disabled || busy} onPress={onPress}
    style={({ pressed }) => [s.button, secondary && s.secondary, (disabled || busy) && s.disabled, pressed && s.pressed]}>
    {busy ? <ActivityIndicator color={secondary ? colors.forest : colors.white} /> :
      <Text style={[s.buttonText, secondary && s.secondaryText]}>{label}</Text>}
  </Pressable>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={s.field}><Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...props}
      style={[s.input, props.multiline && s.multiline, props.style]} /></View>;
}
export function Choices({ label, values, value, onChange }: {
  label: string; values: readonly string[]; value: string; onChange: (value: string) => void;
}) {
  return <View style={s.field}><Text style={s.label}>{label}</Text><View style={s.choices}>
    {values.map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: value === option }}
      onPress={() => onChange(option)} style={[s.choice, value === option && s.selected]}>
      <Text style={[s.choiceText, value === option && s.light]}>{option}</Text></Pressable>)}
  </View></View>;
}
export function Notice({ children, error = false }: PropsWithChildren<{ error?: boolean }>) {
  return <View accessibilityRole={error ? 'alert' : 'text'} style={[s.notice, error && s.error]}>
    <Text style={[s.body, error && { color: colors.danger }]}>{children}</Text></View>;
}
export function Row({ label, value }: { label: string; value: string }) {
  return <View style={s.row}><Text style={[s.body,{flexShrink:1}]}>{label}</Text><Text style={s.rowValue}>{value}</Text></View>;
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper }, content: { padding: 20, paddingBottom: 42 },
  width: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14 },
  heading: { gap: 7, paddingVertical: 4 }, eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 2.4, color: colors.muted },
  title: { fontSize: 32, letterSpacing: -1, lineHeight: 37, fontWeight: '500', color: colors.ink },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  card: { padding: 17, backgroundColor: colors.surface, borderRadius: 20, borderColor: colors.line, borderWidth: 1, gap: 12 },
  dark: { backgroundColor: colors.forest, borderColor: colors.forest }, cardTitle: { fontSize: 19, fontWeight: '600', color: colors.ink },
  body: { fontSize: 15, lineHeight: 21, color: colors.muted }, light: { color: colors.white },
  amount: { fontSize: 34, letterSpacing: -1.3, fontWeight: '500', color: colors.ink, fontVariant: ['tabular-nums'] },
  button: { paddingHorizontal: 19, minHeight: 50, paddingVertical: 14, borderRadius: 12, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '600' }, secondary: { backgroundColor: colors.sage },
  secondaryText: { color: colors.forest }, disabled: { opacity: 0.5 }, pressed: { opacity: 0.8 },
  field: { gap: 8 }, label: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, color: colors.ink, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, minHeight: 48 }, multiline: { minHeight: 112, textAlignVertical: 'top' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, backgroundColor: colors.sage },
  selected: { backgroundColor: colors.forest }, choiceText: { color: colors.forest, fontSize: 13 },
  notice: { borderRadius: 12, padding: 16, backgroundColor: colors.sage }, error: { backgroundColor: colors.dangerSoft },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, alignItems: 'center' },
  rowValue: { color: colors.ink, fontWeight: '600', fontSize: 15, flexShrink: 0, maxWidth:'58%', textAlign: 'right' },
});
