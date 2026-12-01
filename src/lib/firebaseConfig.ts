// Configuração do app web do projeto Firebase "dados-mercado-781d5".
// Ela não é secreta: quem protege os dados são as regras do Firestore (firestore.rules).
// Para apontar para outro projeto, defina as variáveis EXPO_PUBLIC_FIREBASE_* no .env.
const env = process.env;
export const firebaseConfig = {
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCBHDBTMowWMC8sytt-X9FdYF1ndhKVo4k',
  authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'dados-mercado-781d5.firebaseapp.com',
  projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'dados-mercado-781d5',
  storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'dados-mercado-781d5.firebasestorage.app',
  messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '606810322687',
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:606810322687:web:dccf73ce430b22af6cfeca',
};
export const firebaseConfigured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
