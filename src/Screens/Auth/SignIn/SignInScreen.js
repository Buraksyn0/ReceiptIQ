import React, { useState, useContext } from 'react'; 
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '../../../Constants/Colors';
import { apiUrl } from '../../../Constants/Config';
import CustomInput from '../../../Components/CustomInput';
import PrimaryButton from '../../../Components/PrimaryButton';
import { useLanguage } from '../../../Context/LanguageContext';
import authText from '../../../Constants/AuthTranslations';
import AppleSignInButton from '../../../Components/AppleSignInButton';
import styles from './SignInStyles';
import { tx } from '../../../i18n';
import LanguagePicker from '../../../Components/LanguagePicker';

// BEYNİ İÇERİ AKTARIYORUZ
import { AuthContext } from '../../../Context/AuthContext'; 

function SignInScreen({ navigation, route }) {
  const { language } = useLanguage();
  const a = authText(language);
  // SİNİR SİSTEMİNİ BAĞLIYORUZ (Beyindeki 'login' fonksiyonunu çektik)
  const { login } = useContext(AuthContext);

  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [email, setEmail] = useState(''); // Doğru kullanım
  const [password, setPassword] = useState('');
  
  const welcome = route.params?.name ? a.welcomeName(route.params.name) : a.welcomeBack;

  const handleLogin = async () => {
    if (!email || !password) {
      alert(a.emptyLogin);
      return;
    }

    try {
      const url = apiUrl('/auth/login');
      
      const formData = new URLSearchParams();
      formData.append('username', email.trim().toLowerCase()); 
      formData.append('password', password);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      });

      const data = await response.json();

      if (response.ok) {
        // ALTIN VURUŞ: Token'ı beynin içine (SecureStore'a) atıyoruz!
        login(data.access_token);
      } else if (response.status === 403) {
        // Şifre doğru ama e-posta doğrulanmamış: kod ekranına git, kodu yeniden gönder
        navigation.navigate('VerifyEmail', { email: email.trim().toLowerCase(), autoSend: true });
      } else {
        alert(a.loginFailed(tx(data.detail) || a.wrongCredentials));
      }

    } catch (error) {
      alert(a.serverError);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <SafeAreaView style={styles.screen}>
        <LanguagePicker style={{ alignSelf: 'flex-end', marginRight: 16, marginTop: 8 }} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.container}
        >
          <View style={styles.headerContainer}>
            <View style={styles.logoIcon}>
              <Ionicons name="receipt-outline" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.appName}>ReceiptIQ</Text>
            <Text style={styles.welcomeText}>{welcome}</Text>
            <Text style={styles.subText}>{a.signInSubtitle}</Text>
          </View>

          <View style={styles.formContainer}>
            <CustomInput 
              icon="mail-outline"
              placeholder={a.email}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail} // 👈 DÜZELTİLDİ: Gereksiz (text) => setemail(text) ameleliği silindi. Direkt referans verdik.
            />
            <CustomInput
              icon="lock-closed-outline"
              placeholder={a.password}
              isPassword={true}
              secureTextEntry={!isPasswordVisible}
              onTogglePassword={() => setPasswordVisible(!isPasswordVisible)}
              value={password}
              onChangeText={setPassword}
              textContentType="password"
            />
            <TouchableOpacity style={styles.forgotContainer} onPress={() => navigation.navigate('ForgotPassword')}>
              <Text style={styles.forgotText}>{a.forgotPasswordLink}</Text>
            </TouchableOpacity>

            <PrimaryButton onPress={handleLogin}>
              {a.signIn}
            </PrimaryButton>
          </View>

          <View style={styles.footerContainer}>
             <View style={styles.dividerContainer}>
                <View style={styles.divider} /><Text style={styles.dividerText}>{a.or}</Text><View style={styles.divider} />
             </View>
             <View style={styles.socialButtonsContainer}>
                <AppleSignInButton />
             </View>
             <View style={styles.signUpContainer}>
                <Text style={styles.subText}>{a.noAccount}</Text>
                <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
                  <Text style={styles.signUpText}>{a.signUp}</Text>
                </TouchableOpacity>
             </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
    </TouchableWithoutFeedback>
  );
}

export default SignInScreen;