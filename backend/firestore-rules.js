// Firestore Security Rules for Real-Time Polling App
// These rules ensure data integrity and security

const firestoreRules = `
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Polls collection rules
    match /polls/{pollId} {
      // Allow anyone to read polls (for sharing)
      allow read: if true;

      // Allow authenticated users to create polls
      allow create: if request.auth != null &&
        request.resource.data.question is string &&
        request.resource.data.question.size() > 0 &&
        request.resource.data.options is list &&
        request.resource.data.options.size() >= 2 &&
        request.resource.data.options.size() <= 10 &&
        request.resource.data.createdBy == request.auth.uid &&
        request.resource.data.votes == {} &&
        request.resource.data.createdAt == request.time;

      // Allow voting with strict validation
      allow update: if request.auth != null &&
        // User hasn't voted before
        !(request.auth.uid in resource.data.votes) &&
        // Only votes field is being updated
        request.resource.data.diff(resource.data).affectedKeys() == ['votes'].toSet() &&
        // Vote is a valid option index
        request.resource.data.votes[request.auth.uid] is int &&
        request.resource.data.votes[request.auth.uid] >= 0 &&
        request.resource.data.votes[request.auth.uid] < resource.data.options.size() &&
        // All other fields remain unchanged
        request.resource.data.question == resource.data.question &&
        request.resource.data.options == resource.data.options &&
        request.resource.data.createdBy == resource.data.createdBy &&
        request.resource.data.createdAt == resource.data.createdAt;

      // Prevent deletion of polls
      allow delete: if false;
    }
  }
}
`;

module.exports = firestoreRules;