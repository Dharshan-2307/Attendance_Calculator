// ============================================================
// attendance.js — Attendance_Tracker
// Mark attendance, check duplicates, manage history,
// edit/delete records with counter updates.
// All functions are global (no ES modules) — loaded via <script> tag.
// Uses global `db`, `auth` from firebase-config.js and
// `showToast()` from app.js.
// Requirements: 6.1–6.8, 7.1–7.6, 13.1, 13.2, 17.1, 17.2
// ============================================================

/**
 * Escapes HTML special characters to prevent XSS when rendering user input.
 * Duplicated here because attendance.html does not load subjects.js.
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
 * Checks whether an attendance record already exists for the given
 * userId, subjectId, and date combination.
 *
 * Firestore read: db.collection("attendance")
 *   .where("userId", "==", userId)
 *   .where("subjectId", "==", subjectId)
 *   .where("date", "==", date)
 *   .get()
 *
 * @param {string} userId - The authenticated user's UID.
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} date - The date string in YYYY-MM-DD format.
 * @returns {Promise<boolean>} True if a duplicate record exists.
 */
async function checkDuplicate(userId, subjectId, date) {
  var snapshot = await db.collection("attendance")
    .where("userId", "==", userId)
    .where("subjectId", "==", subjectId)
    .where("date", "==", date)
    .get();
  return !snapshot.empty;
}

/**
 * Creates an attendance record in Firestore and updates the subject
 * counters atomically. If status is "present", increments both
 * totalClasses and attendedClasses. If "absent", increments only
 * totalClasses. Checks for duplicates before creating.
 * Shows error toast on duplicate, success toast on creation.
 * Wraps all Firestore ops in try/catch (Req 13.1, 13.2).
 *
 * Firestore write: db.collection("attendance").add(...)
 * Firestore write: db.collection("subjects").doc(subjectId).update(...)
 *
 * @param {string} userId - The authenticated user's UID.
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} date - The date string in YYYY-MM-DD format.
 * @param {string} status - "present" or "absent".
 * @returns {Promise<void>}
 */
