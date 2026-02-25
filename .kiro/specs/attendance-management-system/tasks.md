# Implementation Plan: Attendance Management System

## Overview

Build a full-stack attendance tracking web app using vanilla HTML/CSS/JavaScript with Firebase (Auth + Firestore) and Chart.js via CDN. Implementation proceeds bottom-up: shared infrastructure first, then page-specific modules, then integration and polish.

## Tasks

- [x] 1. Set up project structure, CSS foundation, and Firebase config
  - [x] 1.1 Create directory structure (`public/`, `public/css/`, `public/js/`) and all HTML page shells (index.html, signup.html, dashboard.html, subjects.html, attendance.html, reports.html) with CDN script tags for Firebase SDK 10.x compat, Chart.js, and Google Fonts (Inter)
    - Each HTML file includes a `#toast-container` div, a loading spinner, and a navbar placeholder
    - _Requirements: 14.1, 14.2, 14.3, 14.6, 15.1_
  - [x] 1.2 Create `css/style.css` with CSS custom properties for colors, spacing, typography, light/dark theme variables, card styles with soft box shadows, fade-in animations, loading spinner, toast positioning, and mobile-first responsive layout
    - Define named constants as CSS custom properties: `--color-green: #10b981`, `--color-yellow: #f59e0b`, `--color-red: #ef4444`
    - Include responsive breakpoint at 768px for navbar transformation
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 10.2_
  - [x] 1.3 Create `js/firebase-config.js` with placeholder values, `validateFirebaseConfig()`, and `showConfigError()` overlay
    - Define `PLACEHOLDER_PATTERNS` constant for detection
    - Export `app`, `auth`, `db` references
    - Show full-page overlay with setup instructions on invalid config
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 17.1, 17.2, 17.4_

- [x] 2. Implement shared utilities (app.js)
  - [x] 2.1 Implement Toast_System in `js/app.js`
    - `showToast(message, type)` creates toast elements in `#toast-container`, auto-dismisses after `TOAST_DURATION` (3000ms)
    - Support "success", "error", "warning" types with color coding
    - Stack multiple toasts vertically
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 17.2_
  - [x] 2.2 Implement Theme_Manager in `js/app.js`
    - `initTheme()` reads localStorage and applies theme class to `<body>` before content renders
    - `toggleTheme()` switches theme, updates localStorage and CSS custom properties
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [x] 2.3 Implement Auth_Guard in `js/app.js`
    - `initAuthGuard()` listens to `firebase.auth().onAuthStateChanged()`
    - Redirect unauthenticated users on protected pages to index.html
    - Redirect authenticated users on public pages to dashboard.html
    - Show CSS loading spinner while verifying auth state
    - _Requirements: 4.1, 4.2, 4.4, 3.5_
  - [x] 2.4 Implement Navbar in `js/app.js`
    - `initNavbar()` sets up sidebar toggle, highlights active page link
    - Responsive: sidebar on >768px, fixed bottom nav on ≤768px
    - Include links to Dashboard, Subjects, Attendance, Reports, and Logout button
    - Theme toggle button in navbar
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 10.1_
  - [x] 2.5 Implement offline detection in `js/app.js`
    - `initOfflineDetection()` listens to online/offline events
    - Show persistent offline banner when navigator.onLine is false
    - Display alternative stack suggestions when Firebase is unavailable
    - _Requirements: 13.3, 13.5_

- [x] 3. Implement authentication (auth.js)
  - [x] 3.1 Implement `handleLogin()` in `js/auth.js` and wire to index.html form
    - Call `firebase.auth().signInWithEmailAndPassword()`
    - On success: redirect to dashboard.html
    - On failure: show specific Firebase error via Toast_System
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [x] 3.2 Implement `handleSignup()` in `js/auth.js` and wire to signup.html form
    - Validate password length ≥ 6 and password === confirmPassword
    - On validation failure: show toast, return early without calling Firebase
    - On success: `createUserWithEmailAndPassword`, write user doc to `users/{uid}` with name, email, createdAt
    - On Firebase error: show specific error via Toast_System
    - On complete success: redirect to dashboard.html
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_
  - [x] 3.3 Implement logout functionality
    - Call `firebase.signOut()`, clear local application state, redirect to index.html
    - Wire to logout button in navbar
    - _Requirements: 4.3_

