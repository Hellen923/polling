// Firestore Security Rules for Real-Time Polling App
// Updated to allow unauthenticated access

const firestoreRules = `
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Polls collection rules
    match /polls/{pollId} {
      // Allow anyone to read polls
      allow read: if true;

      // Allow anyone to create polls (no auth required)
      allow create: if true;

      // Allow anyone to vote
      allow update: if true;

      // Only allow delete with auth
      allow delete: if request.auth != null;
    }

    // Support for artifacts structure
    match /artifacts/{artifactId}/public/data/polls/{pollId} {
      allow read: if true;
      allow create: if true;
      allow update: if true;
      allow delete: if request.auth != null;
    }
  }
}
`;

module.exports = firestoreRules;