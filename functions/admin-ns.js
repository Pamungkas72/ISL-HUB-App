// firebase-admin 14 menghapus API bernamespace (admin.firestore(), admin.auth(), ...); jembatan ini memulihkannya agar kode lama tetap jalan.
const admin = require("firebase-admin");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { getMessaging } = require("firebase-admin/messaging");
if (typeof admin.firestore !== "function") Object.assign(admin, { firestore: Object.assign(() => getFirestore(), { FieldValue, Timestamp }), auth: () => getAuth(), messaging: () => getMessaging() });
