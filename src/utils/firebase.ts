// utils/firebase.ts
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export const getFirebaseAdminDb = () => {
  const existingApp = getApps().find((app) => app.name === "[DEFAULT]");

  if (existingApp) {
    return getFirestore(existingApp);
  }

  if (
    !process.env.FIREBASE_PROJECT_ID ||
    !process.env.FIREBASE_CLIENT_EMAIL ||
    !process.env.FIREBASE_PRIVATE_KEY
  ) {
    console.warn("Firebase credentials chưa đầy đủ → bỏ qua Firestore");
    return null;
  }

  try {
    const app = initializeApp(
      {
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
        }),
      },
      "[DEFAULT]"
    );

    console.log("Firebase Admin SDK initialized (new instance)");
    return getFirestore(app);
  } catch (error: any) {
    console.error("Lỗi khởi tạo Firebase Admin:", error.message);
    return null;
  }
};
