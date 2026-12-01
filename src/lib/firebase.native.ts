// Inicialização do Firebase no Android/iOS, com a sessão guardada no aparelho.
import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, Persistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firebaseConfig } from './firebaseConfig';

// getReactNativePersistence existe só no build React Native do Firebase; os tipos públicos não o declaram.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getReactNativePersistence } = require('firebase/auth') as { getReactNativePersistence: (s: unknown) => Persistence };

const first = !getApps().length;
export const app = first ? initializeApp(firebaseConfig) : getApp();
export const auth = first ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) }) : getAuth(app);
export const db = getFirestore(app);
