// ============================================================
// reports.js — Reports_Module
// Renders Chart.js charts (bar + doughnut), summary table,
// and handles CDN failure fallback with plain HTML tables.
// All functions are global (no ES modules) — loaded via <script> tag.
// Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 13.1, 13.2
// ============================================================

// References to Chart.js instances so they can be destroyed on reload
var barChartInstance = null;
var doughnutChartInstance = null;

/**
 * Checks whether Chart.js loaded successfully from the CDN.
 * Returns true if window.Chart is defined, false otherwise.
 * Used to decide between rendering Chart.js charts or a fallback table (Req 9.3).
 *
 * @returns {boolean} True if Chart.js is available.
 */
function isChartJsAvailable() {
  return typeof window.Chart !== "undefined";
}

/**
 * Escapes HTML special characters to prevent XSS when rendering
 * user-provided text (e.g., subject names) into the DOM.
 *
 * @param {string} str - The string to escape.
 * @returns {string} The escaped string.
 */
function escapeHTMLReports(str) {
  var div = document.createElement("div");
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/**
 * Computes attendance percentage from raw counts (Req 9.6).
 * Percentage is always computed from raw Firestore counts, never cached.
 *
 * @param {number} attended - Number of classes attended.
 * @param {number} total - Total number of classes conducted.
 * @returns {number} Attendance percentage, or 0 if total is 0.
 */
function computeReportPercentage(attended, total) {
  if (total === 0) return 0;
  return (attended / total) * 100;
}

/**
 * Returns the CSS row class and badge class based on attendance percentage (Req 9.5).
 * - Green: ≥75%
 * - Yellow: 65%-74%
 * - Red: <65%
 *
 * @param {number} percentage - Attendance percentage.
 * @returns {{ rowClass: string, badgeClass: string, label: string }}
 */
function getRowColorInfo(percentage) {
  if (percentage >= ATTENDANCE_THRESHOLD) {
    return { rowClass: "row-green", badgeClass: "badge-green", label: "Good" };
  }
  if (percentage >= WARNING_THRESHOLD) {
    return { rowClass: "row-yellow", badgeClass: "badge-yellow", label: "Warning" };
  }
  return { rowClass: "row-red", badgeClass: "badge-red", label: "Low" };
}

/**
 * Creates a Chart.js bar chart showing attendance percentage per subject (Req 9.1).
 * One bar per subject with percentage on the y-axis (0-100).
 * Bars are color-coded: green ≥75%, yellow 65-74%, red <65%.
 * Destroys any existing bar chart instance before creating a new one.
 *
 * @param {Array<Object>} subjects - Array of subject data objects with subjectName, attendedClasses, totalClasses.
 */
function renderBarChart(subjects) {
  var canvas = document.getElementById("bar-chart");
  if (!canvas) return;

  // Destroy previous instance to prevent memory leaks
  if (barChartInstance) {
    barChartInstance.destroy();
    barChartInstance = null;
  }

  var labels = [];
  var data = [];
  var colors = [];

  for (var i = 0; i < subjects.length; i++) {
    var subj = subjects[i];
    var attended = subj.attendedClasses || 0;
    var total = subj.totalClasses || 0;
    var pct = computeReportPercentage(attended, total);

    labels.push(subj.subjectName);
    data.push(Math.round(pct * 10) / 10);

    if (pct >= ATTENDANCE_THRESHOLD) {
      colors.push("#10b981");
    } else if (pct >= WARNING_THRESHOLD) {
      colors.push("#f59e0b");
    } else {
      colors.push("#ef4444");
    }
  }

  barChartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "Attendance %",
        data: data,
        backgroundColor: colors,
        borderRadius: 6,
        maxBarThickness: 60
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          ticks: {
            callback: function (value) { return value + "%"; }
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (context) { return context.parsed.y.toFixed(1) + "%"; }
          }
        }
      }
    }
  });
}

/**
 * Creates a Chart.js doughnut chart showing total present vs absent
 * across all subjects (Req 9.2).
 * Destroys any existing doughnut chart instance before creating a new one.
 *
 * @param {number} totalAttended - Total classes attended across all subjects.
 * @param {number} totalAbsent - Total classes missed across all subjects.
 */
