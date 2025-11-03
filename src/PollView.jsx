import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { db } from './firebase';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { auth } from './firebase';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';

function PollView() {
  const { pollId } = useParams();
  const [poll, setPoll] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Authenticate user anonymously
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
      } else {
        signInAnonymously(auth);
      }
    });

    // Listen for the specific poll
    const unsubscribePoll = onSnapshot(doc(db, 'polls', pollId), (doc) => {
      if (doc.exists()) {
        setPoll({ id: doc.id, ...doc.data() });
      } else {
        setPoll(null);
      }
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      unsubscribePoll();
    };
  }, [pollId]);

  const vote = async (optionIndex) => {
    if (!poll || !user) return;

    const pollRef = doc(db, 'polls', pollId);
    const newVotes = { ...poll.votes, [user.uid]: optionIndex };
    await updateDoc(pollRef, { votes: newVotes });
  };

  if (loading) return <div className="flex justify-center items-center h-screen">Loading...</div>;
  if (!poll) return <div className="flex justify-center items-center h-screen">Poll not found</div>;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f3f4f6', padding: '1rem' }}>
      <div style={{ maxWidth: '42rem', margin: '0 auto' }}>
        <a href="/" style={{ color: '#3b82f6', textDecoration: 'none', display: 'inline-block', marginBottom: '1rem' }}>&larr; Back to Home</a>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', textAlign: 'center', marginBottom: '2rem' }}>Poll</h1>
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.5rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>{poll.question}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {poll.options.map((option, index) => {
              const voteCount = Object.values(poll.votes || {}).filter(v => v === index).length;
              const totalVotes = Object.keys(poll.votes || {}).length;
              const percentage = totalVotes > 0 ? (voteCount / totalVotes * 100).toFixed(1) : 0;

              return (
                <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <button
                    onClick={() => vote(index)}
                    disabled={poll.votes && poll.votes[user.uid] !== undefined}
                    style={{
                      backgroundColor: poll.votes && poll.votes[user.uid] !== undefined ? '#9ca3af' : '#3b82f6',
                      color: 'white',
                      padding: '0.5rem 1rem',
                      borderRadius: '0.25rem',
                      flex: 1,
                      textAlign: 'left',
                      cursor: poll.votes && poll.votes[user.uid] !== undefined ? 'not-allowed' : 'pointer'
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
          <p style={{ color: '#6b7280', marginTop: '1rem' }}>Total votes: {Object.keys(poll.votes || {}).length}</p>
        </div>
      </div>
    </div>
  );
}

export default PollView;