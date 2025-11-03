# Real-Time Polling App Backend

This backend provides Firebase Firestore integration for the real-time polling application.

## Features

- **Real-time Database**: Firestore for instant data synchronization
- **User Authentication**: Anonymous authentication to prevent double voting
- **Poll Management**: CRUD operations for polls and votes
- **Data Integrity**: Atomic operations to ensure vote consistency

## Firebase Setup

1. Create a Firebase project at https://console.firebase.google.com/
2. Enable Firestore Database
3. Enable Anonymous Authentication
4. Update the configuration in `src/firebase.js`

## Database Structure

### Polls Collection
```javascript
{
  id: "auto-generated",
  question: "What's your favorite color?",
  options: ["Red", "Blue", "Green"],
  votes: {
    "userId1": 0,  // Index of selected option
    "userId2": 2
  },
  createdBy: "userId",
  createdAt: "timestamp"
}
```

## API Endpoints (via Firebase SDK)

- `createPoll(question, options)` - Create new poll
- `vote(pollId, optionIndex)` - Cast vote on poll
- `getPoll(pollId)` - Get specific poll data
- `getAllPolls()` - Get all polls with real-time updates

## Security Rules

```javascript
// Firestore Security Rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /polls/{pollId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update: if request.auth != null &&
        // Only allow voting if user hasn't voted before
        !(request.auth.uid in resource.data.votes) &&
        // Ensure vote is valid option index
        request.resource.data.votes[request.auth.uid] is int &&
        request.resource.data.votes[request.auth.uid] >= 0 &&
        request.resource.data.votes[request.auth.uid] < resource.data.options.size();
    }
  }
}
```

## Real-time Updates

The app uses Firestore's `onSnapshot` listeners to provide real-time updates:

```javascript
// Listen for poll changes
const unsubscribe = onSnapshot(doc(db, 'polls', pollId), (doc) => {
  const pollData = doc.data();
  // Update UI with new data
});