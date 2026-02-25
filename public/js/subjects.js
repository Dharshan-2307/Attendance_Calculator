// ============================================================
// subjects.js — Subject_Manager
// CRUD operations on subjects, display subject cards with color badges.
// All functions are global (no ES modules) — loaded via <script> tag.
// Uses global `db`, `auth` from firebase-config.js and
// `showToast()` from app.js.
// Requirements: 5.1–5.8, 13.1, 13.2, 17.1, 17.2
// ============================================================

/**
 * Computes attendance percentage from attended and total class counts.
 * Returns 0 when total is 0 to avoid division by zero.
 *
 * @param {number} attended - Number of classes attended.
 * @param {number} total - Total number of classes.
 * @returns {number} Attendance percentage (0–100).
 */
function computeAttendancePercentage(attended, total) {
  if (total === 0) return 0;
  return (attended / total) * 100;
}

/**
 * Returns the badge color hex string based on attendance thresholds.
 * Green (#10b981) for ≥75%, yellow (#f59e0b) for 65–74%, red (#ef4444) for <65%.
 * Returns null when totalClasses is 0 (no data yet).
 *
 * Uses ATTENDANCE_THRESHOLD (75) and WARNING_THRESHOLD (65) from app.js.
 *
 * @param {number} attendedClasses - Number of classes attended.
 * @param {number} totalClasses - Total number of classes.
 * @returns {string|null} Hex color string or null if no classes.
 */
function getAttendanceBadgeColor(attendedClasses, totalClasses) {
  if (totalClasses === 0) return null;
  var pct = computeAttendancePercentage(attendedClasses, totalClasses);
  if (pct >= ATTENDANCE_THRESHOLD) return "#10b981";
  if (pct >= WARNING_THRESHOLD) return "#f59e0b";
  return "#ef4444";
}

/**
 * Returns the CSS badge class suffix based on attendance thresholds.
 * "green" for ≥75%, "yellow" for 65–74%, "red" for <65%.
 * Returns null when totalClasses is 0.
 *
 * @param {number} attended - Number of classes attended.
 * @param {number} total - Total number of classes.
 * @returns {string|null} Badge class suffix or null.
 */
function getBadgeClass(attended, total) {
  if (total === 0) return null;
  var pct = computeAttendancePercentage(attended, total);
  if (pct >= ATTENDANCE_THRESHOLD) return "green";
  if (pct >= WARNING_THRESHOLD) return "yellow";
  return "red";
}

/**
 * Adds a new subject to Firestore for the given user.
 * Creates a document in the "subjects" collection with:
 *   userId, subjectName, totalClasses: 0, attendedClasses: 0, createdAt.
 * Wraps the Firestore write in try/catch and shows errors via Toast_System.
 * On success, reloads the subject list.
 *
 * Firestore write: db.collection("subjects").add(...)
 *
 * @param {string} userId - The authenticated user's UID.
 * @param {string} subjectName - Name of the subject to create.
 * @returns {Promise<void>}
 */
