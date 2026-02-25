// ============================================================
// dashboard.js — Dashboard_Module
// Computes and displays overall attendance stats, per-subject
// predictions, and alert banners.
// All functions are global (no ES modules) — loaded via <script> tag.
// Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 13.1, 13.2
// ============================================================

/**
 * Computes aggregate statistics across all subjects.
 * Sums attendedClasses and totalClasses from each subject document,
 * then derives the overall attendance percentage from raw counts.
 * Percentage is never cached or stored (Req 8.3).
 *
 * @param {Array<Object>} subjects - Array of subject data objects with attendedClasses and totalClasses.
 * @returns {{ totalSubjects: number, totalAttended: number, totalClasses: number, overallPercentage: number }}
 */
function computeOverallStats(subjects) {
  var totalSubjects = subjects.length;
  var totalAttended = 0;
  var totalClasses = 0;

  for (var i = 0; i < subjects.length; i++) {
    totalAttended += subjects[i].attendedClasses || 0;
    totalClasses += subjects[i].totalClasses || 0;
  }

  var overallPercentage = totalClasses > 0
    ? (totalAttended / totalClasses) * 100
    : 0;

  return {
    totalSubjects: totalSubjects,
    totalAttended: totalAttended,
    totalClasses: totalClasses,
    overallPercentage: overallPercentage
  };
}

/**
 * Computes how many classes a student can skip while maintaining
 * 75% attendance for a given subject (Req 8.7).
 * A positive value means the student has a buffer; negative means deficit.
 *
 * @param {number} attended - Number of classes attended.
 * @param {number} total - Total number of classes conducted.
 * @returns {number} Skip count (attended - ATTENDANCE_THRESHOLD/100 * total).
 */
function computeSkipCount(attended, total) {
  return attended - ((ATTENDANCE_THRESHOLD / 100) * total);
}

/**
 * Computes how many additional classes a student needs to attend
 * to reach 75% attendance for a given subject (Req 8.8).
 * Returns 0 if the student is already at or above 75%.
 *
 * Formula: Math.ceil((ATTENDANCE_THRESHOLD/100 * total - attended) / (1 - ATTENDANCE_THRESHOLD/100))
 *
 * @param {number} attended - Number of classes attended.
 * @param {number} total - Total number of classes conducted.
 * @returns {number} Number of additional classes needed, or 0 if already ≥75%.
 */
function computeClassesNeeded(attended, total) {
  if (total === 0) return 0;
  var percentage = (attended / total) * 100;
  if (percentage >= ATTENDANCE_THRESHOLD) return 0;
  var threshold = ATTENDANCE_THRESHOLD / 100;
  return Math.ceil((threshold * total - attended) / (1 - threshold));
}

/**
 * Determines the alert level (color and message) based on the
 * overall attendance percentage (Req 8.4).
 * - Red (<65%): critical warning
 * - Yellow (65-74%): caution
 * - Green (≥75%): on track
 *
 * @param {number} percentage - Overall attendance percentage.
 * @returns {{ color: string, message: string }} Alert configuration.
 */
function getAlertLevel(percentage) {
  if (percentage < WARNING_THRESHOLD) {
    return {
      color: "red",
      message: "⚠️ Critical: Your overall attendance is below " + WARNING_THRESHOLD + "%. You need to attend more classes immediately."
    };
  }
  if (percentage < ATTENDANCE_THRESHOLD) {
    return {
      color: "yellow",
      message: "⚡ Caution: Your overall attendance is between " + WARNING_THRESHOLD + "% and " + ATTENDANCE_THRESHOLD + "%. Keep attending to stay on track."
    };
  }
  return {
    color: "green",
    message: "✅ Great job! Your overall attendance is " + ATTENDANCE_THRESHOLD + "% or above. Keep it up!"
  };
}

/**
 * Renders the alert banner into the given container element
 * based on the overall attendance percentage (Req 8.4).
 * Uses CSS classes: alert-banner, alert-green, alert-yellow, alert-red.
 *
 * @param {HTMLElement} container - The DOM element to render the banner into.
 * @param {number} percentage - Overall attendance percentage.
 */