- [x] 4. Checkpoint - Core infrastructure
  - Ensure all shared modules load correctly, auth flow works end-to-end, toast/theme/navbar function properly. Ask the user if questions arise.

- [x] 5. Implement subject management (subjects.js)
  - [x] 5.1 Implement `addSubject()` and `loadSubjects()` in `js/subjects.js`
    - `addSubject()` creates Firestore doc with userId, subjectName, totalClasses: 0, attendedClasses: 0, createdAt
    - `loadSubjects()` queries subjects where userId matches, renders subject cards
    - Display color badge: green ≥75%, yellow 65-74%, red <65%
    - Show "No classes yet" when totalClasses is 0
    - Wrap all Firestore ops in try/catch, show errors via Toast_System
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.8, 13.1, 13.2_
  - [x] 5.2 Implement `editSubject()` and `deleteSubject()` in `js/subjects.js`
    - `editSubject()` allows modifying subject name, saves to Firestore
    - `deleteSubject()` prompts confirmation, deletes subject doc and all associated attendance records
    - Wrap all Firestore ops in try/catch, show errors via Toast_System
    - _Requirements: 5.6, 5.7, 5.8, 13.1, 13.2_
  - [ ]* 5.3 Write unit tests for `computeAttendancePercentage()` and `getAttendanceBadgeColor()`
    - Test percentage computation with various attended/total values including 0/0
    - Test badge color thresholds at boundaries (64%, 65%, 74%, 75%)
    - _Requirements: 5.4, 5.5_

- [x] 6. Implement attendance tracking (attendance.js)
  - [x] 6.1 Implement `markAttendance()` and `checkDuplicate()` in `js/attendance.js`
    - Render subject dropdown, date picker (default today), present/absent buttons on attendance.html
    - `checkDuplicate()` queries Firestore for existing record with same userId, subjectId, date
    - `markAttendance()` creates attendance doc and updates subject counters atomically
    - Present: increment both totalClasses and attendedClasses
    - Absent: increment only totalClasses
    - Show error toast on duplicate, success toast on creation
    - Wrap all Firestore ops in try/catch
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 13.1, 13.2_
  - [x] 6.2 Implement `loadHistory()`, `editAttendanceStatus()`, and `deleteAttendanceRecord()` in `js/attendance.js`
    - `loadHistory()` renders history table with date, status, edit/delete buttons
    - `editAttendanceStatus()` toggles status and adjusts attendedClasses (+1 or -1)
    - `deleteAttendanceRecord()` prompts confirmation, deletes doc, decrements totalClasses (and attendedClasses if present)
    - Wrap all Firestore ops in try/catch
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 13.1, 13.2_
  - [ ]* 6.3 Write unit tests for attendance counter logic
    - Test that marking present increments both counters
    - Test that marking absent increments only totalClasses
    - Test edit from absent→present increments attendedClasses
    - Test edit from present→absent decrements attendedClasses
    - Test delete decrements correct counters based on status
    - _Requirements: 6.4, 6.5, 7.3, 7.4, 7.5_

- [x] 7. Checkpoint - Subject and attendance modules
  - Ensure subjects CRUD and attendance marking/editing/deleting work correctly with proper counter updates. Ask the user if questions arise.

