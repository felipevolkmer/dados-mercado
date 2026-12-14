// Cadastro e login por e-mail e senha (web e celular).
import {
  EmailAuthProvider, createUserWithEmailAndPassword, inMemoryPersistence, initializeAuth, reauthenticateWithCredential, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updatePassword, updateProfile,
} from 'firebase/auth';
import { deleteApp, initializeApp } from 'firebase/app';
import { auth } from './firebase';
import { firebaseConfig } from './firebaseConfig';

auth.languageCode = 'pt-BR';

export async function signUpEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
  await sendEmailVerification(cred.user);
}
export async function signInEmail(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}
export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}
/**
 * Cadastro feito pelo master: cria a conta numa instância separada do Firebase, para o master
 * não ser desconectado. Devolve o uid; o perfil em /users é gravado depois, pela sessão do master.
 */
export async function criarContaPeloMaster(name: string, email: string, senha: string): Promise<string> {
  const sec = initializeApp(firebaseConfig, `cadastro-${Date.now()}`);
  try {
    const a2 = initializeAuth(sec, { persistence: inMemoryPersistence });
    const cred = await createUserWithEmailAndPassword(a2, email.trim().toLowerCase(), senha);
    if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
    await signOut(a2);
    return cred.user.uid;
  } finally { await deleteApp(sec).catch(() => {}); }
}

/** Troca de senha de quem entra com e-mail e senha: confirma a senha atual antes. */
export async function trocarSenha(atual: string, nova: string) {
  const u = auth.currentUser;
  if (!u?.email) throw new Error('sem-usuario');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, atual));
  await updatePassword(u, nova);
}

/** Senha temporária forte (atende à política), para o master repassar ao usuário. */
export function gerarSenhaTemporaria() {
  const g = (a: string) => a[Math.floor(Math.random() * a.length)];
  const M = 'ABCDEFGHJKLMNPQRSTUVWXYZ', m = 'abcdefghijkmnpqrstuvwxyz', n = '23456789', e = '@#$!%&*';
  const base = [g(M), g(m), g(n), g(e), ...Array.from({ length: 8 }, () => g(M + m + n))];
  return base.sort(() => Math.random() - 0.5).join('');
}

export async function resendVerification() {
  if (auth.currentUser) await sendEmailVerification(auth.currentUser);
}

/** Política de senha (a mesma configurada no Firebase Authentication). */
export const REGRAS_SENHA: { l: string; ok: (s: string) => boolean }[] = [
  { l: 'Pelo menos 8 caracteres', ok: s => s.length >= 8 },
  { l: 'Uma letra maiúscula', ok: s => /[A-Z]/.test(s) },
  { l: 'Uma letra minúscula', ok: s => /[a-z]/.test(s) },
  { l: 'Um número', ok: s => /[0-9]/.test(s) },
  // Mesma lista de caracteres especiais aceita pelo Firebase.
  { l: 'Um caractere especial (como @ # $ ! % & *)', ok: s => /[\^$*.[\]{}()?"!@#%&/\\,><':;|_~`]/.test(s) },
];
export const senhaForte = (s: string) => REGRAS_SENHA.every(r => r.ok(s));

/** Mensagens de erro do Firebase Auth em português. */
export function authError(e: any): string {
  const code: string = e?.code || '';
  const map: Record<string, string> = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/missing-password': 'Digite a senha.',
    'auth/weak-password': 'Senha fraca. Use pelo menos 8 caracteres, com letras maiúsculas e minúsculas, números e caracteres especiais.',
    'auth/password-does-not-meet-requirements': 'A senha não atende à política de segurança: pelo menos 8 caracteres, com letras maiúsculas e minúsculas, números e caracteres especiais (como @ # $ !). Se a sua senha é antiga, use “Esqueci minha senha” para criar uma nova.',
    'auth/email-already-in-use': 'Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci minha senha”.',
    'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de trocar a senha.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/user-disabled': 'Esta conta foi desativada.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
    'auth/network-request-failed': 'Sem conexão. Verifique a internet.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups para este site.',
    'auth/operation-not-allowed': 'Este método de login não está ativado no Firebase.',
    'auth/account-exists-with-different-credential': 'Este e-mail já está cadastrado com outro método. Entre com e-mail e senha.',
  };
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  return map[code] || 'Não foi possível concluir. Tente de novo.';
}