function renderAlertBanner(container, percentage) {
  var alert = getAlertLevel(percentage);
  var bannerHTML =
    '<div class="alert-banner alert-' + alert.color + '" role="status" aria-live="polite">' +
      alert.message +
    '</div>';
  container.innerHTML = bannerHTML;
}

/**
 * Renders the per-subject smart predictor cards showing Skip_Count
 * and Classes_Needed for each subject (Req 8.6).
 * Uses CSS classes: predictor-card, predictor-subject, predictor-row, predictor-value.
 *
 * @param {HTMLElement} container - The DOM element to render predictor cards into.
 * @param {Array<Object>} subjects - Array of subject data objects.
 */
function renderPredictor(container, subjects) {
  if (subjects.length === 0) {
    container.innerHTML = '<div class="empty-state">No subjects to predict for. Add subjects first.</div>';
    return;
  }

  var html = '';
  for (var i = 0; i < subjects.length; i++) {
    var subj = subjects[i];
    var attended = subj.attendedClasses || 0;
    var total = subj.totalClasses || 0;
    var skipCount = computeSkipCount(attended, total);
    var classesNeeded = computeClassesNeeded(attended, total);

    var skipDisplay = Math.floor(skipCount);
    var skipLabel = skipCount >= 0
      ? "You can skip " + skipDisplay + " class" + (skipDisplay !== 1 ? "es" : "")
      : "You are " + Math.abs(skipDisplay) + " class" + (Math.abs(skipDisplay) !== 1 ? "es" : "") + " behind";

    var neededLabel = classesNeeded > 0
      ? "Attend " + classesNeeded + " more class" + (classesNeeded !== 1 ? "es" : "") + " to reach 75%"
      : "You're at 75% or above!";

    if (total === 0) {
      skipLabel = "No classes yet";
      neededLabel = "No classes yet";
    }

    html +=
      '<div class="card predictor-card">' +
        '<div class="predictor-subject">' + escapeHTML(subj.subjectName) + '</div>' +
        '<div class="predictor-row">' +
          '<span>Can Skip</span>' +
          '<span class="predictor-value">' + (total === 0 ? '—' : skipDisplay) + '</span>' +
        '</div>' +
        '<div class="predictor-row">' +
          '<span>Classes Needed</span>' +
          '<span class="predictor-value">' + (total === 0 ? '—' : classesNeeded) + '</span>' +
        '</div>' +
        '<div class="predictor-row text-muted">' +
          '<span>' + (total === 0 ? 'No classes yet' : (classesNeeded > 0 ? neededLabel : skipLabel)) + '</span>' +
        '</div>' +
      '</div>';
  }

  container.innerHTML = html;
}

/**
 * Escapes HTML special characters to prevent XSS when rendering
 * user-provided text (e.g., subject names) into the DOM.
 *
 * @param {string} str - The string to escape.
 * @returns {string} The escaped string.
 */
