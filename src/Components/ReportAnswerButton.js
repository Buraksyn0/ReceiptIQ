import React, { useContext, useState } from 'react';
import { Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../Constants/Colors';
import { apiUrl } from '../Constants/Config';
import { s, vs, ms } from '../Constants/Responsive';
import { AuthContext } from '../Context/AuthContext';
import { useTx } from '../i18n';

/** Yapay zekâ cevabını uygulamadan çıkmadan bildirme düğmesi (mağaza kuralı). */
export default function ReportAnswerButton({ answer, question = '', source }) {
  const tx = useTx();
  const { userToken } = useContext(AuthContext);
  const [sent, setSent] = useState(false);

  const send = async () => {
    try {
      const res = await fetch(apiUrl('/chat/report'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
        body: JSON.stringify({ answer: answer.slice(0, 8000), question: question.slice(0, 2000), source }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSent(true);
      Alert.alert(tx('Teşekkürler'), tx('Bildirimin destek ekibine iletildi.'));
    } catch {
      Alert.alert(tx('Hata'), tx('Bağlantı hatası. Tekrar dene.'));
    }
  };

  const confirm = () => {
    Alert.alert(
      tx('Cevabı bildir'),
      tx('Bu cevap uygunsuz veya yanlışsa, sorunla birlikte destek ekibine gönderilir.'),
      [
        { text: tx('Vazgeç'), style: 'cancel' },
        { text: tx('Gönder'), onPress: send },
      ],
    );
  };

  return (
    <TouchableOpacity testID="report-answer" style={styles.button} onPress={confirm} disabled={sent}>
      <Ionicons name={sent ? 'checkmark' : 'flag-outline'} size={13} color={Colors.textSecondary} />
      <Text style={styles.text}>{sent ? tx('Bildirildi') : tx('Bildir')}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', marginTop: vs(8), paddingVertical: vs(2) },
  text: { marginLeft: s(4), fontSize: ms(12), color: Colors.textSecondary },
});
