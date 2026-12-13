/**
 * UI languages for the quick-call rail: English plus the 10 most-spoken
 * Indian languages (2024 speaker estimates, incl. L2/L3):
 * Hindi, Bengali, Telugu, Marathi, Tamil, Urdu, Gujarati, Kannada, Malayalam, Odia.
 *
 * Each language carries its own SOS tile labels and three example report
 * templates (flood / fire / shelter), so picking a language localises the
 * rail and loads that language's examples into the Analyse panel.
 * Phone numbers are never translated — they stay digit-for-digit.
 */
export type LanguageId = 'en' | 'hi' | 'bn' | 'te' | 'mr' | 'ta' | 'ur' | 'gu' | 'kn' | 'ml' | 'or';

export interface UiLanguage {
  id: LanguageId;
  /** Endonym (language's own name) — shown in the selector so native readers find it instantly. */
  nativeName: string;
  /** English name — second line in the selector. */
  label: string;
  /** BCP-47 tag, also used for speech synthesis / recognition locales. */
  locale: string;
  quickCalls: string;
  impactDashboard: string;
  noReportsYet: string;
  topCategory: string;
  languageWord: string;
  resolvedWord: string;
  sosTiles: { label: string; sub: string }[];
  templates: { label: string; text: string }[];
}

export const SUPPORTED_LANGUAGES: readonly UiLanguage[] = [
  {
    id: 'en',
    nativeName: 'English',
    label: 'English',
    locale: 'en-IN',
    quickCalls: 'Quick emergency calls',
    impactDashboard: 'Your impact dashboard',
    noReportsYet: 'No reports yet — analyse your first situation below and this dashboard will light up with live counts.',
    topCategory: 'Most reported right now:',
    languageWord: 'Language',
    resolvedWord: 'cases resolved',
    sosTiles: [
      { label: 'Emergency', sub: '112 • All services' },
      { label: 'Ambulance', sub: '108 • Medical' },
      { label: 'Fire', sub: '101 • Fire brigade' },
      { label: 'Flood / Disaster', sub: '1078 • NDMA' },
      { label: 'Women safety', sub: '181 • 24×7 helpline' },
      { label: 'Child in danger', sub: '1098 • Childline' },
    ],
    templates: [
      { label: 'Flood rescue template', text: 'Children are stuck near the school, roads are blocked and water levels are rising. We need a rescue boat urgently.' },
      { label: 'Fire template', text: 'Fire and thick smoke on the second floor of our apartment building. People are evacuating via stairs, one elderly woman is still inside.' },
      { label: 'Shelter template', text: 'About 40 families displaced after heavy rain, we need drinking water, food packets and a shelter space tonight.' },
    ],
  },
  {
    id: 'hi',
    nativeName: 'हिंदी',
    label: 'Hindi',
    locale: 'hi-IN',
    quickCalls: 'त्वरित आपातकालीन कॉल',
    impactDashboard: 'आपका प्रभाव डैशबोर्ड',
    noReportsYet: 'अभी कोई रिपोर्ट नहीं है — नीचे अपनी पहली स्थिति का विश्लेषण करें और यह डैशबोर्ड लाइव गणना से भर जाएगा।',
    topCategory: 'अभी सबसे अधिक रिपोर्ट:',
    languageWord: 'भाषा',
    resolvedWord: 'मामले हल हुए',
    sosTiles: [
      { label: 'आपातकाल', sub: '112 • सभी सेवाएँ' },
      { label: 'एम्बुलेंस', sub: '108 • चिकित्सा' },
      { label: 'आग', sub: '101 • अग्निशमन' },
      { label: 'बाढ़ / आपदा', sub: '1078 • NDMA' },
      { label: 'महिला सुरक्षा', sub: '181 • 24×7 हेल्पलाइन' },
      { label: 'बच्चे खतरे में', sub: '1098 • चाइल्डलाइन' },
    ],
    templates: [
      { label: 'बाढ़ बचाव टेम्पलेट', text: 'हमारे क्षेत्र में बाढ़ का पानी घरों में घुस गया है, बुजुर्ग और बच्चे फंसे हैं। तुरंत मदद चाहिए।' },
      { label: 'आग टेम्पलेट', text: 'हमारी इमारत की दूसरी मंज़िल पर आग और घना धुआँ है। लोग सीढ़ियों से उतर रहे हैं, एक बुजुर्ग महिला अंदर फंसी है।' },
      { label: 'आश्रय टेम्पलेट', text: 'भारी बारिश के बाद लगभग 40 परिवार विस्थापित हैं, हमें पीने का पानी, खाना और आज रात के लिए आश्रय चाहिए।' },
    ],
  },
  {
    id: 'bn',
    nativeName: 'বাংলা',
    label: 'Bengali',
    locale: 'bn-IN',
    quickCalls: 'দ্রুত জরুরি কল',
    impactDashboard: 'আপনার প্রভাব ড্যাশবোর্ড',
    noReportsYet: 'এখনও কোনো রিপোর্ট নেই — নীচে আপনার প্রথম পরিস্থিতি বিশ্লেষণ করুন এবং এই ড্যাশবোর্ড লাইভ গণনায় পূর্ণ হবে।',
    topCategory: 'এখন সবচেয়ে বেশি রিপোর্ট হয়েছে:',
    languageWord: 'ভাষা',
    resolvedWord: 'কেস সমাধান হয়েছে',
    sosTiles: [
      { label: 'জরুরি অবস্থা', sub: '112 • সব পরিষেবা' },
      { label: 'অ্যাম্বুলেন্স', sub: '108 • চিকিৎসা' },
      { label: 'আগুন', sub: '101 • দমকল' },
      { label: 'বন্যা / দুর্যোগ', sub: '1078 • NDMA' },
      { label: 'মহিলা সুরক্ষা', sub: '181 • 24×7 হেল্পলাইন' },
      { label: 'শিশু বিপদে', sub: '1098 • চাইল্ডলাইন' },
    ],
    templates: [
      { label: 'বন্যা উদ্ধার টেমপ্লেট', text: 'আমাদের এলাকায় বন্যার পানি ঘরে ঢুকেছে, বয়স্ক ও শিশুরা আটকে আছেন। অবিলম্বে সাহায্য দরকার।' },
      { label: 'আগুন টেমপ্লেট', text: 'আমাদের ভবনের দ্বিতীয় তলায় আগুন ও ঘন ধোঁয়া। মানুষ সিঁড়ি দিয়ে নামছে, এক বয়স্ক মহিলা এখনও ভিতরে আছেন।' },
      { label: 'আশ্রয় টেমপ্লেট', text: 'ভারী বৃষ্টির পর প্রায় ৪০টি পরিবার বাস্তুচ্যুত হয়েছে, আমাদের পানীয় জল, খাবার এবং আজ রাতে আশ্রয়ের প্রয়োজন।' },
    ],
  },
  {
    id: 'te',
    nativeName: 'తెలుగు',
    label: 'Telugu',
    locale: 'te-IN',
    quickCalls: 'త్వరిత అత్యవసర కాల్‌లు',
    impactDashboard: 'మీ ప్రభావ డ్యాష్‌బోర్డ్',
    noReportsYet: 'ఇంకా నివేదికలు లేవు — కింద మీ మొదటి పరిస్థితిని విశ్లేషించండి, ఈ డ్యాష్‌బోర్డ్ లైవ్ గణనలతో నిండిపోతుంది.',
    topCategory: 'ఇప్పుడు అత్యధికంగా నివేదించబడింది:',
    languageWord: 'భాష',
    resolvedWord: 'కేసులు పరిష్కరించబడ్డాయి',
    sosTiles: [
      { label: 'అత్యవసరం', sub: '112 • అన్ని సేవలు' },
      { label: 'అంబులెన్స్', sub: '108 • వైద్యం' },
      { label: 'అగ్ని', sub: '101 • అగ్నిమాపక' },
      { label: 'వరద / విపత్తు', sub: '1078 • NDMA' },
      { label: 'మహిళా భద్రత', sub: '181 • 24×7 హెల్ప్‌లైన్' },
      { label: 'పిల్లవాడు ప్రమాదంలో', sub: '1098 • చైల్డ్‌లైన్' },
    ],
    templates: [
      { label: 'వరద రక్షణ టెంప్లేట్', text: 'మా ప్రాంతంలో వరద నీరు ఇళ్లలోకి ప్రవేశించింది, వృద్ధులు మరియు పిల్లలు చిక్కుకున్నారు. తక్షణ సహాయం కావాలి.' },
      { label: 'అగ్ని టెంప్లేట్', text: 'మా భవనం రెండవ అంతస్తులో మంటలు మరియు దట్టమైన పొగ ఉంది. ప్రజలు మెట్ల ద్వారా దిగుతున్నారు, ఒక వృద్ధ మహిళ లోపలే ఉన్నారు.' },
      { label: 'ఆశ్రయ టెంప్లేట్', text: 'భారీ వర్షం తర్వాత సుమారు 40 కుటుంబాలు నిరాశ్రయులయ్యారు, మాకు త్రాగునీరు, ఆహారం మరియు ఈ రాత్రికి ఆశ్రయం కావాలి.' },
    ],
  },
  {
    id: 'mr',
    nativeName: 'मराठी',
    label: 'Marathi',
    locale: 'mr-IN',
    quickCalls: 'झटपट आणीबाणी कॉल',
    impactDashboard: 'तुमचा परिणाम डॅशबोर्ड',
    noReportsYet: 'अद्याप कोणतेही अहवाल नाहीत — खाली तुमची पहिली परिस्थिती विश्लेषित करा आणि हे डॅशबोर्ड थेट मोजणीसह उजळेल.',
    topCategory: 'सध्या सर्वाधिक अहवाल:',
    languageWord: 'भाषा',
    resolvedWord: 'प्रकरणे सोडवली',
    sosTiles: [
      { label: 'आणीबाणी', sub: '112 • सर्व सेवा' },
      { label: 'रुग्णवाहिका', sub: '108 • वैद्यकीय' },
      { label: 'आग', sub: '101 • अग्निशमन' },
      { label: 'पूर / आपत्ती', sub: '1078 • NDMA' },
      { label: 'महिला सुरक्षा', sub: '181 • 24×7 हेल्पलाइन' },
      { label: 'मूल धोक्यात', sub: '1098 • चाइल्डलाइन' },
    ],
    templates: [
      { label: 'पूर बचाव टेम्पलेट', text: 'आमच्या भागात पूराचे पाणी घरांमध्ये शिरले आहे, वृद्ध आणि मुले अडकले आहेत. तातडीची मदत हवी आहे.' },
      { label: 'आग टेम्पलेट', text: 'आमच्या इमारतीच्या दुसऱ्या मजल्यावर आग आणि दाट धूर आहे. लोक जिन्याने खाली उतरत आहेत, एक वृद्ध महिला अजून आत अडकलेली आहे.' },
      { label: 'आश्रय टेम्पलेट', text: 'जोरदार पावसामुळे सुमारे 40 कुटुंबे बेघर झाली आहेत, आम्हाला पिण्याचे पाणी, अन्न आणि आज रात्रीसाठी निवारा हवा आहे.' },
    ],
  },
  {
    id: 'ta',
    nativeName: 'தமிழ்',
    label: 'Tamil',
    locale: 'ta-IN',
    quickCalls: 'விரைவு அவசர அழைப்புகள்',
    impactDashboard: 'உங்கள் தாக்க டாஷ்போர்டு',
    noReportsYet: 'இன்னும் அறிக்கைகள் இல்லை — கீழே உங்கள் முதல் நிலைமையைப் பகுப்பாய்வு செய்யுங்கள், இந்த டாஷ்போர்டு நேரடி எண்ணிக்கைகளால் நிரம்பும்.',
    topCategory: 'இப்போது அதிகம் புகாரளிக்கப்பட்டது:',
    languageWord: 'மொழி',
    resolvedWord: 'வழக்குகள் தீர்க்கப்பட்டன',
    sosTiles: [
      { label: 'அவசரம்', sub: '112 • அனைத்து சேவைகள்' },
      { label: 'ஆம்புலன்ஸ்', sub: '108 • மருத்துவம்' },
      { label: 'தீ', sub: '101 • தீயணைப்பு' },
      { label: 'வெள்ளம் / பேரிடர்', sub: '1078 • NDMA' },
      { label: 'பெண்கள் பாதுகாப்பு', sub: '181 • 24×7 உதவி எண்' },
      { label: 'குழந்தை ஆபத்தில்', sub: '1098 • சைல்ட்லைன்' },
    ],
    templates: [
      { label: 'வெள்ள மீட்பு டெம்ப்ளேட்', text: 'எங்கள் பகுதியில் வெள்ள நீர் வீடுகளுக்குள் புகுந்துவிட்டது, முதியவர்களும் குழந்தைகளும் சிக்கிக்கொண்டுள்ளனர். உடனடி உதவி தேவை.' },
      { label: 'தீ டெம்ப்ளேட்', text: 'எங்கள் கட்டிடத்தின் இரண்டாவது மாடியில் தீ மற்றும் அடர்ந்த புகை உள்ளது. மக்கள் படிகள் வழியாக இறங்குகிறார்கள், ஒரு முதிய பெண் உள்ளே சிக்கியுள்ளார்.' },
      { label: 'தங்குமிட டெம்ப்ளேட்', text: 'கனமழைக்குப் பிறகு சுமார் 40 குடும்பங்கள் இடம்பெயர்ந்துள்ளன, எங்களுக்கு குடிநீர், உணவு மற்றும் இன்றிரவு தங்குமிடம் தேவை.' },
    ],
  },
  {
    id: 'ur',
    nativeName: 'اردو',
    label: 'Urdu',
    locale: 'ur-IN',
    quickCalls: 'فوری ہنگامی کالز',
    impactDashboard: 'آپ کا اثر ڈیش بورڈ',
    noReportsYet: 'ابھی کوئی رپورٹ نہیں ہے — نیچے اپنی پہلی صورتحال کا تجزیہ کریں اور یہ ڈیش بورڈ لائیو شمار سے بھر جائے گا۔',
    topCategory: 'ابھی سب سے زیادہ رپورٹ:',
    languageWord: 'زبان',
    resolvedWord: 'کیسز حل ہو گئے',
    sosTiles: [
      { label: 'ایمرجنسی', sub: '112 • تمام خدمات' },
      { label: 'ایمبولینس', sub: '108 • طبی' },
      { label: 'آگ', sub: '101 • فائر بریگیڈ' },
      { label: 'سیلاب / آفت', sub: '1078 • NDMA' },
      { label: 'خواتین کی حفاظت', sub: '181 • 24×7 ہیلپ لائن' },
      { label: 'بچہ خطرے میں', sub: '1098 • چائلڈ لائن' },
    ],
    templates: [
      { label: 'سیلاب بچاؤ ٹیمپلیٹ', text: 'ہمارے علاقے میں سیلاب کا پانی گھروں میں داخل ہو گیا ہے، بزرگ اور بچے پھنسے ہوئے ہیں۔ فوری مدد درکار ہے۔' },
      { label: 'آگ ٹیمپلیٹ', text: 'ہماری عمارت کی دوسری منزل پر آگ اور گہرا دھواں ہے۔ لوگ سیڑھیوں سے اتر رہے ہیں، ایک بزرگ خاتون ابھی بھی اندر پھنسی ہوئی ہیں۔' },
      { label: 'پناہ ٹیمپلیٹ', text: 'شدید بارش کے بعد تقریباً 40 خاندان بے گھر ہو گئے ہیں، ہمیں پینے کا پانی، کھانا اور آج رات کے لیے پناہ درکار ہے۔' },
    ],
  },
  {
    id: 'gu',
    nativeName: 'ગુજરાતી',
    label: 'Gujarati',
    locale: 'gu-IN',
    quickCalls: 'ઝડપી ઇમરજન્સી કૉલ',
    impactDashboard: 'તમારો પ્રભાવ ડેશબોર્ડ',
    noReportsYet: 'હજુ સુધી કોઈ અહેવાલ નથી — નીચે તમારી પ્રથમ પરિસ્થિતિનું વિશ્લેષણ કરો અને આ ડેશબોર્ડ લાઇવ ગણતરીઓથી ભરાશે.',
    topCategory: 'હાલ સૌથી વધુ અહેવાલ:',
    languageWord: 'ભાષા',
    resolvedWord: 'કેસો ઉકેલાયા',
    sosTiles: [
      { label: 'ઇમરજન્સી', sub: '112 • બધી સેવાઓ' },
      { label: 'એમ્બ્યુલન્સ', sub: '108 • તબીબી' },
      { label: 'આગ', sub: '101 • ફાયર બ્રિગેડ' },
      { label: 'પૂર / આપત્તિ', sub: '1078 • NDMA' },
      { label: 'મહિલા સલામતી', sub: '181 • 24×7 હેલ્પલાઇન' },
      { label: 'બાળક જોખમમાં', sub: '1098 • ચાઇલ્ડલાઇન' },
    ],
    templates: [
      { label: 'પૂર બચાવ નમૂનો', text: 'અમારા વિસ્તારમાં પૂરનું પાણી ઘરોમાં ઘૂસી ગયું છે, વૃદ્ધો અને બાળકો ફસાયેલા છે. તાત્કાલિક મદદ જોઈએ છે.' },
      { label: 'આગ નમૂનો', text: 'અમારી ઇમારતના બીજા માળે આગ અને ગાઢ ધુમાડો છે. લોકો સીડીઓથી નીચે ઉતરી રહ્યા છે, એક વૃદ્ધ મહિલા હજુ અંદર ફસાયેલી છે.' },
      { label: 'આશ્રય નમૂનો', text: 'ભારે વરસાદ પછી લગભગ 40 પરિવારો બેઘર થઈ ગયા છે, અમને પીવાનું પાણી, ખોરાક અને આજ રાત માટે આશ્રય જોઈએ છે.' },
    ],
  },
  {
    id: 'kn',
    nativeName: 'ಕನ್ನಡ',
    label: 'Kannada',
    locale: 'kn-IN',
    quickCalls: 'ಕ್ಷಿಪ್ರ ತುರ್ತು ಕರೆಗಳು',
    impactDashboard: 'ನಿಮ್ಮ ಪ್ರಭಾವ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    noReportsYet: 'ಇನ್ನೂ ಯಾವುದೇ ವರದಿಗಳಿಲ್ಲ — ಕೆಳಗೆ ನಿಮ್ಮ ಮೊದಲ ಪರಿಸ್ಥಿತಿಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ, ಈ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಲೈವ್ ಎಣಿಕೆಗಳಿಂದ ತುಂಬುತ್ತದೆ.',
    topCategory: 'ಈಗ ಅತ್ಯಂತ ಹೆಚ್ಚು ವರದಿಯಾಗಿದೆ:',
    languageWord: 'ಭಾಷೆ',
    resolvedWord: 'ಪ್ರಕರಣಗಳು ಬಗೆಹರಿದವು',
    sosTiles: [
      { label: 'ತುರ್ತು', sub: '112 • ಎಲ್ಲಾ ಸೇವೆಗಳು' },
      { label: 'ಆಂಬ್ಯುಲೆನ್ಸ್', sub: '108 • ವೈದ್ಯಕೀಯ' },
      { label: 'ಬೆಂಕಿ', sub: '101 • ಅಗ್ನಿಶಾಮಕ' },
      { label: 'ಪ್ರವಾಹ / ವಿಪತ್ತು', sub: '1078 • NDMA' },
      { label: 'ಮಹಿಳಾ ಸುರಕ್ಷತೆ', sub: '181 • 24×7 ಸಹಾಯವಾಣಿ' },
      { label: 'ಮಗು ಅಪಾಯದಲ್ಲಿ', sub: '1098 • ಚೈಲ್ಡ್‌ಲೈನ್' },
    ],
    templates: [
      { label: 'ಪ್ರವಾಹ ರಕ್ಷಣೆ ಟೆಂಪ್ಲೇಟ್', text: 'ನಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ಪ್ರವಾಹದ ನೀರು ಮನೆಗಳಿಗೆ ನುಗ್ಗಿದೆ, ವೃದ್ಧರು ಮತ್ತು ಮಕ್ಕಳು ಸಿಲುಕಿಕೊಂಡಿದ್ದಾರೆ. ತಕ್ಷಣದ ಸಹಾಯ ಬೇಕು.' },
      { label: 'ಬೆಂಕಿ ಟೆಂಪ್ಲೇಟ್', text: 'ನಮ್ಮ ಕಟ್ಟಡದ ಎರಡನೇ ಮಹಡಿಯಲ್ಲಿ ಬೆಂಕಿ ಮತ್ತು ದಟ್ಟ ಹೊಗೆ ಇದೆ. ಜನರು ಮೆಟ್ಟಿಲುಗಳ ಮೂಲಕ ಇಳಿಯುತ್ತಿದ್ದಾರೆ, ಒಬ್ಬ ವೃದ್ಧ ಮಹಿಳೆ ಒಳಗೆ ಸಿಲುಕಿಕೊಂಡಿದ್ದಾರೆ.' },
      { label: 'ಆಶ್ರಯ ಟೆಂಪ್ಲೇಟ್', text: 'ಭಾರೀ ಮಳೆಯ ನಂತರ ಸುಮಾರು 40 ಕುಟುಂಬಗಳು ನಿರಾಶ್ರಿತರಾಗಿದ್ದಾರೆ, ನಮಗೆ ಕುಡಿಯುವ ನೀರು, ಆಹಾರ ಮತ್ತು ಇಂದು ರಾತ್ರಿಗೆ ಆಶ್ರಯ ಬೇಕು.' },
    ],
  },
  {
    id: 'ml',
    nativeName: 'മലയാളം',
    label: 'Malayalam',
    locale: 'ml-IN',
    quickCalls: 'ദ്രുത അടിയന്തിര കോളുകൾ',
    impactDashboard: 'നിങ്ങളുടെ ആഘാത ഡാഷ്‌ബോർഡ്',
    noReportsYet: 'ഇതുവരെ റിപ്പോർട്ടുകളൊന്നുമില്ല — താഴെ നിങ്ങളുടെ ആദ്യ സാഹചര്യം വിശകലനം ചെയ്യൂ, ഈ ഡാഷ്‌ബോർഡ് തത്സമയ എണ്ണങ്ങളാൽ നിറയും.',
    topCategory: 'ഇപ്പോൾ ഏറ്റവും കൂടുതൽ റിപ്പോർട്ട് ചെയ്തത്:',
    languageWord: 'ഭാഷ',
    resolvedWord: 'പരിഹരിച്ച കേസുകൾ',
    sosTiles: [
      { label: 'അടിയന്തിരം', sub: '112 • എല്ലാ സേവനങ്ങളും' },
      { label: 'ആംബുലൻസ്', sub: '108 • വൈദ്യസഹായം' },
      { label: 'തീ', sub: '101 • ഫയർ ബ്രിഗേഡ്' },
      { label: 'വെള്ളപ്പൊക്കം / ദുരന്തം', sub: '1078 • NDMA' },
      { label: 'സ്ത്രീ സുരക്ഷ', sub: '181 • 24×7 ഹെൽപ്‌ലൈൻ' },
      { label: 'കുട്ടി അപകടത്തിൽ', sub: '1098 • ചൈൽഡ്‌ലൈൻ' },
    ],
    templates: [
      { label: 'വെള്ളപ്പൊക്ക രക്ഷാ ടെംപ്ലേറ്റ്', text: 'ഞങ്ങളുടെ പ്രദേശത്ത് വെള്ളപ്പൊക്ക വെള്ളം വീടുകളിലേക്ക് കയറി, പ്രായമായവരും കുട്ടികളും കുടുങ്ങി. ഉടനടി സഹായം വേണം.' },
      { label: 'തീ ടെംപ്ലേറ്റ്', text: 'ഞങ്ങളുടെ കെട്ടിടത്തിന്റെ രണ്ടാം നിലയിൽ തീയും കനത്ത പുകയുമുണ്ട്. ആളുകൾ പടികൾ വഴി ഇറങ്ങുകയാണ്, ഒരു പ്രായമായ സ്ത്രീ ഇപ്പോഴും അകത്ത് കുടുങ്ങിയിരിക്കുന്നു.' },
      { label: 'അഭയ ടെംപ്ലേറ്റ്', text: 'കനത്ത മഴയ്ക്ക് ശേഷം ഏകദേശം 40 കുടുംബങ്ങൾ കുടിയൊഴിപ്പിക്കപ്പെട്ടിരിക്കുന്നു, ഞങ്ങൾക്ക് കുടിവെള്ളവും ഭക്ഷണവും ഇന്ന് രാത്രിക്ക് അഭയവും വേണം.' },
    ],
  },
  {
    id: 'or',
    nativeName: 'ଓଡ଼ିଆ',
    label: 'Odia',
    locale: 'or-IN',
    quickCalls: 'ଦ୍ରୁତ ଜରୁରୀ କଲ୍',
    impactDashboard: 'ଆପଣଙ୍କ ପ୍ରଭାବ ଡ୍ୟାସବୋର୍ଡ',
    noReportsYet: 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ରିପୋର୍ଟ ନାହିଁ — ତଳେ ଆପଣଙ୍କ ପ୍ରଥମ ପରିସ୍ଥିତି ବିଶ୍ଳେଷଣ କରନ୍ତୁ, ଏହି ଡ୍ୟାସବୋର୍ଡ ଲାଇଭ୍ ଗଣନାରେ ପୂର୍ଣ୍ଣ ହେବ।',
    topCategory: 'ବର୍ତ୍ତମାନ ସର୍ବାଧିକ ରିପୋର୍ଟ:',
    languageWord: 'ଭାଷା',
    resolvedWord: 'ମାମଲା ସମାଧାନ',
    sosTiles: [
      { label: 'ଜରୁରୀ', sub: '112 • ସମସ୍ତ ସେବା' },
      { label: 'ଆମ୍ବୁଲାନ୍ସ', sub: '108 • ଚିକିତ୍ସା' },
      { label: 'ଅଗ୍ନି', sub: '101 • ଅଗ୍ନିଶମ' },
      { label: 'ବନ୍ୟା / ବିପର୍ଯ୍ୟୟ', sub: '1078 • NDMA' },
      { label: 'ମହିଳା ସୁରକ୍ଷା', sub: '181 • 24×7 ହେଲ୍ପଲାଇନ୍' },
      { label: 'ଶିଶୁ ବିପଦରେ', sub: '1098 • ଚାଇଲ୍ଡଲାଇନ୍' },
    ],
    templates: [
      { label: 'ବନ୍ୟା ଉଦ୍ଧାର ଟେମ୍ପଲେଟ୍', text: 'ଆମ ଅଞ୍ଚଳରେ ବନ୍ୟା ପାଣି ଘରକୁ ପଶିଯାଇଛି, ବୃଦ୍ଧ ଏବଂ ପିଲାମାନେ ଅଟକି ଅଛନ୍ତି। ତୁରନ୍ତ ସାହାଯ୍ୟ ଦରକାର।' },
      { label: 'ଅଗ୍ନି ଟେମ୍ପଲେଟ୍', text: 'ଆମ କୋଠାର ଦ୍ୱିତୀୟ ମହଲାରେ ଅଗ୍ନି ଏବଂ ଘନ ଧୂଆଁ ଅଛି। ଲୋକମାନେ ସିଡ଼ି ଦେଇ ତଳକୁ ଯାଉଛନ୍ତି, ଜଣେ ବୃଦ୍ଧ ମହିଳା ଏବେ ବି ଭିତରେ ଅଟକି ଅଛନ୍ତି।' },
      { label: 'ଆଶ୍ରୟ ଟେମ୍ପଲେଟ୍', text: 'ପ୍ରବଳ ବର୍ଷା ପରେ ପ୍ରାୟ ୪୦ଟି ପରିବାର ବିସ୍ଥାପିତ ହୋଇଛନ୍ତି, ଆମକୁ ପିଇବା ପାଣି, ଖାଦ୍ୟ ଏବଂ ଆଜି ରାତି ପାଇଁ ଆଶ୍ରୟ ଦରକାର।' },
    ],
  },
];

export const DEFAULT_LANGUAGE: LanguageId = 'en';

export function getLanguage(id: LanguageId): UiLanguage {
  return SUPPORTED_LANGUAGES.find((l) => l.id === id) ?? SUPPORTED_LANGUAGES[0];
}
