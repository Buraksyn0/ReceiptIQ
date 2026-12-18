import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../../../Constants/Colors';
import { apiUrl } from '../../../Constants/Config';
import CustomInput from '../../../Components/CustomInput';
import PrimaryButton from '../../../Components/PrimaryButton';
import { useLanguage } from '../../../Context/LanguageContext';
import authText from '../../../Constants/AuthTranslations';
import { tx } from '../../../i18n';

function ForgotPasswordScreen({ navigation }) {
  const { language } = useLanguage();
  const a = authText(language);
  const [step, setStep] = useState(1); // 1: email, 2: kod + yeni şifre
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSendCode = async () => {
    if (!email.trim()) {
      Alert.alert(a.errorTitle, a.enterEmail);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert(
          a.codeSentTitle,
          a.codeSentMsg,
          [{ text: a.ok, onPress: () => setStep(2) }]
        );
      } else {
        Alert.alert(a.errorTitle, tx(data.detail) || a.genericError);
      }
    } catch (e) {
      Alert.alert(a.errorTitle, a.connectionError);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!code.trim() || !newPassword || !confirmPassword) {
      Alert.alert(a.errorTitle, a.fillAll);
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(a.errorTitle, a.mismatch);
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert(a.errorTitle, a.short);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: code.trim(),
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert(a.successTitle, a.passwordUpdated, [
          { text: a.ok, onPress: () => navigation.navigate('SignIn') }
        ]);
      } else {
        Alert.alert(a.errorTitle, tx(data.detail) || a.genericError);
      }
    } catch (e) {
      Alert.alert(a.errorTitle, a.connectionError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.container}>
          {/* Geri butonu */}
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={Colors.primary} />
          </TouchableOpacity>

          {/* Başlık */}
          <View style={styles.headerSection}>
            <View style={styles.iconCircle}>
              <Ionicons name="lock-open-outline" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.title}>
              {step === 1 ? a.forgotTitle : a.newPasswordTitle}
            </Text>
            <Text style={styles.subtitle}>
              {step === 1
                ? a.forgotSubtitle
                : a.resetSubtitle}
            </Text>
          </View>

          {/* Form */}
          {step === 1 ? (
            <View style={styles.form}>
              <CustomInput
                icon="mail-outline"
                placeholder={a.emailAddress}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <PrimaryButton onPress={handleSendCode} disabled={loading}>
                {loading ? a.sending : a.sendCode}
              </PrimaryButton>
            </View>
          ) : (
            <View style={styles.form}>
              <CustomInput
                icon="keypad-outline"
                placeholder={a.resetCode}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
              />
              <CustomInput
                icon="lock-closed-outline"
                placeholder={a.newPassword}
                isPassword={true}
                secureTextEntry={!showPassword}
                onTogglePassword={() => setShowPassword(!showPassword)}
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <CustomInput
                icon="lock-closed-outline"
                placeholder={a.newPasswordRepeat}
                isPassword={true}
                secureTextEntry={!showPassword}
                onTogglePassword={() => setShowPassword(!showPassword)}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <PrimaryButton onPress={handleResetPassword} disabled={loading}>
                {loading ? a.updating : a.resetButton}
              </PrimaryButton>

              <TouchableOpacity style={styles.resendBtn} onPress={() => setStep(1)}>
                <Text style={styles.resendText}>{a.resendCode}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7FAFC' },
  container: { flex: 1, padding: 24 },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, marginBottom: 24,
  },
  headerSection: { alignItems: 'center', marginBottom: 32 },
  iconCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '800', color: '#1A1D1E', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },
  form: { gap: 12 },
  resendBtn: { alignItems: 'center', marginTop: 8 },
  resendText: { fontSize: 14, color: Colors.primary, fontWeight: '600' },
});

export default ForgotPasswordScreen;
