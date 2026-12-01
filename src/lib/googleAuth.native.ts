// Login Google no Android/iOS: conta Google do aparelho -> credencial do Firebase.
// Requer build de desenvolvimento (não roda no Expo Go). Veja o README.
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { GoogleAuthProvider, signInWithCredential, signOut } from 'firebase/auth';
import { auth } from './firebase';

GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });

export async function signInWithGoogle() {
  await GoogleSignin.hasPlayServices();
  const res = await GoogleSignin.signIn();
  if (res.type !== 'success') return;
  if (!res.data.idToken) throw new Error('O Google não devolveu o token de identidade. Confira EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.');
  await signInWithCredential(auth, GoogleAuthProvider.credential(res.data.idToken));
}
export async function signOutAll() {
  try { await GoogleSignin.signOut(); } catch {}
  await signOut(auth);
}
