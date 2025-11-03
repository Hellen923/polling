import { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, onSnapshot, doc, updateDoc, getDoc } from 'firebase/firestore';

function App() {
  const [user, setUser] = useState(null);
  const [polls, setPolls] = useState([]);
  const [currentPoll, setCurrentPoll] = useState(null);
  const [newPollQuestion, setNewPollQuestion] = useState('');
  const [newPollOptions, setNewPollOptions] = useState(['', '']);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Authenticate user anonymously
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
      } else {
        signInAnonymously(auth);
      }
      setLoading(false);
    });

    // Listen for polls
    const unsubscribePolls = onSnapshot(collection(db, 'polls'), (snapshot) => {
      const pollsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPolls(pollsData);
    });

    return () => {
      unsubscribeAuth();
      unsubscribePolls();
    };
  }, []);

  const createPoll = async () => {
    if (!newPollQuestion.trim() || newPollOptions.some(opt => !opt.trim())) return;

    const pollData = {
      question: newPollQuestion,
      options: newPollOptions.filter(opt => opt.trim()),
      votes: {},
      createdBy: user.uid,
      createdAt: new Date()
    };

    await addDoc(collection(db, 'polls'), pollData);
    setNewPollQuestion('');
    setNewPollOptions(['', '']);
  };

  const vote = async (pollId, optionIndex) => {
    const pollRef = doc(db, 'polls', pollId);
    const pollSnap = await getDoc(pollRef);
    const pollData = pollSnap.data();

    if (pollData.votes[user.uid]) return; // Already voted

    const newVotes = { ...pollData.votes, [user.uid]: optionIndex };
    await updateDoc(pollRef, { votes: newVotes });
  };

  const viewPoll = (poll) => {
    setCurrentPoll(poll);
  };

  const backToPolls = () => {
    setCurrentPoll(null);
  };

  const sharePoll = (pollId) => {
    const url = `${window.location.origin}/poll/${pollId}`;
    navigator.clipboard.writeText(url);
    alert('Poll link copied to clipboard!');
  };

  if (loading) return <div className="flex justify-center items-center h-screen">Loading...</div>;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f3f4f6', padding: '1rem' }}>
      <div style={{ maxWidth: '56rem', margin: '0 auto' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', textAlign: 'center', marginBottom: '2rem' }}>Real-Time Polling App</h1>

        {!currentPoll ? (
          <>
            {/* Create Poll Section */}
            <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.5rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem' }}>Create a New Poll</h2>
              <input
                type="text"
                placeholder="Poll question"
                value={newPollQuestion}
                onChange={(e) => setNewPollQuestion(e.target.value)}
                style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '0.25rem', marginBottom: '1rem' }}
              />
              {newPollOptions.map((option, index) => (
                <input
                  key={index}
                  type="text"
                  placeholder={`Option ${index + 1}`}
                  value={option}
                  onChange={(e) => {
                    const newOptions = [...newPollOptions];
                    newOptions[index] = e.target.value;
                    setNewPollOptions(newOptions);
                  }}
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #d1d5db', borderRadius: '0.25rem', marginBottom: '0.5rem' }}
                />
              ))}
              <button
                onClick={() => setNewPollOptions([...newPollOptions, ''])}
                style={{ backgroundColor: '#3b82f6', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem', marginRight: '0.5rem' }}
              >
                Add Option
              </button>
              <button
                onClick={createPoll}
                style={{ backgroundColor: '#10b981', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem' }}
              >
                Create Poll
              </button>
            </div>

            {/* Polls List */}
            <div style={{ display: 'grid', gap: '1rem' }}>
              {polls.map(poll => (
                <div key={poll.id} style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.5rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '0.5rem' }}>{poll.question}</h3>
                  <p style={{ color: '#6b7280', marginBottom: '1rem' }}>Options: {poll.options.length}</p>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => viewPoll(poll)}
                      style={{ backgroundColor: '#8b5cf6', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem' }}
                    >
                      View Poll
                    </button>
                    <button
                      onClick={() => sharePoll(poll.id)}
                      style={{ backgroundColor: '#f97316', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem' }}
                    >
                      Share
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Poll View */
          <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.5rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
            <button
              onClick={backToPolls}
              style={{ backgroundColor: '#6b7280', color: 'white', padding: '0.5rem 1rem', borderRadius: '0.25rem', marginBottom: '1rem' }}
            >
              Back to Polls
            </button>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>{currentPoll.question}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {currentPoll.options.map((option, index) => {
                const voteCount = Object.values(currentPoll.votes || {}).filter(v => v === index).length;
                const totalVotes = Object.keys(currentPoll.votes || {}).length;
                const percentage = totalVotes > 0 ? (voteCount / totalVotes * 100).toFixed(1) : 0;

                return (
                  <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <button
                      onClick={() => vote(currentPoll.id, index)}
                      disabled={currentPoll.votes && currentPoll.votes[user.uid] !== undefined}
                      style={{
                        backgroundColor: currentPoll.votes && currentPoll.votes[user.uid] !== undefined ? '#9ca3af' : '#3b82f6',
                        color: 'white',
                        padding: '0.5rem 1rem',
                        borderRadius: '0.25rem',
                        flex: 1,
                        textAlign: 'left',
                        cursor: currentPoll.votes && currentPoll.votes[user.uid] !== undefined ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {option}
                    </button>
                    <div style={{ flex: 1 }}>
                      <div style={{ backgroundColor: '#e5e7eb', borderRadius: '9999px', height: '1rem' }}>
                        <div
                          style={{ backgroundColor: '#10b981', height: '1rem', borderRadius: '9999px', width: `${percentage}%` }}
                        ></div>
                      </div>
                      <p style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '0.25rem' }}>{voteCount} votes ({percentage}%)</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <p style={{ color: '#6b7280', marginTop: '1rem' }}>Total votes: {Object.keys(currentPoll.votes || {}).length}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