- [x] 8. Implement dashboard (dashboard.js)
  - [x] 8.1 Implement `loadDashboard()` and statistics computation in `js/dashboard.js`
    - Display welcome message with user's name from Firestore
    - Compute and display: total subjects, overall attendance percentage, total attended, total conducted
    - Compute from raw Firestore counts on every page load (never cache percentage)
    - Show "No classes yet" when totalClasses across all subjects is 0
    - _Requirements: 8.1, 8.2, 8.3, 8.5_
  - [x] 8.2 Implement alert banner and smart predictor in `js/dashboard.js`
    - Alert banner: red <65%, yellow 65-74%, green ≥75%
    - Per-subject predictor showing Skip_Count and Classes_Needed
    - `computeSkipCount()`: attendedClasses - (0.75 × totalClasses)
    - `computeClassesNeeded()`: Math.ceil((0.75 × totalClasses - attendedClasses) / 0.25), return 0 if already ≥75%
    - _Requirements: 8.4, 8.6, 8.7, 8.8_
  - [ ]* 8.3 Write property tests for dashboard computations
    - **Property 1: Skip_Count formula correctness** — For any attended ≥ 0 and total ≥ 0, `computeSkipCount(attended, total)` equals `attended - 0.75 * total`
    - **Validates: Requirements 8.7**
    - **Property 2: Classes_Needed formula correctness** — For any attended ≥ 0 and total ≥ attended, if `attended / total < 0.75` then `computeClassesNeeded(attended, total)` equals `Math.ceil((0.75 * total - attended) / 0.25)`, else returns 0
    - **Validates: Requirements 8.8**
    - **Property 3: Percentage computation consistency** — For any attended ≥ 0 and total > 0, `computeAttendancePercentage(attended, total)` equals `(attended / total) * 100`
    - **Validates: Requirements 8.3**

- [x] 9. Implement reports (reports.js)
  - [x] 9.1 Implement `loadReports()`, charts, and summary table in `js/reports.js`
    - `isChartJsAvailable()` checks if `window.Chart` is defined
    - `renderBarChart()` creates Chart.js bar chart of attendance % per subject
    - `renderDoughnutChart()` creates Chart.js doughnut chart of present vs absent
    - `renderFallbackTable()` renders plain HTML table if Chart.js CDN fails
    - `renderSummaryTable()` renders table with color-coded rows (green/yellow/red)
    - Compute all percentages from raw Firestore counts on every page load
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 13.1, 13.2_

- [x] 10. Implement Firestore security rules and project config
  - [x] 10.1 Create `firestore.rules` with security rules
    - Users collection: read/write only where doc ID matches auth UID
    - Subjects collection: read/write only where userId field matches auth UID
    - Attendance collection: read/write only where userId field matches auth UID
    - Deny all access to unauthenticated users
    - _Requirements: 16.1, 16.2, 16.3, 16.4_
  - [x] 10.2 Create `firebase.json` and `.firebaserc` configuration files
    - firebase.json: serve "public" directory with proper rewrites
    - .firebaserc: placeholder project ID
    - _Requirements: 15.1, 15.2_
  - [x] 10.3 Create `README.md` with setup steps, local run instructions, deployment guide, and folder structure
    - _Requirements: 15.3_

- [x] 11. Final integration and code quality pass
  - [x] 11.1 Wire all page-specific JS modules to their HTML pages
    - Ensure each protected page calls `initAuthGuard()`, `initTheme()`, `initNavbar()`, `initOfflineDetection()`
    - Ensure index.html and signup.html wire to auth.js handlers
    - Verify no inline styles exist; all styling in css/style.css
    - _Requirements: 4.1, 4.4, 10.4, 14.6, 17.3_
  - [x] 11.2 Add function documentation comments and named constants
    - Comment above every function describing purpose and Firestore queries
    - Define magic numbers as named constants (ATTENDANCE_THRESHOLD, TOAST_DURATION, WARNING_THRESHOLD, etc.)
    - _Requirements: 17.1, 17.2_
  - [x] 11.3 Handle Firebase quota exceeded error and error UI
    - Detect quota exceeded errors and show specific message
    - Display alternative stack suggestions in error UI
    - _Requirements: 13.4, 13.5_

- [x] 12. Final checkpoint - Full integration
  - Ensure all pages work together, navigation flows correctly, theme persists across pages, all error handling is in place. Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- All JS uses vanilla ES modules with Firebase compat SDK from CDN — no build step needed
- Percentages are always computed from raw Firestore counts, never stored
