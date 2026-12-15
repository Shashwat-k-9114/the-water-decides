// Prepared translations for the canonical operator messages.
// Status: prepared by the author, not yet reviewed by native speakers. The UI says so.
export type Lang = "en" | "hi" | "kn" | "ta";
export const LANGS: { id: Lang; name: string; native: string }[] = [
  { id: "en", name: "English", native: "English" },
  { id: "hi", name: "Hindi", native: "हिन्दी" },
  { id: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { id: "ta", name: "Tamil", native: "தமிழ்" },
];
export const TRANSLATION_STATUS = "Prepared translations. Not yet reviewed by native speakers.";

type Msg = Record<Lang, string>;
export const MESSAGES: Record<string, Msg> = {
  alert: {
    en: "Line 3: flow at meter FM-07 is still high after the cleaning cycle ended. Possible cause: CIP return valve V-12 left open. Please inspect.",
    hi: "लाइन 3: सफ़ाई चक्र खत्म होने के बाद भी मीटर FM-07 पर बहाव ज़्यादा है। संभावित कारण: CIP रिटर्न वाल्व V-12 खुला रह गया है। कृपया जाँच करें।",
    kn: "ಲೈನ್ 3: ಸ್ವಚ್ಛತಾ ಚಕ್ರ ಮುಗಿದ ನಂತರವೂ ಮೀಟರ್ FM-07 ನಲ್ಲಿ ನೀರಿನ ಹರಿವು ಹೆಚ್ಚಾಗಿದೆ. ಸಂಭವನೀಯ ಕಾರಣ: CIP ರಿಟರ್ನ್ ವಾಲ್ವ್ V-12 ತೆರೆದಿರಬಹುದು. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.",
    ta: "லைன் 3: சுத்தம் செய்யும் சுழற்சி முடிந்த பிறகும் மீட்டர் FM-07 இல் நீர் ஓட்டம் அதிகமாக உள்ளது. சாத்தியமான காரணம்: CIP ரிட்டர்ன் வால்வு V-12 திறந்திருக்கலாம். தயவுசெய்து சரிபார்க்கவும்.",
  },
  btnSeen: { en: "Seen", hi: "देख लिया", kn: "ನೋಡಿದೆ", ta: "பார்த்தேன்" },
  btnFixed: { en: "Fixed", hi: "ठीक किया", kn: "ಸರಿಪಡಿಸಿದೆ", ta: "சரிசெய்தேன்" },
  ack: { en: "Seen, on my way.", hi: "देख लिया, जा रहा हूँ।", kn: "ನೋಡಿದೆ, ಹೋಗುತ್ತಿದ್ದೇನೆ.", ta: "பார்த்தேன், போகிறேன்." },
  correction: { en: "Closed V-12.", hi: "V-12 बंद कर दिया।", kn: "V-12 ಮುಚ್ಚಿದ್ದೇನೆ.", ta: "V-12 ஐ மூடிவிட்டேன்." },
  pending: {
    en: "Thanks. Waiting for FM-07 to return to normal before closing the alert.",
    hi: "धन्यवाद। अलर्ट बंद करने से पहले FM-07 के सामान्य होने का इंतज़ार है।",
    kn: "ಧನ್ಯವಾದ. ಅಲರ್ಟ್ ಮುಚ್ಚುವ ಮೊದಲು FM-07 ಸಾಮಾನ್ಯಕ್ಕೆ ಬರುವುದನ್ನು ಕಾಯಲಾಗುತ್ತಿದೆ.",
    ta: "நன்றி. எச்சரிக்கையை மூடுவதற்கு முன் FM-07 இயல்பு நிலைக்கு வர காத்திருக்கிறோம்.",
  },
  closed: {
    en: "FM-07 flow is back to normal. Alert closed.",
    hi: "FM-07 का बहाव सामान्य हो गया है। अलर्ट बंद।",
    kn: "FM-07 ಹರಿವು ಸಾಮಾನ್ಯ ಸ್ಥಿತಿಗೆ ಬಂದಿದೆ. ಅಲರ್ಟ್ ಮುಚ್ಚಲಾಗಿದೆ.",
    ta: "FM-07 ஓட்டம் இயல்பு நிலைக்கு திரும்பியது. எச்சரிக்கை மூடப்பட்டது.",
  },
  escalation: {
    en: "No acknowledgement in 10 minutes. Escalated to the plant head.",
    hi: "10 मिनट में कोई जवाब नहीं। प्लांट हेड को सूचित किया गया।",
    kn: "10 ನಿಮಿಷಗಳಲ್ಲಿ ಪ್ರತಿಕ್ರಿಯೆ ಇಲ್ಲ. ಪ್ಲಾಂಟ್ ಹೆಡ್‌ಗೆ ತಿಳಿಸಲಾಗಿದೆ.",
    ta: "10 நிமிடங்களில் பதில் இல்லை. ஆலைத் தலைவருக்கு தெரிவிக்கப்பட்டது.",
  },
  summary: {
    en: "Line 3, night of 16 Dec: after the cleaning cycle ended at 2:14 a.m., flow at FM-07 stayed high. The operator closed V-12 at 2:38 a.m. and flow returned to normal by 2:44 a.m. About 8 kL of water was lost.",
    hi: "लाइन 3, 16 दिसंबर की रात: सुबह 2:14 बजे सफ़ाई चक्र खत्म होने के बाद FM-07 पर बहाव ज़्यादा बना रहा। ऑपरेटर ने 2:38 बजे V-12 बंद किया और 2:44 बजे तक बहाव सामान्य हो गया। लगभग 8 kL पानी बर्बाद हुआ।",
    kn: "ಲೈನ್ 3, ಡಿಸೆಂಬರ್ 16ರ ರಾತ್ರಿ: ಬೆಳಿಗ್ಗೆ 2:14ಕ್ಕೆ ಸ್ವಚ್ಛತಾ ಚಕ್ರ ಮುಗಿದ ನಂತರ FM-07 ನಲ್ಲಿ ಹರಿವು ಹೆಚ್ಚಾಗಿಯೇ ಇತ್ತು. ಆಪರೇಟರ್ 2:38ಕ್ಕೆ V-12 ಮುಚ್ಚಿದರು ಮತ್ತು 2:44ರ ಹೊತ್ತಿಗೆ ಹರಿವು ಸಾಮಾನ್ಯವಾಯಿತು. ಸುಮಾರು 8 kL ನೀರು ವ್ಯರ್ಥವಾಯಿತು.",
    ta: "லைன் 3, டிசம்பர் 16 இரவு: அதிகாலை 2:14க்கு சுத்தம் செய்யும் சுழற்சி முடிந்த பிறகும் FM-07 இல் ஓட்டம் அதிகமாகவே இருந்தது. இயக்குநர் 2:38க்கு V-12 ஐ மூடினார்; 2:44க்குள் ஓட்டம் இயல்பு நிலைக்கு திரும்பியது. சுமார் 8 kL நீர் வீணானது.",
  },
};

export const SCRIPT_RANGES: Record<Lang, RegExp> = {
  en: /[A-Za-z]/, hi: /[ऀ-ॿ]/, kn: /[ಀ-೿]/, ta: /[஀-௿]/,
};
