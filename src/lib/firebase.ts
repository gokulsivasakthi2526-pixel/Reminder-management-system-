import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore, collection, addDoc, query, where, onSnapshot, updateDoc, doc, deleteDoc, Timestamp, orderBy } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const googleProvider = new GoogleAuthProvider();

export async function signIn() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Auth error", error);
    throw error;
  }
}

export interface Reminder {
  id?: string;
  userId: string;
  task: string;
  time: Date;
  status: 'pending' | 'completed';
  priority: 'low' | 'medium' | 'high';
  createdAt: Date;
}

export const remindersCollection = collection(db, 'reminders');

export function subscribeToReminders(userId: string, status: 'pending' | 'completed', callback: (reminders: Reminder[]) => void) {
  const q = query(
    remindersCollection,
    where('userId', '==', userId),
    where('status', '==', status),
    orderBy(status === 'pending' ? 'time' : 'createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const reminders = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        time: (data.time as Timestamp).toDate(),
        createdAt: (data.createdAt as Timestamp).toDate()
      } as Reminder;
    });
    callback(reminders);
  });
}

export async function addReminder(reminder: Omit<Reminder, 'id'>) {
  return addDoc(remindersCollection, {
    ...reminder,
    time: Timestamp.fromDate(reminder.time),
    createdAt: Timestamp.fromDate(reminder.createdAt)
  });
}

export async function completeReminder(id: string) {
  const ref = doc(db, 'reminders', id);
  return updateDoc(ref, { status: 'completed' });
}

export async function deleteReminder(id: string) {
  const ref = doc(db, 'reminders', id);
  return deleteDoc(ref);
}
