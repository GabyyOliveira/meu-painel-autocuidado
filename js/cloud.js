// Conexão com o Firebase: login com Google e banco Firestore (com cópia offline)
import {
  initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  onAuthStateChanged, signOut, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
} from './vendor/firebase.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCg6Jz6xKzFrm7ARABknk76eh0MXWU0hnY',
  authDomain: 'meu-painel-autocuidado.firebaseapp.com',
  projectId: 'meu-painel-autocuidado',
  storageBucket: 'meu-painel-autocuidado.firebasestorage.app',
  messagingSenderId: '320963194391',
  appId: '1:320963194391:web:72294602cf98984a31b652',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'pt';

// Guarda os dados também no aparelho: o app abre e funciona sem internet
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

export async function login() {
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    // Alguns celulares bloqueiam a janela; aí usamos o redirecionamento
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
      await signInWithRedirect(auth, provider);
    } else throw e;
  }
}

export const logout = () => signOut(auth);
export const onUser = cb => onAuthStateChanged(auth, cb);
getRedirectResult(auth).catch(() => {});