function renderDoughnutChart(totalAttended, totalAbsent) {
  var canvas = document.getElementById("doughnut-chart");
  if (!canvas) return;

  // Destroy previous instance to prevent memory leaks
  if (doughnutChartInstance) {
    doughnutChartInstance.destroy();
    doughnutChartInstance = null;
  }

  doughnutChartInstance = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["Present", "Absent"],
      datasets: [{
        data: [totalAttended, totalAbsent],
        backgroundColor: ["#10b981", "#ef4444"],
        borderWidth: 0,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: { padding: 16 }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              var total = context.dataset.data[0] + context.dataset.data[1];
              var pct = total > 0 ? ((context.parsed / total) * 100).toFixed(1) : "0.0";
              return context.label + ": " + context.parsed + " (" + pct + "%)";
            }
          }
        }
      }
    }
  });
}

/**
 * Renders a plain HTML fallback table when Chart.js CDN fails to load (Req 9.3).
 * Displays the same data that would appear in the bar and doughnut charts:
 * subject name, attended, total, and percentage.
 *
 * @param {Array<Object>} subjects - Array of subject data objects.
 */
function renderFallbackTable(subjects) {
  var container = document.getElementById("charts-section");
  if (!container) return;

  if (subjects.length === 0) {
    container.innerHTML = '<div class="empty-state">No subjects found. Add subjects to see reports.</div>';
    return;
  }

  var totalAttended = 0;
  var totalClasses = 0;
  var rowsHTML = "";

  for (var i = 0; i < subjects.length; i++) {
    var subj = subjects[i];
    var attended = subj.attendedClasses || 0;
    var total = subj.totalClasses || 0;
    var pct = computeReportPercentage(attended, total);
    var colorInfo = getRowColorInfo(pct);

    totalAttended += attended;
    totalClasses += total;

    rowsHTML +=
      '<tr class="' + colorInfo.rowClass + '">' +
        "<td>" + escapeHTMLReports(subj.subjectName) + "</td>" +
        "<td>" + attended + "</td>" +
        "<td>" + total + "</td>" +
        "<td>" + pct.toFixed(1) + "%</td>" +
      "</tr>";
  }

  var totalAbsent = totalClasses - totalAttended;
  var overallPct = computeReportPercentage(totalAttended, totalClasses);

  container.innerHTML =
    '<div class="section">' +
      '<h2 class="section-title">Attendance Data (Charts unavailable)</h2>' +
      '<p class="fallback-note">Chart.js failed to load. Showing data in table format.</p>' +
      '<div class="table-container">' +
        '<table>' +
          "<thead><tr>" +
            "<th>Subject</th><th>Attended</th><th>Total</th><th>Percentage</th>" +
          "</tr></thead>" +
          "<tbody>" + rowsHTML + "</tbody>" +
          "<tfoot><tr>" +
            "<td><strong>Overall</strong></td>" +
            "<td><strong>" + totalAttended + "</strong></td>" +
            "<td><strong>" + totalClasses + "</strong></td>" +
            "<td><strong>" + overallPct.toFixed(1) + "%</strong></td>" +
          "</tr></tfoot>" +
        "</table>" +
      "</div>" +
      '<p class="fallback-summary">' +
        "Present: " + totalAttended + " | Absent: " + totalAbsent +
      "</p>" +
    "</div>";
}

/**
 * Renders the summary table listing each subject with color-coded rows (Req 9.4, 9.5).
 * Columns: Subject Name, Total Classes, Attended, Percentage, Status (color badge).
 * Row colors: green ≥75%, yellow 65-74%, red <65%.
 * Percentages are computed from raw Firestore counts (Req 9.6).
 *
 * @param {Array<Object>} subjects - Array of subject data objects.
 */
