# Design Document: Attendance Management System

## Overview

The Attendance Management System is a client-side web application that enables students to track class attendance across multiple subjects. It uses a backend abstraction layer that supports both Firebase and Supabase as interchangeable backends. Chart.js provides visual analytics, and the frontend is vanilla HTML/CSS/JavaScript with no build step. All third-party libraries are loaded via CDN.

The architecture is a single-page-per-feature model: each HTML page (index.html, signup.html, dashboard.html, subjects.html, attendance.html, reports.html) loads shared JS modules for Firebase config, authentication, theming, and toast notifications, plus a page-specific JS module for its own logic.

Key design decisions:
- **No build step**: All JS is vanilla ES modules loaded via `<script>` tags with Firebase compat SDK from CDN. This keeps deployment simple (just static files).
- **Firestore as single source of truth**: Attendance percentages are always computed from raw `attendedClasses` and `totalClasses` counts stored on subject documents. Percentages are never cached or stored.
- **Denormalized counters on subjects**: `totalClasses` and `attendedClasses` are maintained on each subject document and updated atomically when attendance is marked, edited, or deleted. This avoids expensive aggregation queries on every page load.
- **Client-side auth guard**: Each protected page checks `firebase.auth().onAuthStateChanged()` before rendering content. Unauthenticated users are redirected to `index.html`.

## Architecture

```mermaid
graph TD
    subgraph Browser
        HTML[HTML Pages]
        CSS[css/style.css]
        JS_Config[js/firebase-config.js]
        JS_Auth[js/auth.js]
        JS_App[js/app.js]
        JS_Dashboard[js/dashboard.js]
        JS_Subjects[js/subjects.js]
        JS_Attendance[js/attendance.js]
        JS_Reports[js/reports.js]
    end

    subgraph Firebase
        Auth[Firebase Auth]
        Firestore[(Firestore DB)]
        Hosting[Firebase Hosting]
    end

    subgraph CDN
        ChartJS[Chart.js]
        Fonts[Google Fonts - Inter]
        FirebaseSDK[Firebase SDK 10.x compat]
    end

    HTML --> CSS
    HTML --> JS_Config
    HTML --> JS_App
    JS_App --> JS_Auth
    JS_App --> JS_Config
    JS_Dashboard --> JS_Config
    JS_Subjects --> JS_Config
    JS_Attendance --> JS_Config
    JS_Reports --> JS_Config
    JS_Reports --> ChartJS

    JS_Auth --> Auth
    JS_Dashboard --> Firestore
    JS_Subjects --> Firestore
    JS_Attendance --> Firestore
    JS_Reports --> Firestore

    Hosting --> HTML
```

### Page Flow

```mermaid
graph LR
    A[index.html - Login] -->|Auth Success| D[dashboard.html]
    B[signup.html - Register] -->|Auth Success| D
    D --> S[subjects.html]
    D --> AT[attendance.html]
    D --> R[reports.html]
    S --> D
    AT --> D
    R --> D
    D -->|Logout| A
```

### Data Flow for Attendance Marking

```mermaid
sequenceDiagram
    participant U as User
    participant AT as attendance.js
    participant FS as Firestore

    U->>AT: Select subject, date, status
    AT->>FS: Query attendance (userId, subjectId, date)
    FS-->>AT: Existing record check
    alt Duplicate exists
        AT->>U: Show error toast
    else No duplicate
        AT->>FS: Create attendance doc
        AT->>FS: Update subject counters (increment)
        AT->>U: Show success toast
        AT->>AT: Refresh history table
    end
```

## Components and Interfaces

### 1. firebase-config.js — Config_Validator

**Responsibilities**: Initialize Firebase app, export Firestore/Auth references, validate config for placeholder values.

**Interface**:
```javascript
// Constants
const PLACEHOLDER_PATTERNS = ["YOUR_", "xxx", ""];

// Exports
const app;       // firebase.initializeApp(firebaseConfig)
const auth;      // firebase.auth()
const db;        // firebase.firestore()

// Functions
function validateFirebaseConfig(config) → boolean
// Returns true if all config values are real (no placeholders).
// On failure, calls showConfigError() to render the overlay.

function showConfigError()
// Renders a full-page overlay with setup instructions.
```