async function markAttendance(userId, subjectId, date, status) {
  try {
    // Check for duplicate record (Req 6.6, 6.7)
    var isDuplicate = await checkDuplicate(userId, subjectId, date);
    if (isDuplicate) {
      showToast("Attendance already marked for this subject on " + date, "error");
      return;
    }

    // Create attendance document (Req 6.2, 6.3)
    await db.collection("attendance").add({
      userId: userId,
      subjectId: subjectId,
      date: date,
      status: status,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    // Update subject counters atomically (Req 6.4, 6.5)
    var counterUpdate = {
      totalClasses: firebase.firestore.FieldValue.increment(1)
    };
    if (status === "present") {
      counterUpdate.attendedClasses = firebase.firestore.FieldValue.increment(1);
    }
    await db.collection("subjects").doc(subjectId).update(counterUpdate);

    showToast("Attendance marked as " + status, "success");

    // Refresh history for the current subject
    await loadHistory(userId, subjectId);
  } catch (error) {
    handleFirestoreError(error, "Failed to mark attendance");
  }
}


/**
 * Queries Firestore for all attendance records belonging to the given
 * user and subject, then renders them as a history table with date,
 * status badge, and edit/delete action buttons.
 * Shows an empty state message when no records exist.
 *
 * Firestore read: db.collection("attendance")
 *   .where("userId", "==", userId)
 *   .where("subjectId", "==", subjectId)
 *   .orderBy("date", "desc")
 *   .get()
 *
 * @param {string} userId - The authenticated user's UID.
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @returns {Promise<void>}
 */
async function loadHistory(userId, subjectId) {
  var container = document.getElementById("history-container");
  if (!container) return;

  if (!subjectId) {
    container.innerHTML =
      '<div class="empty-state">' +
        '<p>Select a subject to view attendance history.</p>' +
      '</div>';
    return;
  }

  try {
    var snapshot = await db.collection("attendance")
      .where("userId", "==", userId)
      .where("subjectId", "==", subjectId)
      .orderBy("date", "desc")
      .get();

    if (snapshot.empty) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<p>No attendance records yet for this subject.</p>' +
        '</div>';
      return;
    }

    var html =
      '<div class="card">' +
        '<div class="table-container">' +
          '<table>' +
            '<thead>' +
              '<tr>' +
                '<th>Date</th>' +
                '<th>Status</th>' +
                '<th>Actions</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>';

    snapshot.forEach(function (doc) {
      var data = doc.data();
      var recordId = doc.id;
      var badgeClass = data.status === "present" ? "badge-green" : "badge-red";
      var statusLabel = data.status === "present" ? "Present" : "Absent";
      var newStatus = data.status === "present" ? "absent" : "present";

      html +=
        '<tr>' +
          '<td>' + escapeHTML(data.date) + '</td>' +
          '<td><span class="badge ' + badgeClass + '">' + statusLabel + '</span></td>' +
          '<td class="attendance-actions">' +
            '<button class="btn btn-secondary btn-sm" ' +
              'onclick="editAttendanceStatus(\'' + recordId + '\', \'' + subjectId + '\', \'' + data.status + '\', \'' + newStatus + '\')" ' +
              'aria-label="Toggle status for ' + escapeHTML(data.date) + '">' +
              '✏️ Toggle' +
            '</button>' +
            '<button class="btn btn-danger btn-sm" ' +
              'onclick="promptDeleteAttendance(\'' + recordId + '\', \'' + subjectId + '\', \'' + data.status + '\', \'' + escapeHTML(data.date) + '\')" ' +
              'aria-label="Delete record for ' + escapeHTML(data.date) + '">' +
              '🗑️ Delete' +
            '</button>' +
          '</td>' +
        '</tr>';
    });

    html +=
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    container.innerHTML = html;
  } catch (error) {
    handleFirestoreError(error, "Failed to load attendance history");
  }
}

/**
 * Toggles the status of an attendance record between "present" and
 * "absent" and adjusts the attendedClasses counter on the subject.
 * If changing absent→present: increment attendedClasses.
 * If changing present→absent: decrement attendedClasses.
 * Wraps all Firestore ops in try/catch (Req 13.1, 13.2).
 *
 * Firestore write: db.collection("attendance").doc(recordId).update(...)
 * Firestore write: db.collection("subjects").doc(subjectId).update(...)
 *
 * @param {string} recordId - The Firestore document ID of the attendance record.
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} oldStatus - The current status ("present" or "absent").
 * @param {string} newStatus - The new status ("present" or "absent").
 * @returns {Promise<void>}
 */
async function editAttendanceStatus(recordId, subjectId, oldStatus, newStatus) {
  try {
    // Update the attendance record status (Req 7.2)
    await db.collection("attendance").doc(recordId).update({
      status: newStatus
    });

    // Adjust attendedClasses counter on the subject (Req 7.3, 7.4)
    var increment = 0;
    if (oldStatus === "absent" && newStatus === "present") {
      increment = 1;
    } else if (oldStatus === "present" && newStatus === "absent") {
      increment = -1;
    }

    if (increment !== 0) {
      await db.collection("subjects").doc(subjectId).update({
        attendedClasses: firebase.firestore.FieldValue.increment(increment)
      });
    }

    showToast("Attendance updated to " + newStatus, "success");

    // Refresh history
    var user = auth.currentUser;
    if (user) {
      await loadHistory(user.uid, subjectId);
    }
  } catch (error) {
    handleFirestoreError(error, "Failed to update attendance");
  }
}

/**
 * Shows a confirmation dialog before deleting an attendance record.
 * Uses the confirm-overlay/confirm-dialog CSS classes.
 *
 * @param {string} recordId - The Firestore document ID of the attendance record.
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} status - The status of the record ("present" or "absent").
 * @param {string} date - The date string for display in the dialog.
 */
function promptDeleteAttendance(recordId, subjectId, status, date) {
  // Remove any existing confirmation dialog
  var existing = document.querySelector(".confirm-overlay");
  if (existing) existing.remove();

  var overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML =
    '<div class="confirm-dialog">' +
      '<div class="confirm-title">Delete Attendance Record</div>' +
      '<div class="confirm-message">Are you sure you want to delete the attendance record for ' + escapeHTML(date) + '? This action cannot be undone.</div>' +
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
    deleteAttendanceRecord(recordId, subjectId, status);
  });
}

/**
 * Deletes an attendance record from Firestore and decrements the
 * subject counters. Always decrements totalClasses. If the deleted
 * record was "present", also decrements attendedClasses.
 * Wraps all Firestore ops in try/catch (Req 13.1, 13.2).
 *
 * Firestore write: db.collection("attendance").doc(recordId).delete()
 * Firestore write: db.collection("subjects").doc(subjectId).update(...)
 *
 * @param {string} recordId - The Firestore document ID of the attendance record.
 * @param {string} subjectId - The Firestore document ID of the subject.
 * @param {string} status - The status of the deleted record ("present" or "absent").
 * @returns {Promise<void>}
 */
