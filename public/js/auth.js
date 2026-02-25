// ============================================================
// auth.js — Auth_Module
// Handles login and signup form submissions, client-side
// validation, Firebase Auth calls, and Firestore user doc creation.
// All functions are global (no ES modules) — loaded via <script> tag.
// Requirements: 2.1–2.8, 3.1–3.4
// ============================================================

// ---- Named Constants (Req 17.2) ----
var MIN_PASSWORD_LENGTH = 6;

/**
 * Authenticates a user with email and password via
 * firebase.auth().signInWithEmailAndPassword().
 * On success: redirects to dashboard.html.
 * On failure: displays the specific Firebase error message
 * via the Toast_System (showToast from app.js).
 *
 * Firestore queries: none (Firebase Auth only).
 *
 * @param {string} email - The user's email address.
 * @param {string} password - The user's password.
 * @returns {Promise<void>}
 */
async function handleLogin(email, password) {
  try {
    await auth.signInWithEmailAndPassword(email, password);
    window.location.href = "dashboard.html";
  } catch (error) {
    showToast(mapFirebaseAuthError(error), "error");
  }
}

/**
 * Registers a new user account. Validates inputs client-side first,
 * then calls firebase.auth().createUserWithEmailAndPassword().
 * On successful account creation, writes a user document to
 * Firestore at users/{uid} with name, email, and createdAt timestamp.
 *
 * Validation (Req 2.2, 2.3, 2.4):
 *   - Password must be at least MIN_PASSWORD_LENGTH (6) characters.
 *   - Password and confirmPassword must match.
 *   - On validation failure: shows toast, returns early without calling Firebase.
 *
 * Firestore writes (Req 2.6):
 *   db.collection("users").doc(uid).set({ name, email, createdAt })
 *
 * @param {string} name - The user's display name.
 * @param {string} email - The user's email address.
 * @param {string} password - The chosen password.
 * @param {string} confirmPassword - Password confirmation for matching.
 * @returns {Promise<void>}
 */
async function handleSignup(name, email, password, confirmPassword) {
  // Client-side validation (Req 2.2, 2.3, 2.4)
  if (password.length < MIN_PASSWORD_LENGTH) {
    showToast("Password must be at least " + MIN_PASSWORD_LENGTH + " characters.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showToast("Passwords do not match.", "error");
    return;
  }

  try {
    // Create Firebase Auth account (Req 2.5)
    var credential = await auth.createUserWithEmailAndPassword(email, password);
    var uid = credential.user.uid;

    // Write user document to Firestore (Req 2.6)
    await db.collection("users").doc(uid).set({
      name: name,
      email: email,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    // Redirect on complete success (Req 2.8)
    window.location.href = "dashboard.html";
  } catch (error) {
    // Show specific Firebase error (Req 2.7)
    showToast(mapFirebaseAuthError(error), "error");
  }
}

/**
 * Maps Firebase Auth error codes to user-friendly messages.
 * Falls back to the raw error.message for unrecognised codes.
 *
 * @param {Object} error - The Firebase Auth error object.
 * @returns {string} A human-readable error message.
 */
function mapFirebaseAuthError(error) {
  var code = error.code || "";
  switch (code) {
    case "auth/wrong-password":
      return "Wrong password. Please try again.";
    case "auth/user-not-found":
      return "User not found. Please check your email or sign up.";
    case "auth/too-many-requests":
      return "Too many attempts. Please try again later.";
    case "auth/email-already-in-use":
      return "This email is already registered. Please log in.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 6 characters.";
    case "auth/invalid-email":
      return "Invalid email address.";
    case "auth/invalid-credential":
      return "Invalid credentials. Please check your email and password.";
    default:
      return error.message || "An authentication error occurred.";
  }
}