### 2. app.js — Shared Utilities (Auth_Guard, Toast_System, Theme_Manager, Navbar)

**Responsibilities**: Auth guard for protected pages, toast notifications, theme toggling, navbar behavior, offline detection.

**Interface**:
```javascript
// Constants
const TOAST_DURATION = 3000;
const ATTENDANCE_THRESHOLD = 75;
const WARNING_THRESHOLD = 65;
const PROTECTED_PAGES = ["dashboard.html", "subjects.html", "attendance.html", "reports.html"];
const PUBLIC_PAGES = ["index.html", "signup.html"];

// Auth Guard
function initAuthGuard()
// Listens to firebase.auth().onAuthStateChanged().
// If on a protected page and not authenticated → redirect to index.html.
// If on a public page and authenticated → redirect to dashboard.html.
// Shows loading spinner while checking.

// Toast System
function showToast(message, type = "success") → void
// type: "success" | "error" | "warning"
// Creates a toast element in #toast-container, auto-dismisses after TOAST_DURATION ms.

// Theme Manager
function initTheme() → void
// Reads theme from localStorage, applies CSS class to <body> before content renders.

function toggleTheme() → void
// Switches theme, updates localStorage, updates CSS custom properties.

// Navbar
function initNavbar() → void
// Sets up sidebar toggle, highlights active page, handles responsive bottom nav.

// Offline Detection
function initOfflineDetection() → void
// Listens to online/offline events, shows/hides persistent banner.
```

### 3. auth.js — Auth_Module

**Responsibilities**: Handle login and signup form submissions, validation, Firebase Auth calls, Firestore user doc creation.

**Interface**:
```javascript
// Login (index.html)
function handleLogin(email, password) → Promise<void>
// Calls firebase.auth().signInWithEmailAndPassword().
// On success: redirect to dashboard.html.
// On failure: showToast with Firebase error message.

// Signup (signup.html)
function handleSignup(name, email, password, confirmPassword) → Promise<void>
// Validates password length >= 6, password === confirmPassword.
// On validation failure: showToast with specific message, return early.
// On success: createUserWithEmailAndPassword, then write to users/{uid}.
// On Firebase error: showToast with Firebase error message.
// On complete success: redirect to dashboard.html.
```

### 4. subjects.js — Subject_Manager

**Responsibilities**: CRUD operations on subjects, display subject cards with color badges.

**Interface**:
```javascript
function loadSubjects(userId) → Promise<void>
// Queries Firestore subjects where userId matches, renders cards.

function addSubject(userId, subjectName) → Promise<void>
// Creates Firestore doc: { userId, subjectName, totalClasses: 0, attendedClasses: 0, createdAt }.

function editSubject(subjectId, newName) → Promise<void>
// Updates subjectName field in Firestore.

function deleteSubject(subjectId) → Promise<void>
// Deletes subject doc and all attendance records where subjectId matches.

function getAttendanceBadgeColor(attendedClasses, totalClasses) → string
// Returns "#10b981" (green) if >= 75%, "#f59e0b" (yellow) if 65-74%, "#ef4444" (red) if < 65%.
// Returns null if totalClasses === 0.

function computeAttendancePercentage(attended, total) → number
// Returns (attended / total) * 100. Returns 0 if total === 0.
```

### 5. attendance.js — Attendance_Tracker

**Responsibilities**: Mark attendance, check duplicates, manage history, edit/delete records with counter updates.

**Interface**:
```javascript
function markAttendance(userId, subjectId, date, status) → Promise<void>
// Checks for duplicate (userId + subjectId + date).
// Creates attendance doc: { userId, subjectId, date, status, createdAt }.
// Updates subject counters: totalClasses++ always, attendedClasses++ if present.

function checkDuplicate(userId, subjectId, date) → Promise<boolean>
// Queries Firestore for existing record with same userId, subjectId, date.

function loadHistory(userId, subjectId) → Promise<void>
// Queries attendance records for the subject, renders history table.

function editAttendanceStatus(recordId, subjectId, oldStatus, newStatus) → Promise<void>
// Updates attendance doc status.
// If absent→present: attendedClasses++ on subject.
// If present→absent: attendedClasses-- on subject.

function deleteAttendanceRecord(recordId, subjectId, status) → Promise<void>
// Deletes attendance doc.
// Decrements totalClasses on subject.
// If status was "present": also decrements attendedClasses.
```

