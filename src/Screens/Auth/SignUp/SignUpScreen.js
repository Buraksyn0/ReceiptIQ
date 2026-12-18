import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../../../Constants/Colors';
import { apiUrl } from '../../../Constants/Config';
import CustomInput from '../../../Components/CustomInput';
import PrimaryButton from '../../../Components/PrimaryButton';
import { useLanguage } from '../../../Context/LanguageContext';
import authText from '../../../Constants/AuthTranslations';
import AppleSignInButton from '../../../Components/AppleSignInButton';
import styles from './SignUpStyles';
import { tx } from '../../../i18n';
import LanguagePicker from '../../../Components/LanguagePicker';

function SignUpScreen({ navigation }) {
  const { language } = useLanguage();
  const a = authText(language);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [isConfirmVisible, setConfirmVisible] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  // state ekrana bir sonraki çizimde yansır; ref anında değişir, hızlı çift basmayı da yakalar
  const submittingRef = useRef(false);

  const handleSignUp = async () => {
    // 1. Temel Validasyonlar (Kapı Koruması)
    if (!fullName || !email || !password || !confirmPassword) {
      alert(a.fillAllSignUp);
      return;
    }

    if (password !== confirmPassword) {
      alert(a.signUpMismatch);
      return;
    }

    if (password.length < 6) {
      alert(a.signUpShort);
      return;
    }

    if (!termsAccepted) {
      alert(a.mustAccept);
      return;
    }

    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);

    try {
      // Tek merkezden URL yönetimi — Constants/Config.js
      const url = apiUrl('/auth/signup');

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json', // DÜNKÜ GİBİ FORM DEĞİL, JSON GÖNDERİYORUZ!
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: password,
          full_name: fullName.trim(), // Backend'de isim alanı 'full_name' ise bunu yollarız.
          language_preference: language, // hesap bu dilde açılsın
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Hesap açıldı ama e-posta doğrulanana kadar giriş yapılamaz: kod ekranına git
        navigation.navigate('VerifyEmail', { email: email.trim().toLowerCase() });
      } else {
        // Backend'den gelen spesifik hatayı ekrana bas (Örn: "Bu email zaten kayıtlı")
        alert(a.signUpFailed(tx(data.detail) || JSON.stringify(data)));
      }

    } catch (error) {
      alert(a.signUpServerError);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <SafeAreaView style={styles.screen}>
        <LanguagePicker style={{ alignSelf: 'flex-end', marginRight: 16, marginTop: 8 }} />
        {/* ❌ <StatusBar /> bileşeni buradan kaldırıldı. App.js yönetiyor. */}
        
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <ScrollView 
            contentContainerStyle={styles.scrollContent} 
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.headerContainer}>
              <View style={styles.logoIcon}>
                <Ionicons name="person-add-outline" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.title}>{a.createAccount}</Text>
              <Text style={styles.subText}>{a.signUpSubtitle}</Text>
            </View>

            {/* Form */}
            <View style={styles.formContainer}>
              <CustomInput 
                icon="person-outline" placeholder={a.fullName} autoCapitalize="words"
                value={fullName} onChangeText={setFullName}
              />
              <CustomInput icon="mail-outline" placeholder={a.email} keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
              <CustomInput
                icon="lock-closed-outline" placeholder={a.password} isPassword={true}
                secureTextEntry={!isPasswordVisible} onTogglePassword={() => setPasswordVisible(!isPasswordVisible)}
                value={password} onChangeText={setPassword}
                textContentType="newPassword"
              />
              <CustomInput
                icon="shield-checkmark-outline" placeholder={a.confirmPassword} isPassword={true}
                secureTextEntry={!isConfirmVisible} onTogglePassword={() => setConfirmVisible(!isConfirmVisible)}
                value={confirmPassword} onChangeText={setConfirmPassword}
                textContentType="newPassword"
              />

              {/* Kullanım Koşulları onay kutusu */}
              <TouchableOpacity
                style={signUpLocalStyles.termsRow}
                onPress={() => setTermsAccepted(v => !v)}
                activeOpacity={0.7}
              >
                <View style={[
                  signUpLocalStyles.checkbox,
                  termsAccepted && signUpLocalStyles.checkboxChecked,
                ]}>
                  {termsAccepted && (
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  )}
                </View>
                <Text style={signUpLocalStyles.termsText}>
                  {a.termsPrefix}
                  <Text
                    style={signUpLocalStyles.termsLink}
                    onPress={() => navigation.navigate('Policy', { type: 'terms' })}
                  >
                    {a.termsOfService}
                  </Text>
                  {a.termsAnd}
                  <Text
                    style={signUpLocalStyles.termsLink}
                    onPress={() => navigation.navigate('Policy', { type: 'privacy' })}
                  >
                    {a.privacyPolicy}
                  </Text>
                  {a.termsSuffix}
                </Text>
              </TouchableOpacity>

              <PrimaryButton onPress={handleSignUp} disabled={!termsAccepted || loading}>
                {loading ? a.signingUp : a.signUp}
              </PrimaryButton>
            </View>

            {/* Footer */}
            <View style={styles.footerContainer}>
               <View style={styles.dividerContainer}>
                  <View style={styles.divider} /><Text style={styles.dividerText}>{a.or}</Text><View style={styles.divider} />
               </View>
               <View style={styles.socialButtonsContainer}>
                  <AppleSignInButton />
               </View>
               <View style={styles.loginContainer}>
                  <Text style={styles.subText}>{a.alreadyAccount}</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
                    <Text style={styles.loginText}>{a.logIn}</Text>
                  </TouchableOpacity>
               </View>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const signUpLocalStyles = StyleSheet.create({
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
    marginTop: 4,
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  termsLink: {
    color: Colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

export default SignUpScreen;