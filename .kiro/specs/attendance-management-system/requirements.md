# Requirements Document

## Introduction

The Attendance Management System is a full-stack web application that allows students to track their class attendance across multiple subjects. The application uses Firebase for authentication and data storage, Chart.js for visual analytics, and a vanilla HTML/CSS/JavaScript frontend with no build step. All dependencies are loaded via CDN. The system provides real-time attendance percentage calculations, smart predictors for attendance goals, and comprehensive reporting with charts.

## Glossary

- **App**: The Attendance Management System web application
- **Auth_Guard**: The client-side authentication check that protects pages requiring login
- **Auth_Module**: The Firebase Authentication integration handling login, signup, and session management
- **Firestore_Client**: The client-side Firestore SDK used for all database read/write operations
- **Subject_Manager**: The module responsible for CRUD operations on subjects
- **Attendance_Tracker**: The module responsible for marking, editing, and deleting attendance records
- **Dashboard_Module**: The module that computes and displays attendance statistics, alerts, and predictions
- **Reports_Module**: The module that generates charts and summary tables from attendance data
- **Toast_System**: The notification component that displays temporary messages in the top-right corner
- **Theme_Manager**: The module that handles light/dark mode toggling and persistence
- **Config_Validator**: The logic that checks whether Firebase configuration contains placeholder values
- **Navbar**: The sidebar navigation component that collapses to a bottom nav on mobile
- **Attendance_Percentage**: The value computed as (attendedClasses / totalClasses) x 100
- **Skip_Count**: The number of classes a student can skip while maintaining 75% attendance, computed as attendedClasses - (0.75 x totalClasses)
- **Classes_Needed**: The number of additional classes needed to reach 75%, computed as ceil((0.75 x totalClasses - attendedClasses) / 0.25)

## Requirements

### Requirement 1: Firebase Configuration Validation

**User Story:** As a student, I want the app to detect misconfigured Firebase settings on load, so that I get clear setup instructions instead of cryptic errors.

#### Acceptance Criteria

1. WHEN the App loads, THE Config_Validator SHALL check all Firebase configuration values in firebase-config.js for placeholder patterns (e.g., "YOUR_API_KEY", empty strings).
2. IF the Config_Validator detects placeholder values, THEN THE App SHALL display a full-page overlay with the title "Firebase Not Configured" and step-by-step setup instructions.
3. IF Firebase Auth fails to initialize, THEN THE App SHALL display a full-page overlay with a clear Firebase setup guide.
4. THE firebase-config.js SHALL contain clearly labelled placeholder values with comments indicating where the user must insert real Firebase project credentials.

### Requirement 2: User Authentication — Signup

**User Story:** As a new student, I want to create an account with my name, email, and password, so that I can start tracking my attendance.

#### Acceptance Criteria

1. THE signup.html page SHALL present input fields for name, email, password, and confirm password.
2. WHEN the user submits the signup form, THE Auth_Module SHALL validate that the password is at least 6 characters long.
3. WHEN the user submits the signup form, THE Auth_Module SHALL validate that the password and confirm password fields match.
4. IF validation fails, THEN THE Auth_Module SHALL display a descriptive error message via the Toast_System without submitting to Firebase.
5. WHEN validation passes, THE Auth_Module SHALL create a new user account using Firebase Authentication with email and password.
6. WHEN Firebase Authentication account creation succeeds, THE Auth_Module SHALL save a document to the Firestore "users/{userId}" path containing the user name, email, and createdAt timestamp.
7. IF Firebase Authentication returns an error (e.g., email already in use, weak password), THEN THE Auth_Module SHALL display the specific Firebase error message via the Toast_System.
8. WHEN signup completes successfully, THE App SHALL redirect the user to dashboard.html.

### Requirement 3: User Authentication — Login

**User Story:** As a returning student, I want to log in with my email and password, so that I can access my attendance data.

#### Acceptance Criteria

