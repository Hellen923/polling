import { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, onSnapshot, doc, deleteDoc } from 'firebase/firestore';

const COLORS = {
  primary: '#6366f1',
  background: '#f8fafc',
};

const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-xl border border-slate-200 ${className}`}>
    {children}
  </div>
);

function Dashboard() {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPoll, setSelectedPoll] = useState(null);

  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }

    const unsubscribePolls = onSnapshot(collection(db, 'polls'), (snapshot) => {
      const pollsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPolls(pollsData);
      setLoading(false);
    });

    return () => unsubscribePolls();
  }, []);

  const deletePoll = async (pollId) => {
    if (window.confirm('Delete this poll?')) {
      await deleteDoc(doc(db, 'polls', pollId));
    }
  };

  const getAnalytics = () => {
    const totalPolls = polls.length;
    const totalVotes = polls.reduce((sum, p) => sum + Object.keys(p.votes || {}).length, 0);
    const avgVotes = totalPolls > 0 ? (totalVotes / totalPolls).toFixed(1) : 0;
    return { totalPolls, totalVotes, avgVotes };
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: COLORS.background }}>
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-500">Loading...</p>
      </div>
    </div>
  );

  const analytics = getAnalytics();

  return (
    <div className="min-h-screen" style={{ backgroundColor: COLORS.background }}>
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Analytics Dashboard</h1>
              <p className="text-slate-500">Track your poll performance</p>
            </div>
            <a href="/" className="px-6 py-3 rounded-lg font-semibold bg-indigo-600 text-white hover:bg-indigo-700">
              Create New Poll
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="p-6">
            <p className="text-slate-500 mb-1">Total Polls</p>
            <p className="text-3xl font-bold text-slate-800">{analytics.totalPolls}</p>
          </Card>
          <Card className="p-6">
            <p className="text-slate-500 mb-1">Total Votes</p>
            <p className="text-3xl font-bold text-slate-800">{analytics.totalVotes}</p>
          </Card>
          <Card className="p-6">
            <p className="text-slate-500 mb-1">Avg Votes/Poll</p>
            <p className="text-3xl font-bold text-slate-800">{analytics.avgVotes}</p>
          </Card>
        </div>

        {/* Polls List */}
        <Card>
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-xl font-bold text-slate-800">Your Polls</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {polls.map((poll) => (
              <div key={poll.id} className="p-6 hover:bg-slate-50">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-800 mb-2">{poll.question}</h3>
                    <div className="flex items-center gap-4 text-sm text-slate-500">
                      <span>{poll.options.length} options</span>
                      <span>•</span>
                      <span>{Object.keys(poll.votes || {}).length} votes</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedPoll(poll)}
                      className="px-4 py-2 rounded-lg font-medium bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                      View
                    </button>
                    <button
                      onClick={() => deletePoll(poll.id)}
                      className="px-4 py-2 rounded-lg font-medium bg-red-50 text-red-600 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Modal */}
      {selectedPoll && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-800">Poll Details</h3>
              <button
                onClick={() => setSelectedPoll(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-100 text-slate-500"
              >
                ×
              </button>
            </div>
            
            <div className="bg-indigo-600 rounded-lg p-6 mb-6">
              <p className="text-white text-lg font-medium">{selectedPoll.question}</p>
            </div>

            <div className="space-y-3">
              {selectedPoll.options.map((option, i) => {
                const voteCount = Object.values(selectedPoll.votes || {}).filter(v => v === i).length;
                const total = Object.keys(selectedPoll.votes || {}).length;
                const pct = total > 0 ? (voteCount / total * 100).toFixed(1) : 0;
                return (
                  <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-700 truncate mr-4">{option}</span>
                    <span className="text-slate-600 font-medium">{voteCount} ({pct}%)</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