async function addSubject(userId, subjectName) {
  try {
    await db.collection("subjects").add({
      userId: userId,
      subjectName: subjectName,
      totalClasses: 0,
      attendedClasses: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    showToast("Subject added successfully", "success");
    await loadSubjects(userId);
  } catch (error) {
    handleFirestoreError(error, "Failed to add subject");
  }
}

/**
 * Queries Firestore for all subjects belonging to the given user
 * and renders them as cards in the #subjects-grid container.
 * Each card shows the subject name, attendance stats, a color badge,
 * and edit/delete action buttons.
 * Displays "No classes yet" when a subject has totalClasses === 0.
 * Shows an empty state message when the user has no subjects.
 *
 * Firestore read: db.collection("subjects").where("userId", "==", userId)
 *                   .orderBy("createdAt", "asc").get()
 *
 * @param {string} userId - The authenticated user's UID.
 * @returns {Promise<void>}
 */
async function loadSubjects(userId) {
  var grid = document.getElementById("subjects-grid");
  if (!grid) return;

  try {
    var snapshot = await db.collection("subjects")
      .where("userId", "==", userId)
      .orderBy("createdAt", "asc")
      .get();

    if (snapshot.empty) {
      grid.innerHTML =
        '<div class="empty-state">' +
          '<p>No subjects yet. Add your first subject above!</p>' +
        '</div>';
      return;
    }

    var html = "";
    snapshot.forEach(function (doc) {
      var data = doc.data();
      var id = doc.id;
      var attended = data.attendedClasses || 0;
      var total = data.totalClasses || 0;
      var badgeClass = getBadgeClass(attended, total);
      var pct = computeAttendancePercentage(attended, total);

      var statsText;
      var badgeHTML;
      if (total === 0) {
        statsText = "No classes yet";
        badgeHTML = "";
      } else {
        statsText = attended + "/" + total + " classes attended";
        badgeHTML =
          '<span class="badge badge-' + badgeClass + '">' +
            Math.round(pct) + "%" +
          '</span>';
      }

      html +=
        '<div class="card subject-card" data-id="' + id + '">' +
          '<div class="subject-info">' +
            '<div class="subject-name">' + escapeHTML(data.subjectName) + '</div>' +
            '<div class="subject-stats">' + statsText + ' ' + badgeHTML + '</div>' +
          '</div>' +
          '<div class="subject-actions">' +
            '<button class="btn btn-secondary btn-sm" onclick="promptEditSubject(\'' + id + '\', \'' + escapeHTML(data.subjectName).replace(/'/g, "\\'") + '\')" aria-label="Edit ' + escapeHTML(data.subjectName) + '">✏️</button>' +
            '<button class="btn btn-danger btn-sm" onclick="promptDeleteSubject(\'' + id + '\', \'' + escapeHTML(data.subjectName).replace(/'/g, "\\'") + '\')" aria-label="Delete ' + escapeHTML(data.subjectName) + '">🗑️</button>' +
          '</div>' +
        '</div>';
    });

    grid.innerHTML = html;
  } catch (error) {
    handleFirestoreError(error, "Failed to load subjects");
  }
}

/**
 * Escapes HTML special characters to prevent XSS when rendering user input.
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
 * Prompts the user to enter a new name for a subject via an inline edit,
 * then saves the updated name to Firestore.
 * Wraps the Firestore update in try/catch and shows errors via Toast_System.
 *
 * Firestore write: db.collection("subjects").doc(subjectId).update(...)
 *
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} currentName - The current subject name (for pre-filling).
 */
function promptEditSubject(subjectId, currentName) {
  var newName = prompt("Edit subject name:", currentName);
  if (newName === null) return; // cancelled
  newName = newName.trim();
  if (!newName) {
    showToast("Subject name cannot be empty", "error");
    return;
  }
  if (newName === currentName) return; // no change
  editSubject(subjectId, newName);
}

/**
 * Updates the subject name in Firestore.
 * Wraps the Firestore update in try/catch and shows errors via Toast_System.
 * On success, reloads the subject list.
 *
 * Firestore write: db.collection("subjects").doc(subjectId).update({ subjectName })
 *
 * @param {string} subjectId - The Firestore document ID.
 * @param {string} newName - The new subject name.
 * @returns {Promise<void>}
 */
async function editSubject(subjectId, newName) {
  try {
    await db.collection("subjects").doc(subjectId).update({
      subjectName: newName
    });
    showToast("Subject updated successfully", "success");
    var user = auth.currentUser;
    if (user) {
      await loadSubjects(user.uid);
    }
  } catch (error) {
    handleFirestoreError(error, "Failed to update subject");
  }
}

/**
 * Shows a confirmation dialog before deleting a subject.
 * Uses the confirm-overlay/confirm-dialog CSS classes.
 *
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} subjectName - The subject name (for display in the dialog).
 */
function promptDeleteSubject(subjectId, subjectName) {
  // Remove any existing confirmation dialog
  var existing = document.querySelector(".confirm-overlay");
  if (existing) existing.remove();

  var overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML =
    '<div class="confirm-dialog">' +
      '<div class="confirm-title">Delete Subject</div>' +
      '<div class="confirm-message">Are you sure you want to delete "' + escapeHTML(subjectName) + '"? This will also delete all associated attendance records. This action cannot be undone.</div>' +
      '<div class="confirm-actions">' +
        '<button class="btn btn-secondary" id="confirm-cancel">Cancel</button>' +
        '<button class="btn btn-danger" id="confirm-delete">Delete</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(overlay);

  document.getElementById("confirm-cancel").addEventListener("click", function () {
    overlay.remove();
  });

  document.getElementById("confirm-delete").addEventListener("click", function () {
    overlay.remove();
    deleteSubject(subjectId);
  });
}

/**
 * Deletes a subject document and all associated attendance records from Firestore.
 * First queries the attendance collection for records matching the subjectId,
 * deletes each one, then deletes the subject document itself.
 * Wraps all Firestore ops in try/catch and shows errors via Toast_System.
 * On success, reloads the subject list.
 *
 * Firestore read:  db.collection("attendance").where("subjectId", "==", subjectId).get()
 * Firestore write: batch delete attendance docs + subject doc
 *
 * @param {string} subjectId - The Firestore document ID of the subject to delete.
 * @returns {Promise<void>}
 */
async function deleteSubject(subjectId) {
  try {
    // Delete all attendance records for this subject
    var attendanceSnap = await db.collection("attendance")
      .where("subjectId", "==", subjectId)
      .get();

    var batch = db.batch();
    attendanceSnap.forEach(function (doc) {
      batch.delete(doc.ref);
    });

    // Delete the subject document itself
    batch.delete(db.collection("subjects").doc(subjectId));

    await batch.commit();

    showToast("Subject deleted successfully", "success");
    var user = auth.currentUser;
    if (user) {
      await loadSubjects(user.uid);
    }
  } catch (error) {
    handleFirestoreError(error, "Failed to delete subject");
  }
}

/**
 * Handles the add-subject form submission.
 * Reads the subject name from the input, validates it, and calls addSubject().
 *
 * @param {Event} e - The form submit event.
 */
function handleAddSubject(e) {
  e.preventDefault();
  var input = document.getElementById("subject-name-input");
  if (!input) return;

  var name = input.value.trim();
  if (!name) {
    showToast("Please enter a subject name", "error");
    return;
  }

  var user = auth.currentUser;
  if (!user) {
    showToast("You must be logged in to add subjects", "error");
    return;
  }

  addSubject(user.uid, name).then(function () {
    input.value = "";
  });
}

// ============================================================
// Initialization
// Wait for DOMContentLoaded, then wait for auth state before
// loading subjects.
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  var form = document.getElementById("add-subject-form");
  if (form) {
    form.addEventListener("submit", handleAddSubject);
  }

  // Wait for auth state to resolve, then load subjects
  if (auth) {
    auth.onAuthStateChanged(function (user) {
      if (user) {
        loadSubjects(user.uid);
      }
    });
  }
});