1. THE index.html page SHALL present input fields for email and password.
2. WHEN the user submits the login form, THE Auth_Module SHALL authenticate the user via Firebase Authentication using email and password.
3. IF authentication fails, THEN THE Auth_Module SHALL display a specific error message via the Toast_System (e.g., "Wrong password", "User not found", "Too many attempts").
4. WHEN authentication succeeds, THE App SHALL redirect the user to dashboard.html.
5. WHEN a logged-in user navigates to index.html or signup.html, THE Auth_Guard SHALL redirect the user to dashboard.html.

### Requirement 4: Authentication Guard and Session Management

**User Story:** As a student, I want my data to be protected so that only I can access my attendance information.

#### Acceptance Criteria

1. WHEN a user navigates to dashboard.html, subjects.html, attendance.html, or reports.html, THE Auth_Guard SHALL verify the user is authenticated via Firebase Auth state.
2. IF the user is not authenticated, THEN THE Auth_Guard SHALL redirect the user to index.html.
3. WHEN the user clicks the logout button, THE Auth_Module SHALL call Firebase signOut(), clear local application state, and redirect to index.html.
4. WHILE the Auth_Guard is verifying authentication state, THE App SHALL display a CSS-only loading spinner.

### Requirement 5: Subject Management

**User Story:** As a student, I want to add, view, edit, and delete subjects, so that I can organize my attendance by class.

#### Acceptance Criteria

