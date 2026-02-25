# Attendance Management System

A web application for students to track class attendance across multiple subjects. Built with vanilla HTML/CSS/JavaScript, Firebase Authentication, Firestore, and Chart.js.

## Features

- Email/password authentication (signup and login)
- Add, edit, and delete subjects
- Mark daily attendance as present or absent with duplicate detection
- Dashboard with overall statistics, alerts, and smart predictions
- Visual reports with bar and doughnut charts (Chart.js)
- Dark mode with localStorage persistence
- Responsive design with sidebar and mobile bottom navigation
- Offline detection and error handling

## Setup

### 1. Create a Firebase Project

1. Go to the [Firebase Console](https://console.firebase.google.com/)
2. Click **Add project** and follow the prompts
3. Once created, click **Web** (</>) to register a web app
4. Copy the Firebase configuration object

### 2. Enable Firebase Services

1. In the Firebase Console, go to **Authentication > Sign-in method**
2. Enable **Email/Password** as a sign-in provider
3. Go to **Firestore Database** and click **Create database**
4. Start in **test mode** or apply the security rules from `firestore.rules`

### 3. Configure the App

1. Open `public/js/firebase-config.js`
2. Replace the placeholder values with your Firebase project credentials:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

### 4. Deploy Firestore Security Rules

1. Install the Firebase CLI: `npm install -g firebase-tools`
2. Log in: `firebase login`
3. Set your project: `firebase use your-project-id`
4. Deploy rules: `firebase deploy --only firestore:rules`

## Local Development

No build step is required. Serve the `public/` directory with any static file server:

```bash
# Using Python
python -m http.server 8000 --directory public

# Using Node.js (npx)
npx serve public

# Using PHP
php -S localhost:8000 -t public
```

Then open `http://localhost:8000` in your browser.

## Deployment

Deploy to Firebase Hosting:

```bash
# Install Firebase CLI (if not already installed)
npm install -g firebase-tools

# Log in to Firebase
firebase login

# Initialize project (select Hosting, choose "public" as the directory)
firebase use your-project-id

# Deploy
firebase deploy
```

Your app will be available at `https://your-project-id.web.app`.

## Folder Structure

```
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── firebase-config.js
│   │   ├── app.js
│   │   ├── auth.js
│   │   ├── subjects.js
│   │   ├── attendance.js
│   │   ├── dashboard.js
│   │   └── reports.js
│   ├── index.html
│   ├── signup.html
│   ├── dashboard.html
│   ├── subjects.html
│   ├── attendance.html
│   └── reports.html
├── firebase.json
├── firestore.rules
├── .firebaserc
└── README.md
```