### 6. dashboard.js — Dashboard_Module

**Responsibilities**: Compute and display overall stats, per-subject predictions, alert banners.

**Interface**:
```javascript
function loadDashboard(userId) → Promise<void>
// Fetches all subjects for user, computes aggregates, renders UI.

function computeOverallStats(subjects) → { totalSubjects, totalAttended, totalClasses, overallPercentage }
// Aggregates across all subjects. overallPercentage = (totalAttended / totalClasses) * 100.

function computeSkipCount(attended, total) → number
// Returns attended - (0.75 * total). Negative means deficit.

function computeClassesNeeded(attended, total) → number
// Returns Math.ceil((0.75 * total - attended) / 0.25). Returns 0 if already at 75%.

function getAlertLevel(percentage) → { color, message }
// Returns red/yellow/green alert config based on percentage thresholds.
```

### 7. reports.js — Reports_Module

**Responsibilities**: Render Chart.js charts, summary table, handle CDN failure fallback.

**Interface**:
```javascript
function loadReports(userId) → Promise<void>
// Fetches subjects, renders charts and summary table.

function renderBarChart(subjects) → void
// Creates Chart.js bar chart of attendance % per subject.

function renderDoughnutChart(totalAttended, totalAbsent) → void
// Creates Chart.js doughnut chart of present vs absent.

function renderSummaryTable(subjects) → void
// Renders HTML table with color-coded rows.

function renderFallbackTable(subjects) → void
// Plain HTML table fallback if Chart.js is unavailable.

function isChartJsAvailable() → boolean
// Checks if window.Chart is defined.
```

## Data Models

### Firestore Collections

#### users/{userId}
```javascript
{
  name: string,          // User's display name
  email: string,         // User's email address
  createdAt: Timestamp   // Account creation time
}
```
- Document ID = Firebase Auth UID
- Created on signup, read on dashboard for welcome message

#### subjects/{subjectId}
```javascript
{
  userId: string,           // Owner's Firebase Auth UID
  subjectName: string,      // e.g., "Mathematics"
  totalClasses: number,     // Total classes recorded (present + absent)
  attendedClasses: number,  // Classes marked as "present"
  createdAt: Timestamp      // Subject creation time
}
```
- Auto-generated document ID
- `totalClasses` and `attendedClasses` are denormalized counters updated atomically on every attendance action
- Attendance percentage is always computed as `(attendedClasses / totalClasses) * 100` — never stored

#### attendance/{recordId}
```javascript
{
  userId: string,      // Owner's Firebase Auth UID
  subjectId: string,   // Reference to subjects collection
  date: string,        // "YYYY-MM-DD" format
  status: string,      // "present" or "absent"
  createdAt: Timestamp // Record creation time
}
```
- Auto-generated document ID
- Unique constraint enforced in application code: one record per (userId, subjectId, date)

### Firestore Indexes

The following composite indexes are needed:

| Collection | Fields | Purpose |
|---|---|---|
| subjects | userId ASC, createdAt ASC | Load user's subjects |
| attendance | userId ASC, subjectId ASC, date ASC | Duplicate check & history |

### localStorage Keys

| Key | Value | Purpose |
|---|---|---|
| `theme` | `"light"` or `"dark"` | Theme persistence |

### Computed Values (never stored)

| Value | Formula | Used In |
|---|---|---|
| Attendance_Percentage | `(attendedClasses / totalClasses) * 100` | Dashboard, Subjects, Reports |
| Skip_Count | `attendedClasses - (0.75 * totalClasses)` | Dashboard predictor |
| Classes_Needed | `Math.ceil((0.75 * totalClasses - attendedClasses) / 0.25)` | Dashboard predictor |