1. THE subjects.html page SHALL display a form to add a new subject with a subject name input field.
2. WHEN the user submits a new subject, THE Subject_Manager SHALL create a Firestore document in the "subjects" collection with fields: userId, subjectName, totalClasses (initialized to 0), attendedClasses (initialized to 0), and createdAt timestamp.
3. THE Subject_Manager SHALL display all subjects for the authenticated user as cards.
4. THE Subject_Manager SHALL display a color badge on each subject card: green (#10b981) when Attendance_Percentage is 75% or above, yellow (#f59e0b) when Attendance_Percentage is between 65% and 74% inclusive, and red (#ef4444) when Attendance_Percentage is below 65%.
5. WHEN totalClasses for a subject is 0, THE Subject_Manager SHALL display "No classes yet" instead of a percentage.
6. WHEN the user clicks the edit button on a subject card, THE Subject_Manager SHALL allow the user to modify the subject name and save the update to Firestore.
7. WHEN the user clicks the delete button on a subject card, THE Subject_Manager SHALL prompt for confirmation and then delete the subject document and all associated attendance records from Firestore.
8. IF a Firestore read or write operation fails, THEN THE Subject_Manager SHALL display the exact error message via the Toast_System.

### Requirement 6: Mark Attendance

**User Story:** As a student, I want to mark my attendance for a subject on a specific date, so that I can keep an accurate record.

#### Acceptance Criteria

1. THE attendance.html page SHALL display a dropdown of the authenticated user's subjects, a date picker (defaulting to today), and present/absent buttons.
2. WHEN the user marks attendance as "present", THE Attendance_Tracker SHALL create a Firestore document in the "attendance" collection with fields: userId, subjectId, date (YYYY-MM-DD format), status "present", and createdAt timestamp.
3. WHEN the user marks attendance as "absent", THE Attendance_Tracker SHALL create a Firestore document in the "attendance" collection with fields: userId, subjectId, date (YYYY-MM-DD format), status "absent", and createdAt timestamp.
4. WHEN attendance is marked as "present", THE Attendance_Tracker SHALL increment both totalClasses and attendedClasses on the corresponding subject document in Firestore.
5. WHEN attendance is marked as "absent", THE Attendance_Tracker SHALL increment only totalClasses on the corresponding subject document in Firestore.
6. BEFORE creating an attendance record, THE Attendance_Tracker SHALL query Firestore to check for an existing record with the same userId, subjectId, and date combination.
7. IF a duplicate attendance record exists for the same userId, subjectId, and date, THEN THE Attendance_Tracker SHALL display an error message via the Toast_System and prevent the duplicate entry.
8. IF a Firestore operation fails, THEN THE Attendance_Tracker SHALL display the exact error message via the Toast_System.

### Requirement 7: Attendance History and Editing

**User Story:** As a student, I want to view, edit, and delete my past attendance records, so that I can correct mistakes.

#### Acceptance Criteria

1. THE attendance.html page SHALL display a history table of attendance records for the selected subject, showing date, status, and action buttons (edit, delete).
2. WHEN the user clicks the edit button on an attendance record, THE Attendance_Tracker SHALL allow the user to toggle the status between "present" and "absent" and update the Firestore document.
3. WHEN an attendance record status changes from "absent" to "present", THE Attendance_Tracker SHALL increment attendedClasses on the corresponding subject document.
4. WHEN an attendance record status changes from "present" to "absent", THE Attendance_Tracker SHALL decrement attendedClasses on the corresponding subject document.
5. WHEN the user clicks the delete button on an attendance record, THE Attendance_Tracker SHALL prompt for confirmation, delete the Firestore attendance document, and decrement totalClasses (and attendedClasses if the record was "present") on the corresponding subject document.
6. IF a Firestore operation fails during edit or delete, THEN THE Attendance_Tracker SHALL display the exact error message via the Toast_System.

### Requirement 8: Dashboard Statistics and Alerts

**User Story:** As a student, I want to see an overview of my attendance with alerts and predictions, so that I can stay on track.

#### Acceptance Criteria

1. THE Dashboard_Module SHALL display a welcome message including the authenticated user's name.
2. THE Dashboard_Module SHALL display statistics cards showing: total subjects count, overall Attendance_Percentage across all subjects, total classes attended, and total classes conducted.
3. THE Dashboard_Module SHALL compute Attendance_Percentage from raw Firestore counts (attendedClasses and totalClasses) on every page load, without storing or caching the percentage value.
4. THE Dashboard_Module SHALL display an alert banner: red with warning text when overall Attendance_Percentage is below 65%, yellow with caution text when overall Attendance_Percentage is between 65% and 74% inclusive, and green with positive text when overall Attendance_Percentage is 75% or above.
5. WHEN totalClasses across all subjects is 0, THE Dashboard_Module SHALL display "No classes yet" instead of a percentage.
6. THE Dashboard_Module SHALL display a per-subject smart predictor showing Skip_Count (classes that can be skipped while maintaining 75%) and Classes_Needed (additional classes needed to reach 75%).
7. THE Dashboard_Module SHALL compute Skip_Count as: attendedClasses - (0.75 x totalClasses).
8. THE Dashboard_Module SHALL compute Classes_Needed as: ceil((0.75 x totalClasses - attendedClasses) / 0.25).

### Requirement 9: Reports and Charts

**User Story:** As a student, I want to see visual charts and summary tables of my attendance, so that I can analyze my performance.

#### Acceptance Criteria

1. THE Reports_Module SHALL display a bar chart showing Attendance_Percentage per subject using Chart.js loaded via CDN.
2. THE Reports_Module SHALL display a doughnut chart showing overall present vs. absent distribution using Chart.js.
3. IF the Chart.js CDN fails to load, THEN THE Reports_Module SHALL display a plain HTML table as a fallback containing the same data.
4. THE Reports_Module SHALL display a summary table listing each subject with: subject name, total classes, attended classes, Attendance_Percentage, and a status indicator.
5. THE Reports_Module SHALL highlight rows in the summary table using the color system: green (#10b981) for 75% and above, yellow (#f59e0b) for 65%-74%, and red (#ef4444) for below 65%.
6. THE Reports_Module SHALL compute all percentages from raw Firestore counts on every page load.

### Requirement 10: Dark Mode and Theme Persistence

**User Story:** As a student, I want to toggle between light and dark mode, so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Theme_Manager SHALL provide a toggle button accessible from the Navbar on every authenticated page.
2. WHEN the user clicks the theme toggle, THE Theme_Manager SHALL switch between light and dark mode by updating CSS custom properties.
3. THE Theme_Manager SHALL persist the selected theme in localStorage.
4. WHEN any page loads, THE Theme_Manager SHALL apply the stored theme from localStorage before rendering page content to prevent a flash of unstyled content.

### Requirement 11: Responsive Navigation

**User Story:** As a student, I want to navigate the app easily on both desktop and mobile devices.

#### Acceptance Criteria

1. THE Navbar SHALL display as a collapsible sidebar on screens wider than 768px with a hamburger toggle button.
2. WHEN the screen width is 768px or less, THE Navbar SHALL transform into a fixed bottom navigation bar.
3. THE Navbar SHALL include links to: Dashboard, Subjects, Attendance, Reports, and a Logout button.
4. THE Navbar SHALL highlight the currently active page link.

### Requirement 12: Toast Notification System

**User Story:** As a student, I want to see brief, non-intrusive notifications for actions and errors, so that I know what is happening.

#### Acceptance Criteria

1. THE Toast_System SHALL display notifications in the top-right corner of the viewport.
2. THE Toast_System SHALL support success (green), error (red), and warning (yellow) notification types.
3. WHEN a toast notification is displayed, THE Toast_System SHALL automatically dismiss the notification after 3 seconds.
4. THE Toast_System SHALL allow multiple simultaneous notifications stacked vertically.

### Requirement 13: Error Handling and Offline Detection

**User Story:** As a student, I want clear error messages and offline detection, so that I understand issues and can take action.

#### Acceptance Criteria

1. THE App SHALL wrap every Firestore read and write operation in a try/catch block.
2. IF a Firestore operation throws an error, THEN THE App SHALL display a red toast notification with the exact error message.
3. WHEN the App detects navigator.onLine is false, THE App SHALL display a persistent offline banner at the top of the page.
4. WHEN the App detects a Firebase quota exceeded error, THE App SHALL display a specific message indicating the quota has been exceeded.
5. THE App SHALL display alternative stack suggestions (MongoDB Atlas, EmailJS, localStorage for demo mode) in error UI when Firebase services are unavailable.

### Requirement 14: UI Design and Styling

**User Story:** As a student, I want a clean, modern interface with smooth animations, so that the app is pleasant to use.

#### Acceptance Criteria

1. THE App SHALL use CSS custom properties for the color system, spacing, and typography.
2. THE App SHALL load the Inter font from Google Fonts CDN.
3. THE App SHALL use a card-based layout with soft box shadows (e.g., 0 2px 8px rgba(0,0,0,0.1)).
4. THE App SHALL apply smooth fade-in animations on page content load.
5. THE App SHALL display a CSS-only loading spinner while authentication state is being verified.
6. THE App SHALL contain no inline styles; all styling shall reside in css/style.css.
7. THE App SHALL use a mobile-first responsive design approach.

### Requirement 15: Firebase Hosting and Project Configuration

**User Story:** As a developer, I want the project to be ready for Firebase Hosting deployment with proper configuration files.

#### Acceptance Criteria

1. THE project SHALL include a firebase.json file configured to serve the "public" directory with proper rewrites for single-page navigation.
2. THE project SHALL include a .firebaserc file with a placeholder project ID.
3. THE project SHALL include a README.md file with sections for: setup steps, how to run locally, how to deploy to Firebase Hosting, and the folder structure.

### Requirement 16: Firestore Security Rules

**User Story:** As a student, I want my data to be secure so that other users cannot read or modify my attendance records.

#### Acceptance Criteria

1. THE Firestore security rules SHALL allow authenticated users to read and write only documents in the "users" collection where the document ID matches the authenticated user's UID.
2. THE Firestore security rules SHALL allow authenticated users to read and write only documents in the "subjects" collection where the userId field matches the authenticated user's UID.
3. THE Firestore security rules SHALL allow authenticated users to read and write only documents in the "attendance" collection where the userId field matches the authenticated user's UID.
4. THE Firestore security rules SHALL deny all read and write access to unauthenticated users.

### Requirement 17: Code Quality and Documentation

**User Story:** As a developer, I want well-documented, maintainable code, so that the project is easy to understand and extend.

#### Acceptance Criteria

1. THE App SHALL include a comment above every function describing its purpose and any Firestore queries it performs.
2. THE App SHALL define magic numbers as named constants (e.g., ATTENDANCE_THRESHOLD = 75, TOAST_DURATION = 3000).
3. THE App SHALL use no inline styles; all visual styling shall be in css/style.css.
4. THE firebase-config.js file SHALL contain clearly labelled placeholder values with comments indicating each required field.
