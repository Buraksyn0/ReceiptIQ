import React, { useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../Context/ThemeContext';
import { useLanguage } from '../../../Context/LanguageContext';
import { s, vs, ms } from '../../../Constants/Responsive';

const PRIVACY_CONTENT = {
  tr: {
    title: 'Gizlilik Politikası',
    lastUpdated: 'Son güncelleme: Aralık 2026',
    sections: [
      {
        heading: '1. Veri Sorumlusu Kimliği',
        body: '6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca, kişisel verileriniz veri sorumlusu sıfatıyla Burak Sayan tarafından işlenmektedir. İletişim: destek@receiptiqapp.com',
      },
      {
        heading: '2. Toplanan Veriler',
        body: 'ReceiptIQ; ad, e-posta adresi, şehir bilgisi, isteğe bağlı olarak telefon numarası ve profil fotoğrafı ile fiş/harcama verilerinizi (fiş fotoğrafları ve bunlardan çıkarılan tutar, tarih ve mağaza bilgileri dahil) toplar. Ayrıca uygulamaya kendiniz girdiğiniz bütçe, tasarruf hedefi, tekrarlayan işlem ve etiket bilgilerini, bildirim göndermek için bir cihaz bildirim kimliğini (token), yapay zekâ izin tercihinizi ve asistana yazdığınız mesajları işler. Asistan mesajları sunucularımızda saklanmaz; yalnızca "Bildir" dediğiniz cevap ve ona ait soru saklanır.',
      },
      {
        heading: '3. Verilerin Kullanımı ve Aktarımı',
        body: 'Veriler; harcama analizi, bütçe takibi ve size özel bir deneyim sunmak için kullanılır.\n\nYapay zekâ hizmetleri yalnızca uygulama içinde izin verirseniz kullanılır:\n• Fiş fotoğraflarınız, metne çevrilmesi için Google Cloud Vision\'a gönderilir.\n• Bir fiş kaydettiğinizde fiş metni (yoksa mağaza adı ve kategori), arama yapılabilmesi için OpenAI\'ye gönderilir; arama kopyası Qdrant Cloud\'da saklanır.\n• Asistanı kullandığınızda sorunuz, sohbetin son mesajları ve harcama özetiniz yanıt üretmek için OpenAI\'ye gönderilir.\nİzni Ayarlar → Yapay zekâ özellikleri bölümünden kapatabilirsiniz; o andan sonra bu hizmetlere veri gönderilmez ve arama kopyalarınız silinir. İzin vermeden de harcamalarınızı elle ekleyebilirsiniz.\n\nDiğer hizmet sağlayıcılar: veriler Railway\'in sunucularında barındırılır; e-postalar Resend üzerinden, anlık bildirimler Expo ile Apple/Google bildirim hizmetleri üzerinden iletilir. Bu sunucular yurt dışında (ABD dahil) bulunabilir. Apple ile giriş yaparsanız Apple\'dan yalnızca kimlik doğrulama bilgileri alınır. Verileriniz pazarlama amacıyla paylaşılmaz ve asla satılmaz.',
      },
      {
        heading: '4. Kişisel Veri Toplamanın Yöntemi ve Hukuki Sebebi',
        body: 'Kişisel verileriniz, ReceiptIQ uygulamasını kullanmanız sırasında elektronik ortamda, doğrudan sizin tarafınızdan girilmesi ya da fiş taraması gibi işlemler yoluyla otomatik olarak toplanır. Verileriniz, KVKK\'nın 5. maddesinde belirtilen "bir sözleşmenin kurulması veya ifasıyla doğrudan doğruya ilgili olması" ve "ilgili kişinin temel hak ve özgürlüklerine zarar vermemek kaydıyla veri sorumlusunun meşru menfaati" hukuki sebeplerine dayanılarak işlenmektedir.',
      },
      {
        heading: '5. Veri Güvenliği',
        body: 'Verileriniz şifrelenmiş bağlantılar (HTTPS) üzerinden iletilir ve güvenli sunucularda saklanır. Şifreler hiçbir zaman düz metin olarak tutulmaz.',
      },
      {
        heading: '6. Veri Saklama',
        body: 'Verileriniz hesabınız açık olduğu sürece saklanır. Ayarlar\'dan hesabınızı sildiğinizde hesap bilgileriniz, fişleriniz ve görselleri, bütçe ve hedefleriniz, bildirdiğiniz cevaplar ve arama kopyaları kalıcı olarak silinir; bu işlem geri alınamaz. Fişlerinizi tek tek de silebilirsiniz. Uygulamaya erişemiyorsanız silme talebinizi kayıtlı e-posta adresinizden destek@receiptiqapp.com adresine yazabilirsiniz.',
      },
      {
        heading: '7. KVKK Kapsamındaki Haklarınız',
        body: 'KVKK\'nın 11. maddesi uyarınca; kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içinde veya yurt dışında verilerin aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme, KVKK\'nın 7. maddesindeki şartlar çerçevesinde silinmesini veya yok edilmesini isteme, düzeltme ve silme işlemlerinin verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme, işlenen verilerin münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme ve kanuna aykırı işlenme nedeniyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz.',
      },
      {
        heading: '8. İletişim',
        body: 'Gizlilik politikamıza ilişkin sorularınız için: destek@receiptiqapp.com',
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    lastUpdated: 'Last updated: December 2026',
    sections: [
      {
        heading: '1. Data We Collect',
        body: 'ReceiptIQ collects your name, email address, city, profile photo, and receipt/spending data (including receipt photos and the amount, date, and merchant information extracted from them). This information is used solely to provide app functionality.',
      },
      {
        heading: '2. How We Use Your Data',
        body: 'ReceiptIQ collects your name, email address, city, optionally your phone number and profile photo, and your receipt and spending data (including receipt photos and the amount, date and merchant read from them). It also processes the budgets, savings goals, recurring entries and tags you enter, a device notification token, your AI permission choice and the messages you send to the assistant. Assistant messages are not stored on our servers; only an answer you choose to "Report", with its question, is stored.',
      },
      {
        heading: '3. Data Security',
        body: 'Data is used to provide spending analysis, budget tracking and a personalised experience.\n\nAI services are used only if you allow it in the app:\n• Your receipt photos are sent to Google Cloud Vision to be converted into text.\n• When you save a receipt, its text (or the merchant name and category) is sent to OpenAI so it can be searched; the search copy is stored in Qdrant Cloud.\n• When you use the assistant, your question, the latest chat messages and your spending summary are sent to OpenAI to generate answers.\nYou can turn this off under Settings → AI features; after that nothing is sent to these services and your search copies are deleted. You can still add expenses manually without allowing it.\n\nOther service providers: data is hosted on Railway servers; emails are sent through Resend, and push notifications through Expo and the Apple/Google notification services. These servers may be located abroad (including the USA). If you sign in with Apple, we only receive what is needed to verify your identity. Your data is not shared for marketing and is never sold.',
      },
      {
        heading: '4. Data Retention',
        body: 'When you delete your account, all your personal data and receipts are permanently deleted. This action cannot be undone.',
      },
      {
        heading: '5. Your Rights',
        body: 'You have the right to access, correct, and delete your personal data. Contact us through the app for any requests.',
      },
      {
        heading: '6. Contact',
        body: 'Your data is kept as long as your account is open. When you delete your account in Settings, your account details, receipts and images, budgets and goals, reported answers and search copies are permanently deleted; this cannot be undone. You can also delete receipts one by one. If you cannot access the app, send a deletion request from your registered email address to destek@receiptiqapp.com.',
      },
    ],
  },
  de: {
    title: 'Datenschutzrichtlinie',
    lastUpdated: 'Zuletzt aktualisiert: Dezember 2026',
    sections: [
      {
        heading: '1. Erhobene Daten',
        body: 'ReceiptIQ erfasst Ihren Namen, Ihre E-Mail-Adresse, Ihren Wohnort, Ihr Profilbild sowie Beleg- und Ausgabendaten (einschließlich Belegfotos und der daraus extrahierten Beträge, Daten und Händlerinformationen). Diese Informationen werden ausschließlich zur Bereitstellung der App-Funktionalität verwendet.',
      },
      {
        heading: '2. Datenverwendung',
        body: 'ReceiptIQ erhebt Name, E-Mail-Adresse, Stadt, optional Telefonnummer und Profilfoto sowie deine Beleg- und Ausgabendaten (einschließlich Belegfotos und daraus gelesener Beträge, Daten und Händler). Außerdem werden die von dir erfassten Budgets, Sparziele, wiederkehrenden Buchungen und Tags, ein Benachrichtigungs-Token des Geräts, deine KI-Einwilligung und deine Nachrichten an den Assistenten verarbeitet. Nachrichten an den Assistenten werden nicht auf unseren Servern gespeichert; nur eine Antwort, die du „meldest“, wird samt Frage gespeichert.',
      },
      {
        heading: '3. Datensicherheit',
        body: 'Die Daten dienen der Ausgabenanalyse, der Budgetverfolgung und einer persönlichen Nutzung.\n\nKI-Dienste werden nur genutzt, wenn du es in der App erlaubst:\n• Deine Belegfotos werden zur Texterkennung an Google Cloud Vision gesendet.\n• Beim Speichern eines Belegs wird sein Text (oder Händlername und Kategorie) für die Suche an OpenAI gesendet; die Suchkopie liegt in Qdrant Cloud.\n• Nutzt du den Assistenten, werden deine Frage, die letzten Chatnachrichten und deine Ausgabenübersicht für Antworten an OpenAI gesendet.\nDu kannst dies unter Einstellungen → KI-Funktionen ausschalten; danach wird nichts mehr an diese Dienste gesendet und die Suchkopien werden gelöscht. Ausgaben kannst du auch ohne Einwilligung manuell erfassen.\n\nWeitere Dienstleister: Die Daten werden auf Servern von Railway gehostet; E-Mails werden über Resend, Push-Nachrichten über Expo und die Benachrichtigungsdienste von Apple/Google versendet. Diese Server können im Ausland (auch in den USA) stehen. Bei der Anmeldung mit Apple erhalten wir nur die zur Identitätsprüfung nötigen Angaben. Deine Daten werden nicht zu Marketingzwecken weitergegeben und niemals verkauft.',
      },
      {
        heading: '4. Datenspeicherung',
        body: 'Wenn Sie Ihr Konto löschen, werden alle Ihre persönlichen Daten und Belege dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.',
      },
      {
        heading: '5. Ihre Rechte',
        body: 'Sie haben das Recht, auf Ihre persönlichen Daten zuzugreifen, diese zu korrigieren und zu löschen. Kontaktieren Sie uns über die App.',
      },
      {
        heading: '6. Kontakt',
        body: 'Deine Daten werden gespeichert, solange dein Konto besteht. Löschst du dein Konto in den Einstellungen, werden Kontodaten, Belege und Bilder, Budgets und Ziele, gemeldete Antworten und Suchkopien dauerhaft gelöscht; das kann nicht rückgängig gemacht werden. Belege kannst du auch einzeln löschen. Hast du keinen Zugriff auf die App, sende die Löschanfrage von deiner registrierten E-Mail-Adresse an destek@receiptiqapp.com.',
      },
    ],
  },
  fr: {
    title: 'Politique de confidentialité',
    lastUpdated: 'Dernière mise à jour : décembre 2026',
    sections: [
      {
        heading: '1. Données collectées',
        body: 'ReceiptIQ collecte votre nom, adresse e-mail, ville, photo de profil et données de reçus/dépenses (y compris les photos de reçus et les montants, dates et informations de commerçant qui en sont extraits). Ces informations sont utilisées uniquement pour fournir les fonctionnalités de l\'application.',
      },
      {
        heading: '2. Utilisation des données',
        body: 'ReceiptIQ collecte ton nom, ton adresse e-mail, ta ville, éventuellement ton numéro de téléphone et ta photo de profil, ainsi que tes tickets et dépenses (y compris les photos des tickets et les montants, dates et commerçants qui en sont lus). L’application traite aussi les budgets, objectifs d’épargne, opérations récurrentes et étiquettes que tu saisis, un jeton de notification de l’appareil, ton choix concernant l’IA et les messages envoyés à l’assistant. Ces messages ne sont pas conservés sur nos serveurs ; seule une réponse que tu « signales » est conservée avec sa question.',
      },
      {
        heading: '3. Sécurité des données',
        body: 'Les données servent à analyser les dépenses, suivre le budget et personnaliser l’application.\n\nLes services d’IA ne sont utilisés que si tu l’autorises dans l’application :\n• Les photos de tes tickets sont envoyées à Google Cloud Vision pour être converties en texte.\n• Quand tu enregistres un ticket, son texte (ou le nom du commerçant et la catégorie) est envoyé à OpenAI pour la recherche ; la copie de recherche est conservée dans Qdrant Cloud.\n• Quand tu utilises l’assistant, ta question, les derniers messages et le résumé de tes dépenses sont envoyés à OpenAI pour répondre.\nTu peux désactiver ceci dans Réglages → Fonctions d’IA ; plus rien n’est alors envoyé à ces services et les copies de recherche sont supprimées. Sans autorisation, tu peux toujours saisir tes dépenses à la main.\n\nAutres prestataires : les données sont hébergées sur les serveurs de Railway ; les e-mails passent par Resend et les notifications par Expo et les services de notification d’Apple/Google. Ces serveurs peuvent se trouver à l’étranger (y compris aux États-Unis). Avec la connexion Apple, nous ne recevons que ce qui sert à vérifier ton identité. Tes données ne sont pas partagées à des fins marketing et ne sont jamais vendues.',
      },
      {
        heading: '4. Conservation des données',
        body: 'Lorsque vous supprimez votre compte, toutes vos données personnelles et reçus sont définitivement supprimés. Cette action est irréversible.',
      },
      {
        heading: '5. Vos droits',
        body: 'Vous avez le droit d\'accéder, de corriger et de supprimer vos données personnelles. Contactez-nous via l\'application.',
      },
      {
        heading: '6. Contact',
        body: 'Tes données sont conservées tant que ton compte est ouvert. Quand tu supprimes ton compte dans les Réglages, les informations du compte, les tickets et images, les budgets et objectifs, les réponses signalées et les copies de recherche sont supprimés définitivement ; c’est irréversible. Tu peux aussi supprimer les tickets un par un. Si tu n’as plus accès à l’application, envoie ta demande de suppression depuis ton adresse enregistrée à destek@receiptiqapp.com.',
      },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    lastUpdated: 'Последнее обновление: декабрь 2026',
    sections: [
      {
        heading: '1. Собираемые данные',
        body: 'ReceiptIQ собирает ваше имя, адрес электронной почты, город, фото профиля и данные о чеках/расходах (включая фотографии чеков и извлечённые из них суммы, даты и информацию о продавце). Эта информация используется исключительно для обеспечения функциональности приложения.',
      },
      {
        heading: '2. Использование данных',
        body: 'ReceiptIQ собирает имя, адрес электронной почты, город, по желанию номер телефона и фото профиля, а также данные о чеках и расходах (включая фотографии чеков и считанные с них сумму, дату и магазин). Обрабатываются также введённые вами бюджеты, цели накоплений, регулярные операции и метки, токен уведомлений устройства, ваш выбор относительно ИИ и сообщения ассистенту. Сообщения ассистенту не хранятся на наших серверах; сохраняется только ответ, на который вы пожаловались, вместе с вопросом.',
      },
      {
        heading: '3. Безопасность данных',
        body: 'Данные используются для анализа расходов, контроля бюджета и персонализации.\n\nСервисы ИИ используются только с вашего разрешения в приложении:\n• Фотографии чеков отправляются в Google Cloud Vision для распознавания текста.\n• При сохранении чека его текст (или название магазина и категория) отправляется в OpenAI для поиска; поисковая копия хранится в Qdrant Cloud.\n• При использовании ассистента вопрос, последние сообщения и сводка расходов отправляются в OpenAI для ответа.\nОтключить это можно в разделе Настройки → Функции ИИ; после этого данные в эти сервисы не отправляются, а поисковые копии удаляются. Без разрешения расходы можно добавлять вручную.\n\nДругие поставщики услуг: данные размещаются на серверах Railway; письма отправляются через Resend, push-уведомления — через Expo и сервисы уведомлений Apple/Google. Эти серверы могут находиться за границей (включая США). При входе через Apple мы получаем только данные для подтверждения личности. Данные не передаются для маркетинга и никогда не продаются.',
      },
      {
        heading: '4. Хранение данных',
        body: 'При удалении аккаунта все ваши личные данные и чеки удаляются навсегда. Это действие необратимо.',
      },
      {
        heading: '5. Ваши права',
        body: 'Вы имеете право на доступ, исправление и удаление своих персональных данных. Свяжитесь с нами через приложение.',
      },
      {
        heading: '6. Контакты',
        body: 'Данные хранятся, пока открыт ваш аккаунт. При удалении аккаунта в настройках данные аккаунта, чеки и изображения, бюджеты и цели, отправленные жалобы и поисковые копии удаляются безвозвратно. Чеки можно удалять и по одному. Если доступа к приложению нет, отправьте запрос на удаление со своего зарегистрированного адреса на destek@receiptiqapp.com.',
      },
    ],
  },
};

const TERMS_CONTENT = {
  tr: {
    title: 'Kullanım Koşulları',
    lastUpdated: 'Son güncelleme: Mayıs 2026',
    sections: [
      {
        heading: '1. Hizmetin Kapsamı',
        body: 'ReceiptIQ, kişisel harcamalarınızı takip etmenize ve bütçenizi yönetmenize yardımcı olan bir mobil uygulamadır. Uygulama yalnızca kişisel kullanım amacıyla sunulmaktadır.',
      },
      {
        heading: '2. Hesap Sorumluluğu',
        body: 'Hesabınızın güvenliğinden siz sorumlusunuz. Şifrenizi kimseyle paylaşmayın. Hesabınızda gerçekleşen tüm işlemlerden siz sorumlu tutulursunuz.',
      },
      {
        heading: '3. Kabul Edilemez Kullanım',
        body: 'Uygulamayı yasadışı amaçlarla, başkalarına zarar verecek şekilde veya sistemin bütünlüğünü bozacak biçimde kullanamazsınız.',
      },
      {
        heading: '4. Hizmet Değişiklikleri',
        body: 'ReceiptIQ, önceden bildirimde bulunarak veya bulunmaksızın uygulama özelliklerini değiştirme ya da sonlandırma hakkını saklı tutar.',
      },
      {
        heading: '5. Sorumluluk Sınırı',
        body: 'ReceiptIQ, uygulama kullanımından doğabilecek dolaylı zararlardan sorumlu tutulamaz. Finansal kararlarınız için lütfen profesyonel danışmanlık alın.',
      },
      {
        heading: '6. İletişim',
        body: 'Kullanım koşullarına ilişkin sorularınız için: destek@receiptiqapp.com',
      },
    ],
  },
  en: {
    title: 'Terms of Service',
    lastUpdated: 'Last updated: May 2026',
    sections: [
      {
        heading: '1. Scope of Service',
        body: 'ReceiptIQ is a mobile application that helps you track personal expenses and manage your budget. The app is provided for personal use only.',
      },
      {
        heading: '2. Account Responsibility',
        body: 'You are responsible for the security of your account. Do not share your password with anyone. You are responsible for all activity that occurs under your account.',
      },
      {
        heading: '3. Prohibited Use',
        body: 'You may not use the app for illegal purposes, in ways that harm others, or in ways that compromise the integrity of the system.',
      },
      {
        heading: '4. Service Changes',
        body: 'ReceiptIQ reserves the right to modify or discontinue app features with or without notice.',
      },
      {
        heading: '5. Limitation of Liability',
        body: 'ReceiptIQ cannot be held liable for indirect damages arising from the use of the app. Please seek professional advice for financial decisions.',
      },
      {
        heading: '6. Contact',
        body: 'For questions about our terms of service: destek@receiptiqapp.com',
      },
    ],
  },
  de: {
    title: 'Nutzungsbedingungen',
    lastUpdated: 'Zuletzt aktualisiert: Mai 2026',
    sections: [
      {
        heading: '1. Leistungsumfang',
        body: 'ReceiptIQ ist eine mobile Anwendung, die Ihnen hilft, persönliche Ausgaben zu verfolgen und Ihr Budget zu verwalten. Die App wird ausschließlich für den persönlichen Gebrauch bereitgestellt.',
      },
      {
        heading: '2. Kontoverantwortung',
        body: 'Sie sind für die Sicherheit Ihres Kontos verantwortlich. Teilen Sie Ihr Passwort mit niemandem. Sie sind für alle Aktivitäten verantwortlich, die unter Ihrem Konto stattfinden.',
      },
      {
        heading: '3. Unzulässige Nutzung',
        body: 'Sie dürfen die App nicht für illegale Zwecke, auf eine Weise, die anderen schadet, oder auf eine Weise nutzen, die die Integrität des Systems gefährdet.',
      },
      {
        heading: '4. Änderungen des Dienstes',
        body: 'ReceiptIQ behält sich das Recht vor, App-Funktionen mit oder ohne Vorankündigung zu ändern oder einzustellen.',
      },
      {
        heading: '5. Haftungsbeschränkung',
        body: 'ReceiptIQ haftet nicht für indirekte Schäden, die aus der Nutzung der App entstehen. Bitte holen Sie professionellen Rat für finanzielle Entscheidungen ein.',
      },
      {
        heading: '6. Kontakt',
        body: 'Bei Fragen zu unseren Nutzungsbedingungen: destek@receiptiqapp.com',
      },
    ],
  },
  fr: {
    title: 'Conditions d\'utilisation',
    lastUpdated: 'Dernière mise à jour : mai 2026',
    sections: [
      {
        heading: '1. Portée du service',
        body: 'ReceiptIQ est une application mobile qui vous aide à suivre vos dépenses personnelles et à gérer votre budget. L\'application est fournie à des fins personnelles uniquement.',
      },
      {
        heading: '2. Responsabilité du compte',
        body: 'Vous êtes responsable de la sécurité de votre compte. Ne partagez votre mot de passe avec personne. Vous êtes responsable de toutes les activités qui se produisent sous votre compte.',
      },
      {
        heading: '3. Utilisation interdite',
        body: 'Vous ne pouvez pas utiliser l\'application à des fins illégales, d\'une manière nuisible aux autres ou compromettant l\'intégrité du système.',
      },
      {
        heading: '4. Modifications du service',
        body: 'ReceiptIQ se réserve le droit de modifier ou d\'interrompre les fonctionnalités de l\'application avec ou sans préavis.',
      },
      {
        heading: '5. Limitation de responsabilité',
        body: 'ReceiptIQ ne peut être tenu responsable des dommages indirects résultant de l\'utilisation de l\'application. Veuillez consulter un professionnel pour vos décisions financières.',
      },
      {
        heading: '6. Contact',
        body: 'Pour toute question sur nos conditions d\'utilisation : destek@receiptiqapp.com',
      },
    ],
  },
  ru: {
    title: 'Условия использования',
    lastUpdated: 'Последнее обновление: май 2026',
    sections: [
      {
        heading: '1. Объём услуг',
        body: 'ReceiptIQ — мобильное приложение для отслеживания личных расходов и управления бюджетом. Приложение предназначено только для личного использования.',
      },
      {
        heading: '2. Ответственность за аккаунт',
        body: 'Вы несёте ответственность за безопасность своего аккаунта. Не сообщайте пароль никому. Вы несёте ответственность за все действия, совершённые в вашем аккаунте.',
      },
      {
        heading: '3. Запрещённое использование',
        body: 'Вы не можете использовать приложение в незаконных целях, способами, наносящими вред другим или нарушающими целостность системы.',
      },
      {
        heading: '4. Изменения сервиса',
        body: 'ReceiptIQ оставляет за собой право изменять или прекращать работу функций приложения с уведомлением или без него.',
      },
      {
        heading: '5. Ограничение ответственности',
        body: 'ReceiptIQ не несёт ответственности за косвенный ущерб, возникший в результате использования приложения. Пожалуйста, обращайтесь к профессионалам по финансовым вопросам.',
      },
      {
        heading: '6. Контакты',
        body: 'По вопросам об условиях использования: destek@receiptiqapp.com',
      },
    ],
  },
};

function PolicyScreen({ navigation, route }) {
  const { type } = route.params; // 'privacy' | 'terms'
  const { colors } = useTheme();
  const { language } = useLanguage();

  const content = useMemo(() => {
    const source = type === 'privacy' ? PRIVACY_CONTENT : TERMS_CONTENT;
    return source[language] || source.en;
  }, [type, language]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: s(20), paddingBottom: vs(12) }}>
        <TouchableOpacity
          testID="policy-back-button"
          onPress={() => navigation.goBack()}
          style={{ backgroundColor: colors.card, padding: s(8), borderRadius: s(12), marginRight: s(16) }}
        >
          <Ionicons name="chevron-back" size={24} color={colors.textMain} />
        </TouchableOpacity>
        <Text style={{ fontSize: ms(20), fontWeight: '800', color: colors.textMain, flex: 1 }}>
          {content.title}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: s(20), paddingTop: vs(4) }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={{ fontSize: ms(12), color: colors.textSecondary, marginBottom: vs(24) }}>
          {content.lastUpdated}
        </Text>

        {content.sections.map((section, index) => (
          <View key={index} style={{ marginBottom: vs(24) }}>
            <Text style={{ fontSize: ms(15), fontWeight: '700', color: colors.textMain, marginBottom: vs(8) }}>
              {section.heading}
            </Text>
            <Text style={{ fontSize: ms(14), color: colors.textSecondary, lineHeight: vs(22) }}>
              {section.body}
            </Text>
          </View>
        ))}

        <View style={{
          marginTop: vs(8), padding: s(16), borderRadius: s(16),
          backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
        }}>
          <Text style={{ fontSize: ms(12), color: colors.textSecondary, textAlign: 'center', lineHeight: vs(18) }}>
            ReceiptIQ © 2026 — destek@receiptiqapp.com
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default PolicyScreen;