function escapeHTML(str) {
  var div = document.createElement("div");
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/**
 * Loads the dashboard for the authenticated user (Req 8.1, 8.2, 8.3, 8.5).
 * Fetches the user's name from Firestore "users" collection and all subjects
 * from the "subjects" collection. Computes overall stats from raw counts
 * on every page load (never caches percentage). Renders:
 * - Welcome message with user's name
 * - Statistics cards (total subjects, overall %, total attended, total conducted)
 * - Alert banner (red/yellow/green based on overall attendance)
 * - Per-subject smart predictor (Skip_Count and Classes_Needed)
 *
 * Firestore queries:
 * - db.collection("users").doc(uid).get()
 * - db.collection("subjects").where("userId", "==", uid).get()
 *
 * @param {string} userId - The authenticated user's Firebase UID.
 */
function loadDashboard(userId) {
  var mainContent = document.getElementById("main-content");
  if (!mainContent) return;

  // Show a loading state while fetching
  mainContent.innerHTML = '<div class="empty-state">Loading dashboard...</div>';

  // Fetch user name and subjects in parallel
  var userPromise = db.collection("users").doc(userId).get();
  var subjectsPromise = db.collection("subjects").where("userId", "==", userId).get();

  Promise.all([userPromise, subjectsPromise])
    .then(function (results) {
      var userDoc = results[0];
      var subjectsSnapshot = results[1];

      // Extract user name
      var userName = "Student";
      if (userDoc.exists && userDoc.data().name) {
        userName = userDoc.data().name;
      }

      // Extract subjects data
      var subjects = [];
      subjectsSnapshot.forEach(function (doc) {
        var data = doc.data();
        data.id = doc.id;
        subjects.push(data);
      });

      // Compute overall stats from raw Firestore counts (Req 8.3)
      var stats = computeOverallStats(subjects);

      // Build the dashboard HTML
      renderDashboardUI(mainContent, userName, stats, subjects);
    })
    .catch(function (error) {
      handleFirestoreError(error, "Failed to load dashboard");
      mainContent.innerHTML = '<div class="empty-state">Failed to load dashboard. Please try again.</div>';
    });
}

/**
 * Renders the complete dashboard UI into the main content area.
 * Assembles welcome message, stats cards, alert banner, and predictor sections.
 *
 * @param {HTMLElement} container - The main content DOM element.
 * @param {string} userName - The user's display name.
 * @param {Object} stats - Computed overall stats from computeOverallStats().
 * @param {Array<Object>} subjects - Array of subject data objects.
 */
function renderDashboardUI(container, userName, stats, subjects) {
  var noClassesYet = stats.totalClasses === 0;

  // Percentage display: "No classes yet" or formatted percentage (Req 8.5)
  var percentageDisplay = noClassesYet
    ? "No classes yet"
    : stats.overallPercentage.toFixed(1) + "%";

  var html =
    // Welcome message (Req 8.1)
    '<div class="page-header">' +
      '<h1 class="welcome-message">Welcome back, ' + escapeHTML(userName) + '! 👋</h1>' +
    '</div>' +

    // Alert banner placeholder
    '<div id="alert-banner-container"></div>' +

    // Statistics cards section (Req 8.2)
    '<div class="section">' +
      '<h2 class="section-title">Overview</h2>' +
      '<div class="card-grid">' +
        '<div class="card stat-card">' +
          '<div class="stat-value">' + stats.totalSubjects + '</div>' +
          '<div class="stat-label">Total Subjects</div>' +
        '</div>' +
        '<div class="card stat-card">' +
          '<div class="stat-value">' + percentageDisplay + '</div>' +
          '<div class="stat-label">Overall Attendance</div>' +
        '</div>' +
        '<div class="card stat-card">' +
          '<div class="stat-value">' + stats.totalAttended + '</div>' +
          '<div class="stat-label">Classes Attended</div>' +
        '</div>' +
        '<div class="card stat-card">' +
          '<div class="stat-value">' + stats.totalClasses + '</div>' +
          '<div class="stat-label">Total Conducted</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    // Smart Predictor section (Req 8.6)
    '<div class="section">' +
      '<h2 class="section-title">Smart Predictor</h2>' +
      '<div id="predictor-container" class="card-grid"></div>' +
    '</div>';

  container.innerHTML = html;

  // Render alert banner based on overall attendance (Req 8.4)
  var alertContainer = document.getElementById("alert-banner-container");
  if (alertContainer && !noClassesYet) {
    renderAlertBanner(alertContainer, stats.overallPercentage);
  }

  // Render per-subject predictor cards (Req 8.6)
  var predictorContainer = document.getElementById("predictor-container");
  if (predictorContainer) {
    renderPredictor(predictorContainer, subjects);
  }
}

// ============================================================
// Initialization
// Wait for DOMContentLoaded, then listen for auth state.
// Once authenticated, load the dashboard.
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  // Wait for auth state to resolve before loading dashboard
  if (!auth) return;

  auth.onAuthStateChanged(function (user) {
    if (user) {
      loadDashboard(user.uid);
    }
  });
});
