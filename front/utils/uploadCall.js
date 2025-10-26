import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, addDoc, setDoc, getDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// Your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDQdrOoPgaNjdY5Jmgq4ubYMuTCwkKes20",
  authDomain: "cal-hacks-a6262.firebaseapp.com",
  projectId: "cal-hacks-a6262",
  storageBucket: "cal-hacks-a6262.firebasestorage.app",
  messagingSenderId: "264821095154",
  appId: "1:264821095154:web:f6b4a1a1e10f9555e06e6b",
  measurementId: "G-54D69KS936"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

// Upload a call to Firebase (using name as identifier)
async function uploadCall(userName, transcript, audioFile, aiAdviceTranscript, bodyAnalysisTranscript, videoFile) {

  // Use the name as the document ID (replace spaces with underscores)
  const userId = userName.toLowerCase().replace(/\s+/g, '_');

  // Check if this user already exists
  const userDoc = doc(db, 'users', userId);
  const userSnapshot = await getDoc(userDoc);

  if (userSnapshot.exists()) {
    // User already exists - send warning
    return {
      error: true,
      message: `The name "${userName}" is already taken. Please try a different name.`
    };
  }

  // Create the new user document
  await setDoc(userDoc, { name: userName });

  // Generate unique names for storage
  const timestamp = Date.now();
  const audioFileName = `audio_${timestamp}.webm`;
  const videoFileName = `video_${timestamp}.mp4`;

  // Upload audio to Firebase Storage
  const audioRef = ref(storage, `users/${userId}/calls/${audioFileName}`);
  await uploadBytes(audioRef, audioFile);
  const audioURL = await getDownloadURL(audioRef);

  // Upload video to Firebase Storage
  const videoRef = ref(storage, `users/${userId}/calls/${videoFileName}`);
  await uploadBytes(videoRef, videoFile);
  const videoURL = await getDownloadURL(videoRef);

  // Create the call document
  const callData = {
    transcript: transcript,
    audioURL: audioURL,
    aiAdviceTranscript: aiAdviceTranscript,
    bodyAnalysisTranscript: bodyAnalysisTranscript,
    videoURL: videoURL,
    createdAt: new Date()
  };

  // Add to Firestore
  const callsCollection = collection(userDoc, 'calls');
  const newCallDoc = await addDoc(callsCollection, callData);

  return {
    error: false,
    callId: newCallDoc.id,
    audioURL: audioURL,
    videoURL: videoURL
  };
}

export default uploadCall;