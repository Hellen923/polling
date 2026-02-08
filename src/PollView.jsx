import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { db } from './firebase';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';

const COLORS = {
  primary: '#6366f1',
  background: '#f8fafc',
};

const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-xl border border-slate-200 ${className}`}>
    {children}
  </div>
);

// Generate anonymous user ID
const getAnonymousId = () => {
  let id = localStorage.getItem('poll_user_id');
  if (!id) {
    id = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('poll_user_id', id);
  }
  return id;
};

function PollView() {
  const { pollId } = useParams();
  const [poll, setPoll] = useState(null);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUserId(getAnonymousId());
  }, []);

  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }

    const unsubscribePoll = onSnapshot(doc(db, 'polls', pollId), (doc) => {
      if (doc.exists()) setPoll({ id: doc.id, ...doc.data() });
      else setPoll(null);
      setLoading(false);
    });

    return () => unsubscribePoll();
  }, [pollId]);

  const vote = async (optionIndex) => {
    if (!poll || !userId) return;
    const pollRef = doc(db, 'polls', pollId);
    const newVotes = { ...poll.votes, [userId]: optionIndex };
    await updateDoc(pollRef, { votes: newVotes });
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: COLORS.background }}>
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-500">Loading...</p>
      </div>
    </div>
  );

  if (!poll) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: COLORS.background }}>
      <Card className="p-8 text-center">
        <p className="text-xl text-slate-600 mb-4">Poll not found</p>
        <Link to="/" className="text-indigo-600 hover:text-indigo-700 font-medium">← Back to Home</Link>
      </Card>
    </div>
  );

  const totalVotes = Object.keys(poll.votes || {}).length;
  const isVoted = poll.votes && poll.votes[userId] !== undefined;

  return (
    <div className="min-h-screen" style={{ backgroundColor: COLORS.background }}>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Link to="/" className="inline-flex items-center gap-2 mb-6 px-5 py-2.5 rounded-lg font-medium bg-white border border-slate-200 text-slate-600 hover:bg-slate-50">
          ← Back
        </Link>

        <Card className="p-8">
          <div className="text-center mb-8">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 mb-4">
              {poll.type?.replace('-', ' ') || 'Multiple Choice'}
            </span>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800">{poll.question}</h1>
            <p className="text-slate-500 mt-2">{totalVotes} total votes</p>
          </div>

          <div className="space-y-3">
            {poll.type === 'rating-scale' ? (
              [1, 2, 3, 4, 5].map((rating) => {
                const count = Object.values(poll.votes || {}).filter(v => v === rating - 1).length;
                const pct = totalVotes > 0 ? (count / totalVotes * 100).toFixed(1) : 0;
                return (
                  <div key={rating} className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg">
                    <span className="w-8 font-bold text-slate-700">{rating}</span>
                    <div className="flex-1 h-3 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-sm text-slate-500 w-24">{count} ({pct}%)</span>
                  </div>
                );
              })
            ) : poll.type === 'yes-no' ? (
              <div className="grid grid-cols-2 gap-4">
                {poll.options.map((option, i) => {
                  const count = Object.values(poll.votes || {}).filter(v => v === i).length;
                  const pct = totalVotes > 0 ? (count / totalVotes * 100).toFixed(1) : 0;
                  return (
                    <button
                      key={i}
                      onClick={() => vote(i)}
                      disabled={isVoted}
                      className={`p-6 rounded-xl font-bold text-center transition-all ${
                        isVoted
                          ? i === 0 ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'
                          : i === 0 ? 'bg-emerald-500 text-white hover:bg-emerald-600' : 'bg-red-500 text-white hover:bg-red-600'
                      }`}
                    >
                      <div className="text-2xl mb-2">{i === 0 ? '✓' : '✗'}</div>
                      <div>{option}</div>
                      <div className="text-sm mt-2 opacity-80">{count} ({pct}%)</div>
                    </button>
                  );
                })}
              </div>
            ) : poll.type === 'word-cloud' ? (
              <div>
                <div className="bg-slate-50 rounded-xl p-6 mb-4">
                  <p className="text-center text-slate-600 mb-4">Vote cloud will appear here</p>
                </div>
                <div className="flex gap-3">
                  <input
                    type="text"
                    placeholder="Add a word..."
                    className="flex-1 p-4 rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && e.target.value.trim()) {
                        vote(e.target.value.trim());
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    onClick={(e) => {
                      const input = e.target.previousElementSibling;
                      if (input.value.trim()) {
                        vote(input.value.trim());
                        input.value = '';
                      }
                    }}
                    className="px-6 py-3 rounded-lg font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    Add
                  </button>
                </div>
              </div>
            ) : (
              poll.options.map((option, i) => {
                const count = Object.values(poll.votes || {}).filter(v => v === i).length;
                const pct = totalVotes > 0 ? (count / totalVotes * 100).toFixed(1) : 0;
                return (
                  <button
                    key={i}
                    onClick={() => vote(i)}
                    disabled={isVoted}
                    className={`w-full text-left p-4 rounded-lg border-2 transition-all flex items-center gap-4 ${
                      isVoted
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex justify-between mb-1">
                        <span className="font-medium text-slate-800">{option}</span>
                        {isVoted && <span className="font-bold text-slate-700">{pct}%</span>}
                      </div>
                      {isVoted && (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-sm text-slate-500">{count}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {isVoted && (
            <div className="mt-8 pt-6 border-t border-slate-200">
              <p className="text-center text-slate-500">Thanks for voting!</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default PollView;