function renderSummaryTable(subjects) {
  var container = document.getElementById("summary-table-section");
  if (!container) return;

  if (subjects.length === 0) {
    container.innerHTML =
      '<div class="section">' +
        '<h2 class="section-title">Summary</h2>' +
        '<div class="empty-state">No subjects found. Add subjects to see the summary.</div>' +
      '</div>';
    return;
  }

  var rowsHTML = "";
  for (var i = 0; i < subjects.length; i++) {
    var subj = subjects[i];
    var attended = subj.attendedClasses || 0;
    var total = subj.totalClasses || 0;
    var pct = computeReportPercentage(attended, total);
    var colorInfo = getRowColorInfo(pct);

    var pctDisplay = total === 0 ? "No classes yet" : pct.toFixed(1) + "%";

    rowsHTML +=
      '<tr class="' + colorInfo.rowClass + '">' +
        "<td>" + escapeHTMLReports(subj.subjectName) + "</td>" +
        "<td>" + total + "</td>" +
        "<td>" + attended + "</td>" +
        "<td>" + pctDisplay + "</td>" +
        '<td><span class="badge ' + colorInfo.badgeClass + '">' + colorInfo.label + "</span></td>" +
      "</tr>";
  }

  container.innerHTML =
    '<div class="section">' +
      '<h2 class="section-title">Summary</h2>' +
      '<div class="table-container">' +
        '<table>' +
          "<thead><tr>" +
            "<th>Subject Name</th><th>Total Classes</th><th>Attended</th><th>Percentage</th><th>Status</th>" +
          "</tr></thead>" +
          "<tbody>" + rowsHTML + "</tbody>" +
        "</table>" +
      "</div>" +
    "</div>';
}

/**
 * Loads the reports page for the authenticated user (Req 9.1-9.6, 13.1, 13.2).
 * Fetches all subjects from Firestore, computes percentages from raw counts
 * on every page load, then renders:
 * - Bar chart (attendance % per subject) or fallback table if Chart.js unavailable
 * - Doughnut chart (total present vs absent) or fallback table
 * - Summary table with color-coded rows
 *
 * Firestore query: db.collection("subjects").where("userId", "==", uid)
 *
 * @param {string} userId - The authenticated user's Firebase UID.
 */
function loadReports(userId) {
  var mainContent = document.getElementById("main-content");
  if (!mainContent) return;

  // Render the page structure
  mainContent.innerHTML =
    '<div class="page-header">' +
      '<h1 class="page-title">Reports & Analytics</h1>' +
    '</div>' +
    '<div id="charts-section"></div>' +
    '<div id="summary-table-section"></div>';

  try {
    db.collection("subjects").where("userId", "==", userId).get()
      .then(function (snapshot) {
        var subjects = [];
        snapshot.forEach(function (doc) {
          var data = doc.data();
          data.id = doc.id;
          subjects.push(data);
        });

        if (subjects.length === 0) {
          var chartsSection = document.getElementById("charts-section");
          if (chartsSection) {
            chartsSection.innerHTML = '<div class="empty-state">No subjects found. Add subjects to see reports.</div>';
          }
          renderSummaryTable(subjects);
          return;
        }

        // Compute totals from raw Firestore counts (Req 9.6)
        var totalAttended = 0;
        var totalClasses = 0;
        for (var i = 0; i < subjects.length; i++) {
          totalAttended += subjects[i].attendedClasses || 0;
          totalClasses += subjects[i].totalClasses || 0;
        }
        var totalAbsent = totalClasses - totalAttended;

        // Render charts or fallback (Req 9.3)
        if (isChartJsAvailable()) {
          var chartsContainer = document.getElementById("charts-section");
          if (chartsContainer) {
            chartsContainer.innerHTML =
              '<div class="section">' +
                '<h2 class="section-title">Attendance Charts</h2>' +
                '<div class="chart-grid">' +
                  '<div class="card chart-container">' +
                    '<canvas id="bar-chart"></canvas>' +
                  '</div>' +
                  '<div class="card chart-container">' +
                    '<canvas id="doughnut-chart"></canvas>' +
                  '</div>' +
                '</div>' +
              '</div>';
          }
          renderBarChart(subjects);
          renderDoughnutChart(totalAttended, totalAbsent);
        } else {
          renderFallbackTable(subjects);
        }

        // Always render summary table (Req 9.4)
        renderSummaryTable(subjects);
      })
      .catch(function (error) {
        handleFirestoreError(error, "Failed to load reports");
        mainContent.innerHTML =
          '<div class="page-header">' +
            '<h1 class="page-title">Reports & Analytics</h1>' +
          '</div>' +
          '<div class="empty-state">Failed to load reports. Please try again.</div>';
      });
  } catch (error) {
    handleFirestoreError(error, "Failed to load reports");
  }
}

// ============================================================
// Initialization
// Wait for DOMContentLoaded, then listen for auth state.
// Once authenticated, load the reports.
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  if (!auth) return;

  auth.onAuthStateChanged(function (user) {
    if (user) {
      loadReports(user.uid);
    }
  });
});
