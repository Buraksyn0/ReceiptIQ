import React, { useContext, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../Constants/Colors';
import { apiUrl } from '../Constants/Config';
import { useTabBarPadding } from '../Constants/TabBar';
import { s, vs, ms } from '../Constants/Responsive';
import { AuthContext } from '../Context/AuthContext';
import { useTheme } from '../Context/ThemeContext';
import { useTx } from '../i18n';

/** İzin metni: hem bu ekranda hem Ayarlar'daki onay penceresinde aynı bilgi verilir. */
export const AI_DATA_LINES = [
  'Fiş fotoğrafların, metne çevrilmesi için Google (Cloud Vision) hizmetine gönderilir.',
  'Soruların, harcama özetin ve fiş metinlerin, yanıt üretmek ve aramak için OpenAI hizmetine gönderilir.',
];

/** İzni sunucuya yazar; başarısızsa hata fırlatır. */
export async function saveAiConsent(userToken, value) {
  const res = await fetch(apiUrl('/users/me'), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ ai_consent: value }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

function ConsentScreen({ navigation }) {
  const tx = useTx();
  const { userToken, refreshUser } = useContext(AuthContext);
  const { colors } = useTheme();
  const bottomPadding = useTabBarPadding();
  const [saving, setSaving] = useState(false);

  const allow = async () => {
    setSaving(true);
    try {
      await saveAiConsent(userToken, true);
      await refreshUser?.();
    } catch {
      Alert.alert(tx('Hata'), tx('Bağlantı hatası. Tekrar dene.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}>
        <View style={styles.icon}>
          <Ionicons name="shield-checkmark-outline" size={40} color={Colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.textMain }]}>{tx('Yapay zekâ özellikleri için iznin gerekiyor')}</Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {tx('Fiş okuma ve asistan, verilerini şu hizmetlere gönderir:')}
        </Text>
        {AI_DATA_LINES.map((line) => (
          <View key={line} style={styles.row}>
            <Ionicons name="arrow-forward-circle-outline" size={20} color={Colors.primary} />
            <Text style={[styles.rowText, { color: colors.textMain }]}>{tx(line)}</Text>
          </View>
        ))}
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {tx('İzin vermezsen harcamalarını elle eklemeye devam edebilirsin. İzni istediğin zaman Ayarlar\'dan kapatabilirsin.')}
        </Text>
        <TouchableOpacity onPress={() => navigation.navigate('Policy', { type: 'privacy' })}>
          <Text style={styles.link}>{tx('Gizlilik Politikası')}</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="ai-consent-allow" style={styles.button} onPress={allow} disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>{tx('İzin veriyorum')}</Text>}
        </TouchableOpacity>
        {/* Fiş tarama ekranında alt menü gizli: çıkış yolu bu düğme */}
        <TouchableOpacity testID="ai-consent-later" style={styles.later} onPress={() => navigation.goBack()}>
          <Text style={[styles.laterText, { color: colors.textSecondary }]}>{tx('Şimdi değil')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Kullanıcı bilgisi henüz yoksa (ör. internet yok) beklerken geri dönülebilmeli:
 * fiş tarama ekranında alt menü gizli, iPhone'da geri tuşu da yok.
 */
function WaitingForUser({ navigation }) {
  const tx = useTx();
  const { refreshUser } = useContext(AuthContext);
  const { colors } = useTheme();

  useEffect(() => {
    refreshUser?.();
  }, [refreshUser]);

  return (
    <SafeAreaView style={[styles.waiting, { backgroundColor: colors.background }]}>
      <ActivityIndicator color={Colors.primary} />
      <TouchableOpacity testID="ai-consent-back" style={styles.later} onPress={() => navigation.goBack()}>
        <Text style={[styles.laterText, { color: colors.textSecondary }]}>{tx('Geri')}</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

/** Ekranı, kullanıcı yapay zekâ izni verene kadar izin ekranıyla değiştirir. */
export default function withAiConsent(Screen) {
  function AiConsentGate(props) {
    const { user } = useContext(AuthContext);
    if (user?.ai_consent === true) return <Screen {...props} />;
    if (!user) return <WaitingForUser navigation={props.navigation} />;
    return <ConsentScreen navigation={props.navigation} />;
  }
  return AiConsentGate;
}

const styles = StyleSheet.create({
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: s(24), paddingTop: vs(24) },
  icon: { alignItems: 'center', marginBottom: vs(16) },
  title: { fontSize: ms(20), fontWeight: '700', textAlign: 'center', marginBottom: vs(16) },
  text: { fontSize: ms(14), lineHeight: ms(21), marginBottom: vs(14) },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: vs(12) },
  rowText: { flex: 1, marginLeft: s(10), fontSize: ms(14), lineHeight: ms(21) },
  link: { color: Colors.primary, fontSize: ms(14), fontWeight: '600', textAlign: 'center', marginVertical: vs(8) },
  button: {
    backgroundColor: Colors.primary, borderRadius: s(14), paddingVertical: vs(14),
    alignItems: 'center', marginTop: vs(12),
  },
  buttonText: { color: '#fff', fontSize: ms(16), fontWeight: '700' },
  later: { paddingVertical: vs(14), alignItems: 'center' },
  laterText: { fontSize: ms(14), fontWeight: '600' },
});
