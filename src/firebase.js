import { initializeApp } from 'firebase/app'
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
let cached = null
export async function initFirebase(){ if(cached) return cached; let config = window.__firebase_config; if(!config){ const res = await fetch('/firebase-config.json'); config = await res.json(); } const app = initializeApp(config); const auth = getAuth(app); const db = getFirestore(app); await new Promise(r => onAuthStateChanged(auth, () => r())); if(!auth.currentUser) await signInAnonymously(auth); cached={app,auth,db}; return cached; }
export async function adminSignIn(email,password){ const {auth}=await initFirebase(); const cred=await signInWithEmailAndPassword(auth,email,password); return cred.user; }
export async function doSignOut(){ const {auth}=await initFirebase(); await signOut(auth); }
