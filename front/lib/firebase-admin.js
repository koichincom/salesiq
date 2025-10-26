import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK
if (!admin.apps.length) {
  try {
    // Using environment variables for configuration
    const privateKey = process.env.FIREBASE_PRIVATE_KEY
      ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n")
      : undefined;

    if (process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        privateKey) {

      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: privateKey,
        }),
      });

      console.log("Firebase Admin SDK initialized successfully");
    } else {
      console.warn("Firebase Admin SDK not initialized - missing environment variables");
      // Fall back to client SDK config if admin not available
    }
  } catch (error) {
    console.error("Error initializing Firebase Admin SDK:", error);
  }
}

// Export database and storage references
export const db = admin.apps.length > 0 ? admin.firestore() : null;
export const storage = admin.apps.length > 0 ? admin.storage() : null;
export const auth = admin.apps.length > 0 ? admin.auth() : null;

// Helper function to verify admin SDK is initialized
export const isAdminInitialized = () => admin.apps.length > 0;

export default admin;