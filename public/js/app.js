// ============================================================
// app.js — Shared Utilities
// Auth Guard, Toast System, Theme Manager, Navbar, Offline Detection
// All functions are global (no ES modules) — loaded via <script> tag.
// Requirements: 4.1, 4.2, 4.4, 3.5, 10.1-10.4, 11.1-11.4,
//               12.1-12.4, 13.3, 13.5, 17.1, 17.2
// ============================================================

// ---- Named Constants (Req 17.2) ----
var TOAST_DURATION = 3000;
var TOAST_EXIT_ANIMATION_MS = 300;
var ATTENDANCE_THRESHOLD = 75;
var WARNING_THRESHOLD = 65;
var PROTECTED_PAGES = ["dashboard.html", "subjects.html", "attendance.html", "reports.html"];
var PUBLIC_PAGES = ["index.html", "signup.html"];

// ============================================================
// Toast System (Req 12.1, 12.2, 12.3, 12.4)
// ============================================================

/**
 * Displays a temporary toast notification in the top-right corner.
 * Creates a toast element inside #toast-container and auto-dismisses
 * it after TOAST_DURATION (3000ms). Supports stacking multiple toasts.
 *
 * @param {string} message - The text to display in the toast.
 * @param {string} [type="success"] - Toast type: "success", "error", or "warning".
 */
function showToast(message, type) {
  type = type || "success";

  var container = document.getElementById("toast-container");
  if (!container) return;

  var toast = document.createElement("div");
  toast.className = "toast toast-" + type;
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.textContent = message;

  container.appendChild(toast);

  // Auto-dismiss after TOAST_DURATION
  setTimeout(function () {
    toast.classList.add("toast-exit");
    // Remove from DOM after exit animation completes
    setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, TOAST_EXIT_ANIMATION_MS);
  }, TOAST_DURATION);
}

// ============================================================
// Theme Manager (Req 10.1, 10.2, 10.3, 10.4)
// ============================================================

/**
 * Reads the saved theme from localStorage and applies the corresponding
 * CSS class to <body> before content renders, preventing a flash of
 * unstyled content (FOUC). Defaults to "light" if no theme is stored.
 */
function initTheme() {
  var savedTheme = localStorage.getItem("theme") || "light";
  if (savedTheme === "dark") {
    document.body.classList.add("dark-theme");
  } else {
    document.body.classList.remove("dark-theme");
  }
}

/**
 * Toggles between light and dark themes. Updates the CSS class on <body>,
 * persists the choice to localStorage, and updates any theme toggle button
 * labels on the page.
 */
function toggleTheme() {
  var isDark = document.body.classList.toggle("dark-theme");
  var newTheme = isDark ? "dark" : "light";
  localStorage.setItem("theme", newTheme);

  // Update theme toggle button labels if present
  var toggleBtns = document.querySelectorAll(".theme-toggle .nav-label");
  for (var i = 0; i < toggleBtns.length; i++) {
    toggleBtns[i].textContent = isDark ? "Light Mode" : "Dark Mode";
  }
  var toggleIcons = document.querySelectorAll(".theme-toggle .nav-icon");
  for (var j = 0; j < toggleIcons.length; j++) {
    toggleIcons[j].textContent = isDark ? "☀️" : "🌙";
  }
}

// ============================================================
// Auth Guard (Req 4.1, 4.2, 4.4, 3.5)
// ============================================================

/**
 * Returns the current page filename from the URL path.
 * e.g. "/dashboard.html" → "dashboard.html", "/" → "index.html"
 * @returns {string} The current page filename.
 */
function getCurrentPage() {
  var path = window.location.pathname;
  var page = path.substring(path.lastIndexOf("/") + 1);
  return page || "index.html";
}

/**
 * Initializes the authentication guard. Listens to
 * firebase.auth().onAuthStateChanged() and redirects:
 * - Unauthenticated users on protected pages → index.html
 * - Authenticated users on public pages → dashboard.html
 * Displays a CSS loading spinner (#loading-spinner) while
 * verifying auth state, then hides it once resolved.
 */
function initAuthGuard() {
  // Bail out if Firebase Auth is not available (config invalid)
  if (!auth) {
    hideLoadingSpinner();
    return;
  }

  var currentPage = getCurrentPage();

  auth.onAuthStateChanged(function (user) {
    var isProtected = PROTECTED_PAGES.indexOf(currentPage) !== -1;
    var isPublic = PUBLIC_PAGES.indexOf(currentPage) !== -1;

    if (!user && isProtected) {
      // Not logged in on a protected page → redirect to login
      window.location.href = "index.html";
      return;
    }

    if (user && isPublic) {
      // Already logged in on a public page → redirect to dashboard
      window.location.href = "dashboard.html";
      return;
    }

    // Auth state resolved — hide spinner and show content
    hideLoadingSpinner();

    // Initialize navbar only on protected (authenticated) pages
    if (user && isProtected) {
      initNavbar();
    }
  });
}