async function deleteAttendanceRecord(recordId, subjectId, status) {
  try {
    // Delete the attendance document (Req 7.5)
    await db.collection("attendance").doc(recordId).delete();

    // Decrement subject counters (Req 7.5)
    var counterUpdate = {
      totalClasses: firebase.firestore.FieldValue.increment(-1)
    };
    if (status === "present") {
      counterUpdate.attendedClasses = firebase.firestore.FieldValue.increment(-1);
    }
    await db.collection("subjects").doc(subjectId).update(counterUpdate);

    showToast("Attendance record deleted", "success");

    // Refresh history
    var user = auth.currentUser;
    if (user) {
      await loadHistory(user.uid, subjectId);
    }
  } catch (error) {
    handleFirestoreError(error, "Failed to delete attendance record");
  }
}

/**
 * Loads the authenticated user's subjects into the subject dropdown.
 * Each option has the subject's Firestore document ID as its value
 * and the subject name as its label.
 *
 * Firestore read: db.collection("subjects")
 *   .where("userId", "==", userId)
 *   .orderBy("createdAt", "asc")
 *   .get()
 *
 * @param {string} userId - The authenticated user's UID.
 * @returns {Promise<void>}
 */
async function loadSubjectsDropdown(userId) {
  var select = document.getElementById("subject-select");
  if (!select) return;

  try {
    var snapshot = await db.collection("subjects")
      .where("userId", "==", userId)
      .orderBy("createdAt", "asc")
      .get();

    // Clear existing options except the placeholder
    select.innerHTML = '<option value="">-- Select a subject --</option>';

    snapshot.forEach(function (doc) {
      var data = doc.data();
      var option = document.createElement("option");
      option.value = doc.id;
      option.textContent = data.subjectName;
      select.appendChild(option);
    });
  } catch (error) {
    handleFirestoreError(error, "Failed to load subjects");
  }
}

/**
 * Returns today's date as a YYYY-MM-DD string for the date picker default.
 *
 * @returns {string} Today's date in YYYY-MM-DD format.
 */
function getTodayDateString() {
  var now = new Date();
  var year = now.getFullYear();
  var month = String(now.getMonth() + 1).padStart(2, "0");
  var day = String(now.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

/**
 * Handles the "Present" or "Absent" button click.
 * Reads the selected subject and date from the form, validates them,
 * and calls markAttendance().
 *
 * @param {string} status - "present" or "absent".
 */
function handleMarkAttendance(status) {
  var select = document.getElementById("subject-select");
  var dateInput = document.getElementById("attendance-date");

  if (!select || !dateInput) return;

  var subjectId = select.value;
  var date = dateInput.value;

  if (!subjectId) {
    showToast("Please select a subject", "error");
    return;
  }

  if (!date) {
    showToast("Please select a date", "error");
    return;
  }

  var user = auth.currentUser;
  if (!user) {
    showToast("You must be logged in to mark attendance", "error");
    return;
  }

  markAttendance(user.uid, subjectId, date, status);
}

// ============================================================
// Initialization
// Wait for DOMContentLoaded, then wait for auth state before
// loading subjects dropdown and setting up event listeners.
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  // Set date picker default to today (Req 6.1)
  var dateInput = document.getElementById("attendance-date");
  if (dateInput) {
    dateInput.value = getTodayDateString();
  }

  // Wire up present/absent buttons
  var btnPresent = document.getElementById("btn-mark-present");
  var btnAbsent = document.getElementById("btn-mark-absent");

  if (btnPresent) {
    btnPresent.addEventListener("click", function () {
      handleMarkAttendance("present");
    });
  }

  if (btnAbsent) {
    btnAbsent.addEventListener("click", function () {
      handleMarkAttendance("absent");
    });
  }

  // When subject dropdown changes, load history for that subject
  var select = document.getElementById("subject-select");
  if (select) {
    select.addEventListener("change", function () {
      var user = auth.currentUser;
      if (user && select.value) {
        loadHistory(user.uid, select.value);
      } else {
        var container = document.getElementById("history-container");
        if (container) {
          container.innerHTML =
            '<div class="empty-state">' +
              '<p>Select a subject to view attendance history.</p>' +
            '</div>';
        }
      }
    });
  }

  // Wait for auth state to resolve, then load subjects dropdown
  if (typeof auth !== "undefined" && auth) {
    auth.onAuthStateChanged(function (user) {
      if (user) {
        loadSubjectsDropdown(user.uid);
      }
    });
  }
});
