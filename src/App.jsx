import React, { useState, useEffect, useCallback } from 'react';
import { db } from './firebase';
import { doc, addDoc, onSnapshot, collection, query, orderBy, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';

// Generate anonymous user ID
const getAnonymousId = () => {
  let id = localStorage.getItem('poll_user_id');
  if (!id) {
    id = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('poll_user_id', id);
  }
  return id;
};

// Clean, professional color palette
const COLORS = {
  primary: '#6366f1',
  background: '#f8fafc',
  surface: '#ffffff',
  textPrimary: '#1e293b',
  textSecondary: '#64748b',
  textMuted: '#94a3b8',
  border: '#e2e8f0',
};

// Card Component
const Card = ({ children, className = '', hover = false, onClick }) => (
  <div
    onClick={onClick}
    className={`bg-white rounded-xl border border-slate-200 ${hover ? 'hover:border-indigo-300 hover:shadow-md cursor-pointer transition-all' : ''} ${className}`}
  >
    {children}
  </div>
);

// Poll Option Button
const PollOption = ({ option, percentage, votes, isSelected, onClick, showResults }) => (
  <button
    onClick={onClick}
    disabled={!showResults}
    className={`w-full text-left p-4 rounded-lg border-2 mb-3 transition-all flex items-center gap-4 ${
      isSelected 
        ? 'border-indigo-500 bg-indigo-50' 
        : 'border-slate-200 hover:border-slate-300'
    }`}
  >
    <div className="flex-1 relative z-10">
      <div className="flex justify-between items-center mb-1">
        <span className="font-medium text-slate-800">{option}</span>
        {showResults && (
          <span className="font-bold text-slate-700">{percentage}%</span>
        )}
      </div>
      {showResults && (
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-indigo-500 rounded-full transition-all duration-500"
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="text-sm text-slate-500">{votes} votes</span>
        </div>
      )}
    </div>
  </button>
);

// Progress Step
const StepIndicator = ({ current, total }) => (
  <div className="flex items-center justify-center gap-2 mb-8">
    {[1, 2, 3].map((step) => (
      <React.Fragment key={step}>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
          step <= current ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
        }`}>
          {step < current ? '✓' : step}
        </div>
        {step < 3 && (
          <div className={`w-16 h-0.5 ${step < current ? 'bg-indigo-600' : 'bg-slate-200'}`} />
        )}
      </React.Fragment>
    ))}
  </div>
);

// Modal Component
const Modal = ({ children, onClose }) => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div className="relative z-10 w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  </div>
);

// Main App
export default function App() {
  const [polls, setPolls] = useState([]);
  const [currentPoll, setCurrentPoll] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [userResponse, setUserResponse] = useState('');
  const [selectedOption, setSelectedOption] = useState(null);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newOptions, setNewOptions] = useState(['', '']);
  const appId = import.meta.env.VITE_FIREBASE_APP_ID || 'default-app-id';

  const MAX_RESPONSE_CHARS = 280;

  // Initialize user
  useEffect(() => {
    setUserId(getAnonymousId());
  }, []);

  // Polls subscription
  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }

    const pollsRef = collection(db, 'artifacts', appId, 'public', 'data', 'polls');
    const pollsQuery = query(pollsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(pollsQuery, (snapshot) => {
      const pollsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      setPolls(pollsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [appId]);

  // Poll Creation
  const createPoll = async () => {
    if (!newQuestion.trim()) {
      alert('Please enter a question.');
      return;
    }

    const filteredOptions = newOptions.filter(opt => opt.trim());
    if (filteredOptions.length < 2) {
      alert('Please enter at least two options.');
      return;
    }

    console.log('Creating poll...');
    console.log('DB available:', !!db);
    
    if (!db) {
      alert('Database not connected. Please check your Firebase configuration.');
      return;
    }

    try {
      const pollsRef = collection(db, 'artifacts', appId, 'public', 'data', 'polls');
      console.log('Adding document...');
      await addDoc(pollsRef, {
        question: newQuestion.trim(),
        options: filteredOptions,
        votes: {},
        createdBy: userId,
        createdAt: serverTimestamp(),
      });
      console.log('Poll created successfully!');

      setNewQuestion('');
      setNewOptions(['', '']);
      setShowCreateModal(false);
    } catch (e) {
      console.error('Create poll error:', e);
      alert('Failed to create poll: ' + e.message);
    }
  };

  // Poll Flow
  const startPoll = (poll) => {
    setCurrentPoll(poll);
    setCurrentStep(0);
    setUserResponse('');
    setSelectedOption(null);
  };

  const submitResponse = () => {
    if (userResponse.length < 10) {
      alert('Please write at least 10 characters.');
      return;
    }
    setCurrentStep(1);
  };

  const submitVote = async () => {
    if (selectedOption === null) {
      alert('Please select an option.');
      return;
    }

    if (!db || !currentPoll || !userId) return;

    try {
      const pollRef = doc(db, 'artifacts', appId, 'public', 'data', 'polls', currentPoll.id);

      await runTransaction(db, async (transaction) => {
        const pollSnap = await transaction.get(pollRef);
        if (!pollSnap.exists()) return;

        const pollData = pollSnap.data();
        const currentVotes = pollData.votes || {};

        if (currentVotes[userId] !== undefined) {
          return;
        }

        const newVotes = {
          ...currentVotes,
          [userId]: {
            response: userResponse.trim(),
            selectedOption,
            timestamp: Date.now(),
          }
        };

        transaction.update(pollRef, { votes: newVotes });
      });

      setCurrentStep(2);
    } catch (e) {
      console.error('Vote error:', e);
      alert('Failed to submit vote. Please try again.');
    }
  };

  const resetPoll = () => {
    setCurrentPoll(null);
    setCurrentStep(0);
    setUserResponse('');
    setSelectedOption(null);
  };

  // Results Calculation
  const getPollResults = (poll) => {
    const votes = poll.votes || {};
    const totalVotes = Object.keys(votes).length;
    const voteCounts = {};
    const responses = [];

    poll.options.forEach((_, i) => voteCounts[i] = 0);

    Object.values(votes).forEach((vote) => {
      voteCounts[vote.selectedOption]++;
      responses.push({ text: vote.response });
    });

    const chartData = poll.options.map((option, i) => ({
      name: option,
      votes: voteCounts[i] || 0,
      percentage: totalVotes > 0 ? (voteCounts[i] || 0) / totalVotes : 0,
    }));

    return { chartData, totalVotes, responses };
  };

  // Loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: COLORS.background }}>
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Loading...</p>
        </div>
      </div>
    );
  }

  // RESULTS VIEW
  if (currentPoll && currentStep === 2) {
    const { chartData, totalVotes, responses } = getPollResults(currentPoll);
    const userVote = currentPoll.votes?.[userId];

    return (
      <div className="min-h-screen" style={{ backgroundColor: COLORS.background }}>
        <div className="max-w-2xl mx-auto px-4 py-8">
          <Card className="p-8">
            <StepIndicator current={3} total={3} />
            
            <h1 className="text-2xl font-bold text-slate-800 mb-2">
              {currentPoll.question}
            </h1>
            <p className="text-slate-500 mb-6">{totalVotes} total votes</p>

            {/* User's response */}
            {userVote && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4 mb-6">
                <p className="text-sm text-indigo-600 font-medium mb-1">Your answer:</p>
                <p className="text-slate-800 italic">"{userVote.response}"</p>
                <p className="text-sm text-indigo-600 mt-2">
                  Matched: {currentPoll.options[userVote.selectedOption]}
                </p>
              </div>
            )}

            {/* Results */}
            <div className="space-y-3">
              {chartData.map((item, i) => (
                <PollOption
                  key={i}
                  option={item.name}
                  percentage={Math.round(item.percentage * 100)}
                  votes={item.votes}
                  isSelected={userVote?.selectedOption === i}
                  showResults={true}
                />
              ))}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={resetPoll}
                className="flex-1 py-3 px-6 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                ← Back to Polls
              </button>
              <button
                onClick={() => window.location.reload()}
                className="flex-1 py-3 px-6 rounded-lg font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
              >
                Share Results
              </button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // MATCHING VIEW
  if (currentPoll && currentStep === 1) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: COLORS.background }}>
        <div className="max-w-2xl mx-auto px-4 py-8">
          <Card className="p-8">
            <StepIndicator current={2} total={3} />
            
            <h2 className="text-xl font-semibold text-slate-700 mb-2">
              Your response: "{userResponse}"
            </h2>
            <p className="text-slate-500 mb-6">Which option best matches your view?</p>
            
            <div className="p-4 bg-slate-50 rounded-lg mb-6">
              <p className="text-slate-800 font-medium">{currentPoll.question}</p>
            </div>

            <div className="space-y-3">
              {currentPoll.options.map((option, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedOption(i)}
                  className={`w-full text-left p-4 rounded-lg border-2 mb-3 transition-all flex items-center gap-4 ${
                    selectedOption === i 
                      ? 'border-indigo-500 bg-indigo-50' 
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                    selectedOption === i ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {String.fromCharCode(65 + i)}
                  </div>
                  <span className="font-medium text-slate-800">{option}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setCurrentStep(0)}
                className="flex-1 py-3 px-6 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                ← Edit Response
              </button>
              <button
                onClick={submitVote}
                disabled={selectedOption === null}
                className={`flex-1 py-3 px-6 rounded-lg font-semibold transition-colors ${
                  selectedOption !== null 
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700' 
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                See Results →
              </button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // RESPONSE VIEW
  if (currentPoll && currentStep === 0) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: COLORS.background }}>
        <div className="max-w-2xl mx-auto px-4 py-8">
          <Card className="p-8">
            <StepIndicator current={1} total={3} />
            
            <h2 className="text-xl font-semibold text-slate-700 mb-6">
              Share your honest perspective
            </h2>
            
            <div className="bg-indigo-600 rounded-lg p-6 mb-6">
              <p className="text-white text-lg font-medium text-center">
                {currentPoll.question}
              </p>
            </div>

            <textarea
              value={userResponse}
              onChange={(e) => setUserResponse(e.target.value)}
              placeholder="Write your honest thoughts here..."
              className="w-full p-4 rounded-lg border-2 border-slate-200 focus:border-indigo-500 focus:outline-none transition-colors resize-none mb-4"
              style={{ minHeight: '150px', color: COLORS.textPrimary }}
              maxLength={MAX_RESPONSE_CHARS}
            />
            
            <div className="flex justify-between items-center mb-6">
              <span className={`text-sm ${userResponse.length >= 10 ? 'text-green-600' : 'text-slate-400'}`}>
                {userResponse.length >= 10 ? '✓ Ready' : 'Min 10 characters'}
              </span>
              <span className="text-sm text-slate-400">
                {userResponse.length}/{MAX_RESPONSE_CHARS}
              </span>
            </div>

            <div className="flex gap-3">
              <button
                onClick={resetPoll}
                className="flex-1 py-3 px-6 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                ← Cancel
              </button>
              <button
                onClick={submitResponse}
                disabled={userResponse.length < 10}
                className={`flex-1 py-3 px-6 rounded-lg font-semibold transition-colors ${
                  userResponse.length >= 10 
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700' 
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                Continue →
              </button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // MAIN DASHBOARD
  return (
    <div className="min-h-screen" style={{ backgroundColor: COLORS.background }}>
      {/* Create Modal */}
      {showCreateModal && (
        <Modal onClose={() => setShowCreateModal(false)}>
          <Card className="p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-slate-800">Create New Poll</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-100 text-slate-500"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Question</label>
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="What would you like to ask?"
                  className="w-full p-4 rounded-lg border-2 border-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Options</label>
                {newOptions.map((option, i) => (
                  <input
                    key={i}
                    type="text"
                    value={option}
                    onChange={(e) => {
                      const updated = [...newOptions];
                      updated[i] = e.target.value;
                      setNewOptions(updated);
                    }}
                    placeholder={`Option ${i + 1}`}
                    className="w-full p-3 rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none mb-2"
                  />
                ))}
                <button
                  onClick={() => setNewOptions([...newOptions, ''])}
                  className="text-indigo-600 font-medium hover:text-indigo-700"
                >
                  + Add Option
                </button>
              </div>
            </div>

            <div className="flex gap-3 mt-6 pt-6 border-t border-slate-200">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-3 px-6 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  console.log('Create Poll button clicked');
                  createPoll();
                }}
                className="flex-1 py-3 px-6 rounded-lg font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
              >
                Create Poll
              </button>
            </div>
          </Card>
        </Modal>
      )}

      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Pollin Hellen</h1>
              <p className="text-slate-500">Think First. Vote Second.</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-6 py-3 rounded-lg font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              Create Free Poll
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {polls.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {polls.map((poll) => {
              const totalVotes = Object.keys(poll.votes || {}).length;
              return (
                <Card
                  key={poll.id}
                  hover
                  onClick={() => startPoll(poll)}
                  className="p-6"
                >
                  <h3 className="font-semibold text-slate-800 mb-4 line-clamp-2">
                    {poll.question}
                  </h3>
                  <div className="flex items-center gap-4 text-sm text-slate-500">
                    <span>{poll.options.length} options</span>
                    <span>•</span>
                    <span>{totalVotes} votes</span>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <span className="text-indigo-600 font-semibold flex items-center gap-1">
                      Take Poll →
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-12 text-center max-w-xl mx-auto">
            <div className="w-20 h-20 rounded-full bg-indigo-100 flex items-center justify-center mx-auto mb-6">
              <span className="text-4xl">📊</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">No polls yet</h2>
            <p className="text-slate-500 mb-6">Create your first poll to get started</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-8 py-3 rounded-lg font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              Create Your First Poll
            </button>
          </Card>
        )}
      </div>
    </div>
  );
}