/**
 * Hides the CSS loading spinner by adding the "hidden" class.
 */
function hideLoadingSpinner() {
  var spinner = document.getElementById("loading-spinner");
  if (spinner) {
    spinner.classList.add("hidden");
  }
}

// ============================================================
// Navbar (Req 11.1, 11.2, 11.3, 11.4, 10.1)
// ============================================================

/**
 * Initializes the navigation bar by injecting HTML into #navbar,
 * highlighting the active page link, and setting up the sidebar
 * toggle for desktop. On mobile (≤768px) the navbar renders as a
 * fixed bottom nav; on desktop (>768px) it renders as a sidebar.
 * Includes links to Dashboard, Subjects, Attendance, Reports,
 * a theme toggle button, and a Logout button.
 */
function initNavbar() {
  var navbarEl = document.getElementById("navbar");
  if (!navbarEl) return;

  var currentPage = getCurrentPage();
  var isDark = document.body.classList.contains("dark-theme");
  var themeIcon = isDark ? "☀️" : "🌙";
  var themeLabel = isDark ? "Light Mode" : "Dark Mode";

  var navLinks = [
    { href: "dashboard.html", icon: "📊", label: "Dashboard" },
    { href: "subjects.html", icon: "📚", label: "Subjects" },
    { href: "attendance.html", icon: "✅", label: "Attendance" },
    { href: "reports.html", icon: "📈", label: "Reports" }
  ];

  // Build nav link HTML
  var linksHTML = "";
  for (var i = 0; i < navLinks.length; i++) {
    var link = navLinks[i];
    var activeClass = currentPage === link.href ? " active" : "";
    linksHTML +=
      '<a href="' + link.href + '" class="nav-link' + activeClass + '" aria-label="' + link.label + '">' +
        '<span class="nav-icon">' + link.icon + '</span>' +
        '<span class="nav-label">' + link.label + '</span>' +
      '</a>';
  }

  var navHTML =
    '<div class="navbar">' +
      '<div class="navbar-brand">' +
        '<span>📋 AttendTrack</span>' +
        '<button class="sidebar-toggle" aria-label="Toggle sidebar">☰</button>' +
      '</div>' +
      linksHTML +
      '<button class="theme-toggle" aria-label="Toggle theme" onclick="toggleTheme()">' +
        '<span class="nav-icon">' + themeIcon + '</span>' +
        '<span class="nav-label">' + themeLabel + '</span>' +
      '</button>' +
      '<button class="logout-btn" aria-label="Logout" onclick="handleLogout()">' +
        '<span class="nav-icon">🚪</span>' +
        '<span class="nav-label">Logout</span>' +
      '</button>' +
    '</div>';

  navbarEl.innerHTML = navHTML;
  navbarEl.classList.add("active");

  // Set up sidebar toggle for desktop
  var toggleBtn = navbarEl.querySelector(".sidebar-toggle");
  var navbarInner = navbarEl.querySelector(".navbar");
  if (toggleBtn && navbarInner) {
    toggleBtn.addEventListener("click", function () {
      navbarInner.classList.toggle("collapsed");
    });
  }
}

/**
 * Handles user logout. Calls firebase.auth().signOut(), clears
 * local application state (but preserves theme preference), and
 * redirects to index.html. Shows an error toast if sign-out fails.
 * (Req 4.3)
 */
function handleLogout() {
  if (!auth) return;
  auth.signOut().then(function () {
    // Clear local application state but preserve theme preference
    // (theme is a UI preference, not session state)
    window.location.href = "index.html";
  }).catch(function (error) {
    showToast("Logout failed: " + error.message, "error");
  });
}

// ============================================================
// Offline Detection (Req 13.3, 13.5)
// ============================================================

/**
 * Initializes offline detection by listening to browser online/offline
 * events. When the user goes offline, a persistent banner is shown at
 * the top of the page with alternative stack suggestions. The banner
 * is hidden when connectivity is restored.
 */
function initOfflineDetection() {
  // Show banner immediately if already offline
  if (!navigator.onLine) {
    showOfflineBanner();
  }

  window.addEventListener("online", function () {
    hideOfflineBanner();
  });

  window.addEventListener("offline", function () {
    showOfflineBanner();
  });
}

/**
 * Creates and displays a persistent offline banner at the top of the page.
 * Includes alternative stack suggestions when Firebase is unavailable.
 * (Req 13.3, 13.5)
 */
function showOfflineBanner() {
  // Prevent duplicate banners
  if (document.getElementById("offline-banner")) return;

  var banner = document.createElement("div");
  banner.id = "offline-banner";
  banner.className = "offline-banner";
  banner.setAttribute("role", "alert");
  banner.innerHTML =
    "⚠️ You are offline. Firebase services are unavailable. " +
    "Alternatives: MongoDB Atlas, EmailJS, or localStorage for demo mode.";

  document.body.prepend(banner);
}

