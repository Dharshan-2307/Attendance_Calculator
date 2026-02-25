// ============================================================
// firebase-config.js — Config_Validator
// Initializes Firebase app, exports Firestore/Auth references,
// and validates config for placeholder values.
// Requirements: 1.1, 1.2, 1.3, 1.4, 17.1, 17.2, 17.4
// ============================================================

// Patterns used to detect placeholder/unconfigured values (Req 1.1)
const PLACEHOLDER_PATTERNS = ["YOUR_", "xxx", ""];

// Firebase configuration with clearly labelled placeholder values.
// Replace each value with your real Firebase project credentials.
// See: https://console.firebase.google.com → Project Settings → General → Your apps
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",                              // Firebase API key
  authDomain: "YOUR_AUTH_DOMAIN",                      // e.g., your-project.firebaseapp.com
  projectId: "YOUR_PROJECT_ID",                        // Firebase project ID
  storageBucket: "YOUR_STORAGE_BUCKET",                // e.g., your-project.appspot.com
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",       // Cloud Messaging sender ID
  appId: "YOUR_APP_ID"                                 // Firebase app ID
};

/**
 * Validates that all Firebase config values are real credentials,
 * not placeholder or empty strings.
 * Checks each value against PLACEHOLDER_PATTERNS.
 * If any placeholder is detected, calls showConfigError() to display
 * a full-page overlay with setup instructions.
 *
 * @param {Object} config - The firebaseConfig object to validate.
 * @returns {boolean} True if all values are real (no placeholders), false otherwise.
 */
function validateFirebaseConfig(config) {
  const values = Object.values(config);
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (typeof value !== "string") {
      return false;
    }
    for (let j = 0; j < PLACEHOLDER_PATTERNS.length; j++) {
      const pattern = PLACEHOLDER_PATTERNS[j];
      // Empty string pattern: check if value is empty or only whitespace
      if (pattern === "" && value.trim() === "") {
        return false;
      }
      // Non-empty pattern: check if value contains the pattern (case-insensitive)
      if (pattern !== "" && value.toUpperCase().indexOf(pattern.toUpperCase()) !== -1) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Renders a full-page overlay with the title "Firebase Not Configured"
 * and step-by-step setup instructions (Req 1.2, 1.3).
 * Uses the "config-overlay" class styled in css/style.css.
 * Called when validateFirebaseConfig() detects placeholder values
 * or when Firebase Auth fails to initialize.
 */
function showConfigError() {
  // Prevent duplicate overlays
  if (document.querySelector(".config-overlay")) {
    return;
  }

  var overlay = document.createElement("div");
  overlay.className = "config-overlay";
  overlay.setAttribute("role", "alert");
  overlay.setAttribute("aria-live", "assertive");

  overlay.innerHTML =
    '<div class="config-content">' +
      '<h1 class="config-title">Firebase Not Configured</h1>' +
      '<div class="config-steps">' +
        "<p>To use this app, you need to set up a Firebase project and add your credentials:</p>" +
        "<ol>" +
          "<li>Go to the <a href=\"https://console.firebase.google.com\" target=\"_blank\" rel=\"noopener noreferrer\">Firebase Console</a> and create a new project.</li>" +
          "<li>Enable <strong>Authentication</strong> with the Email/Password sign-in method.</li>" +
          "<li>Create a <strong>Cloud Firestore</strong> database.</li>" +
          "<li>Go to <strong>Project Settings → General → Your apps</strong> and register a web app.</li>" +
          "<li>Copy the Firebase config object values.</li>" +
          "<li>Open <code>js/firebase-config.js</code> and replace each <code>YOUR_*</code> placeholder with your real values.</li>" +
        "</ol>" +
        '<p class="mt-md"><strong>Required fields:</strong></p>' +
        "<ul>" +
          "<li><code>apiKey</code></li>" +
          "<li><code>authDomain</code></li>" +
          "<li><code>projectId</code></li>" +
          "<li><code>storageBucket</code></li>" +
          "<li><code>messagingSenderId</code></li>" +
          "<li><code>appId</code></li>" +
        "</ul>" +
      "</div>" +
    "</div>";

  document.body.appendChild(overlay);
}

// ---- Initialize Firebase ----
// Validate config before attempting initialization (Req 1.1)
var app = null;
var auth = null;
var db = null;

if (validateFirebaseConfig(firebaseConfig)) {
  try {
    // Initialize Firebase app with validated config
    app = firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    db = firebase.firestore();
  } catch (error) {
    // Firebase Auth/Firestore failed to initialize (Req 1.3)
    console.error("Firebase initialization error:", error);
    showConfigError();
  }
} else {
  // Config contains placeholder values — show setup guide (Req 1.2)
  showConfigError();
}
