import { initializeApp } from "firebase/app";
import {
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAvQLIEttCX4-X8i5pBBPzwcA9dAxb3IV4",
  authDomain: "natsunote-family-2026.firebaseapp.com",
  projectId: "natsunote-family-2026",
  storageBucket: "natsunote-family-2026.firebasestorage.app",
  messagingSenderId: "1094904413843",
  appId: "1:1094904413843:web:b327cc105ed0c7d2879766",
};

const firebaseApp = initializeApp(firebaseConfig);
const firestore = getFirestore(firebaseApp);
const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function cleanCode(code: string) {
  return code.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function encryptionKey(code: string) {
  const material = new TextEncoder().encode(`natsu-quest-family:${cleanCode(code)}`);
  const digest = await crypto.subtle.digest("SHA-256", material);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptState(code: string, state: unknown) {
  const key = await encryptionKey(code);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(state));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
  };
}

async function decryptState<T>(code: string, ciphertext: string, iv: string) {
  const key = await encryptionKey(code);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(iv) },
    key,
    base64ToBytes(ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(decrypted)) as T;
}

export function formatFamilyCode(code: string) {
  return cleanCode(code).replace(/(.{4})(?=.)/g, "$1-");
}

export function normalizeFamilyCode(code: string) {
  return cleanCode(code);
}

export function newFamilyCode() {
  const random = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(random, (byte) => codeAlphabet[byte % codeAlphabet.length]).join("");
}

export async function createFamily<T>(state: T) {
  const code = newFamilyCode();
  await saveFamily(code, state);
  return code;
}

export async function loadFamily<T>(rawCode: string) {
  const code = cleanCode(rawCode);
  if (code.length !== 32) throw new Error("家族コードは32文字です。");
  const snapshot = await getDoc(doc(firestore, "families", code));
  if (!snapshot.exists()) throw new Error("家族コードが見つかりません。");
  const data = snapshot.data();
  try {
    return await decryptState<T>(code, String(data.ciphertext), String(data.iv));
  } catch {
    throw new Error("家族データを安全に読み込めませんでした。元のデータは消えていません。家族コードを確認してください。");
  }
}

export async function saveFamily<T>(rawCode: string, state: T) {
  const code = cleanCode(rawCode);
  if (code.length !== 32) throw new Error("家族コードが正しくありません。");
  const encrypted = await encryptState(code, state);
  await setDoc(doc(firestore, "families", code), {
    ...encrypted,
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeFamily<T>(
  rawCode: string,
  onData: (state: T) => void,
  onError: (message: string) => void,
) {
  const code = cleanCode(rawCode);
  return onSnapshot(
    doc(firestore, "families", code),
    async (snapshot) => {
      if (!snapshot.exists()) return;
      try {
        const data = snapshot.data();
        onData(await decryptState<T>(code, String(data.ciphertext), String(data.iv)));
      } catch {
        onError("家族データを読み込めませんでした。家族コードを確認してください。");
      }
    },
    () => onError("同期できませんでした。通信状態を確認してください。"),
  );
}