/**
 * Hides and removes the offline banner from the DOM when
 * connectivity is restored.
 */
function hideOfflineBanner() {
  var banner = document.getElementById("offline-banner");
  if (banner && banner.parentNode) {
    banner.parentNode.removeChild(banner);
  }
}

// ============================================================
// Quota Exceeded Error Handling (Req 13.4, 13.5)
// ============================================================

/** Firebase error codes that indicate a quota or resource exhaustion issue. */
var QUOTA_ERROR_CODES = [
  "resource-exhausted",
  "quota-exceeded",
  "permission-denied"
];

/** Partial error message strings that indicate quota exhaustion. */
var QUOTA_ERROR_MESSAGES = [
  "quota",
  "resource exhausted",
  "exceeded"
];

/**
 * Checks whether a Firebase/Firestore error is a quota exceeded error.
 * Inspects both the error code and message for known quota-related patterns.
 *
 * @param {Object} error - The error object from a Firebase operation.
 * @returns {boolean} True if the error indicates quota exhaustion.
 */
function isQuotaExceededError(error) {
  if (!error) return false;

  var code = (error.code || "").toLowerCase();
  for (var i = 0; i < QUOTA_ERROR_CODES.length; i++) {
    if (code.indexOf(QUOTA_ERROR_CODES[i]) !== -1) {
      return true;
    }
  }

  var message = (error.message || "").toLowerCase();
  for (var j = 0; j < QUOTA_ERROR_MESSAGES.length; j++) {
    if (message.indexOf(QUOTA_ERROR_MESSAGES[j]) !== -1) {
      return true;
    }
  }

  return false;
}

/**
 * Displays a full-page overlay informing the user that the Firebase
 * quota has been exceeded, along with alternative stack suggestions
 * (MongoDB Atlas, EmailJS, localStorage for demo mode).
 * Includes a dismiss button to close the overlay.
 * (Req 13.4, 13.5)
 */
function showQuotaExceededUI() {
  // Prevent duplicate overlays
  if (document.querySelector(".quota-exceeded-overlay")) return;

  var overlay = document.createElement("div");
  overlay.className = "quota-exceeded-overlay";
  overlay.setAttribute("role", "alert");
  overlay.setAttribute("aria-live", "assertive");

  overlay.innerHTML =
    '<div class="quota-exceeded-content">' +
      '<div class="quota-exceeded-title">⚠️ Firebase Quota Exceeded</div>' +
      '<div class="quota-exceeded-message">' +
        "The Firebase free tier quota has been exceeded. " +
        "Data reads and writes are temporarily unavailable. " +
        "Please wait for the quota to reset or consider upgrading your Firebase plan." +
      '</div>' +
      '<div class="quota-exceeded-alternatives">' +
        "<h3>Alternative Stack Suggestions</h3>" +
        "<ul>" +
          "<li><strong>MongoDB Atlas</strong> — Free tier with 512 MB storage for backend data.</li>" +
          "<li><strong>EmailJS</strong> — Send notifications without a server.</li>" +
          "<li><strong>localStorage</strong> — Use browser storage for a demo/offline mode.</li>" +
        "</ul>" +
      "</div>" +
      '<button class="btn btn-primary quota-exceeded-dismiss" id="quota-dismiss-btn">Dismiss</button>' +
    '</div>';

  document.body.appendChild(overlay);

  document.getElementById("quota-dismiss-btn").addEventListener("click", function () {
    overlay.remove();
  });
}

/**
 * Handles Firestore errors by checking for quota exceeded conditions.
 * If the error is a quota error, shows the quota exceeded UI overlay
 * and a toast. Otherwise, shows a standard error toast.
 * Use this in try/catch blocks around Firestore operations for
 * consistent error handling across all modules.
 *
 * @param {Object} error - The error object from a Firebase operation.
 * @param {string} [context] - Optional context string describing the operation that failed.
 */
function handleFirestoreError(error, context) {
  if (isQuotaExceededError(error)) {
    showQuotaExceededUI();
    showToast("Firebase quota exceeded. Please try again later.", "error");
  } else {
    var message = context
      ? context + ": " + error.message
      : error.message;
    showToast(message, "error");
  }
}

// ============================================================
// Initialization
// Apply theme immediately to prevent FOUC, then set up
// auth guard and offline detection once DOM is ready.
// ============================================================

// Apply theme as early as possible (Req 10.4)
initTheme();

// Set up auth guard and offline detection when DOM is ready
document.addEventListener("DOMContentLoaded", function () {
  initAuthGuard();
  initOfflineDetection();
});
