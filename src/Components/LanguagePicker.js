/**
 * Giriş yapmadan dil seçmek için küçük düğme ve liste.
 */
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../Constants/Colors';
import { LANGUAGES, useLanguage } from '../Context/LanguageContext';

export default function LanguagePicker({ style }) {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <View style={style}>
      <TouchableOpacity
        testID="language-picker"
        style={styles.button}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Language"
      >
        <Ionicons name="globe-outline" size={18} color={Colors.primary} />
        <Text style={styles.code}>{language.toUpperCase()}</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            {LANGUAGES.map((item) => (
              <TouchableOpacity
                key={item.code}
                testID={`language-${item.code}`}
                style={styles.row}
                onPress={() => { setLanguage(item.code); setOpen(false); }}
              >
                <Text style={[styles.name, item.code === language && styles.selected]}>{item.name}</Text>
                {item.code === language && <Ionicons name="checkmark" size={20} color={Colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: '#fff', elevation: 2,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  code: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 32 },
  sheet: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  name: { fontSize: 16, color: '#1A1D1E' },
  selected: { fontWeight: '700', color: Colors.primary },
});
