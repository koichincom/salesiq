import { useState, useEffect } from 'react';
import Head from 'next/head';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  query,
  orderBy,
  limit,
  getDoc
} from 'firebase/firestore';
import dynamic from 'next/dynamic';

// Import and register Chart.js components
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Dynamically import Chart.js to avoid SSR issues
const Line = dynamic(() => import('react-chartjs-2').then(mod => mod.Line), { ssr: false });
const Doughnut = dynamic(() => import('react-chartjs-2').then(mod => mod.Doughnut), { ssr: false });
const Bar = dynamic(() => import('react-chartjs-2').then(mod => mod.Bar), { ssr: false });

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDQdrOoPgaNjdY5Jmgq4ubYMuTCwkKes20",
  authDomain: "cal-hacks-a6262.firebaseapp.com",
  projectId: "cal-hacks-a6262",
  storageBucket: "cal-hacks-a6262.firebasestorage.app",
  messagingSenderId: "264821095154",
  appId: "1:264821095154:web:f6b4a1a1e10f9555e06e6b",
  measurementId: "G-54D69KS936"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export default function Dashboard() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState('');
  const [userNameInput, setUserNameInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Dashboard data
  const [stats, setStats] = useState({
    totalCalls: 0,
    avgScore: 0,
    avgEngagement: 0,
    totalDuration: 0
  });
  const [calls, setCalls] = useState([]);
  const [performanceData, setPerformanceData] = useState(null);
  const [sentimentData, setSentimentData] = useState(null);
  const [engagementData, setEngagementData] = useState(null);
  const [suggestionsData, setSuggestionsData] = useState(null);
  const [selectedCall, setSelectedCall] = useState(null);

  // Check if user is already logged in and set mounted state
  useEffect(() => {
    setMounted(true);
    const storedUserName = localStorage.getItem('dashboardUserName');
    if (storedUserName) {
      setUserName(storedUserName);
      setIsLoggedIn(true);
      loadDashboardData(storedUserName);
    }
  }, []);

  // Handle login
  const handleLogin = async () => {
    const input = userNameInput.trim();

    if (!input) {
      setLoginError('Please enter your first and last name');
      return;
    }

    // Split the input by spaces
    const nameParts = input.split(/\s+/);

    // Validate that we have exactly 2 parts (first and last name)
    if (nameParts.length !== 2) {
      setLoginError('Please enter exactly two words: your first and last name (e.g., "Alice Johnson")');
      return;
    }

    // Convert to lowercase and create the user_first_last format
    const firstName = nameParts[0].toLowerCase();
    const lastName = nameParts[1].toLowerCase();
    const userId = `${firstName}_${lastName}`;

    console.log('Looking for user:', userId); // Debug log

    try {
      setLoading(true);
      setLoginError('');

      // TEST: Fetch and print all document names in users collection
      console.log('========= FETCHING ALL USERS =========');
      console.log('Firebase Config:', firebaseConfig);
      console.log('Project ID:', firebaseConfig.projectId);
      console.log('Auth Domain:', firebaseConfig.authDomain);
      console.log('Database instance:', db);
      console.log('Database settings:', db._settings);

      // Check if we're using the right database
      console.log('Database ID:', db._databaseId.database);
      console.log('Is it default database?:', db._databaseId.database === '(default)');

      // Try to list all collections first
      console.log('Attempting to fetch users collection...');
      const usersCollectionRef = collection(db, 'users');
      console.log('Collection reference created:', usersCollectionRef);
      console.log('Collection path:', usersCollectionRef._path.segments);

      const usersSnapshot = await getDocs(usersCollectionRef);
      console.log('Snapshot received:', usersSnapshot);
      console.log('Snapshot empty?:', usersSnapshot.empty);
      console.log(`Found ${usersSnapshot.size} users in the collection:`);

      if (usersSnapshot.empty) {
        console.log('WARNING: The users collection appears to be empty!');
        console.log('Possible issues:');
        console.log('1. Check if the Firebase project ID is correct: cal-hacks-a6262');
        console.log('2. Check Firebase security rules - they might be blocking read access');
        console.log('3. Verify the collection name is exactly "users" (case-sensitive)');
        console.log('4. Check if you are looking at the right Firebase project in console');

        // Try a direct document access as a test
        console.log('\nTrying direct document access as a test...');

        // Try some common patterns (with user_ prefix as in your database)
        const testIds = ['user_alice_sales', 'user_john_doe', 'user_test_user', 'alice_sales'];
        for (const testId of testIds) {
          try {
            const testDoc = await getDoc(doc(db, 'users', testId));
            if (testDoc.exists()) {
              console.log(`✓ Found document: ${testId}`);
              console.log('  Document data:', testDoc.data());
            } else {
              console.log(`✗ No document found for: ${testId}`);
            }
          } catch (testError) {
            console.log(`✗ Error accessing ${testId}:`, testError.message);
          }
        }

        // Try to write and read a test document
        console.log('\nTrying to write and read a test document...');
        try {
          const { setDoc, deleteDoc } = await import('firebase/firestore');
          const testDocRef = doc(db, 'test_collection', 'test_doc');

          // Try to write
          await setDoc(testDocRef, { test: true, timestamp: new Date() });
          console.log('✓ Successfully wrote test document');

          // Try to read it back
          const testReadDoc = await getDoc(testDocRef);
          if (testReadDoc.exists()) {
            console.log('✓ Successfully read back test document:', testReadDoc.data());
            // Clean up
            await deleteDoc(testDocRef);
            console.log('✓ Cleaned up test document');
          } else {
            console.log('✗ Could not read back test document');
          }
        } catch (writeError) {
          console.log('✗ Error with test document:', writeError.message);
        }

        // Also check Firestore security rules
        console.log('\nNote: If all document reads fail, check:');
        console.log('1. Your Firestore Security Rules');
        console.log('2. Make sure you are looking at the (default) database in Firebase Console');
        console.log('3. Check if you have multiple Firebase projects and verify you\'re in the right one');
        console.log('4. In Firebase Console, check the exact collection name and document IDs');
      } else {
        usersSnapshot.forEach((doc) => {
          console.log(`- User document ID: ${doc.id}`);
          const userData = doc.data();
          console.log(`  Full document data:`, userData);
          if (userData.name) {
            console.log(`  Name field: ${userData.name}`);
          }
        });
      }
      console.log('=====================================');

      // Check if user exists in Firebase (fixed bug: using userId instead of userName)
      const userDoc = await getDoc(doc(db, 'users', userId));

      if (!userDoc.exists()) {
        setLoginError(`No user found with ID "${userId}". Make sure you entered your first and last name correctly. The system looks for "user_firstname_lastname" format.`);
        setLoading(false);
        return;
      }

      // Success - store and load data
      localStorage.setItem('dashboardUserName', userId);
      setUserName(userId);
      setIsLoggedIn(true);
      setLoginError('');
      loadDashboardData(userId);

      console.log('Login successful for:', userId);
    } catch (error) {
      console.error('Login error:', error);
      setLoginError('Error connecting to database. Please check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  // Load dashboard data
  const loadDashboardData = async (userId) => {
    try {
      setLoading(true);

      // Get user's calls
      const callsRef = collection(db, 'users', userId, 'calls');
      const callsQuery = query(callsRef, orderBy('created_at', 'desc'), limit(50));
      const callsSnapshot = await getDocs(callsQuery);

      const callsData = [];
      let totalScore = 0;
      let totalEngagement = 0;
      let totalDurationSum = 0;
      const sentimentCounts = { positive: 0, neutral: 0, negative: 0 };
      const suggestionTypes = {};
      const performancePoints = [];

      callsSnapshot.forEach((doc) => {
        const data = { id: doc.id, ...doc.data() };
        callsData.push(data);

        // Calculate stats
        if (data.ai_score) totalScore += data.ai_score;
        if (data.body_analysis?.engagement_score) {
          totalEngagement += data.body_analysis.engagement_score;
        }
        if (data.metadata?.duration) {
          totalDurationSum += data.metadata.duration;
        }

        // Sentiment distribution
        if (data.body_analysis?.sentiment) {
          sentimentCounts[data.body_analysis.sentiment] =
            (sentimentCounts[data.body_analysis.sentiment] || 0) + 1;
        }

        // AI suggestions frequency
        if (data.ai_advice?.suggestions) {
          data.ai_advice.suggestions.forEach(suggestion => {
            const type = categorizesSuggestion(suggestion.suggestion);
            suggestionTypes[type] = (suggestionTypes[type] || 0) + 1;
          });
        }

        // Performance over time
        if (data.created_at && data.ai_score) {
          performancePoints.push({
            date: new Date(data.created_at.seconds * 1000),
            score: data.ai_score
          });
        }
      });

      setCalls(callsData);

      // Update stats
      const numCalls = callsData.length;
      setStats({
        totalCalls: numCalls,
        avgScore: numCalls > 0 ? Math.round((totalScore / numCalls) * 100) : 0,
        avgEngagement: numCalls > 0 ? Math.round((totalEngagement / numCalls) * 100) : 0,
        totalDuration: Math.round(totalDurationSum / 60)
      });

      // Prepare chart data
      prepareChartData(performancePoints, sentimentCounts, callsData, suggestionTypes);

    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Categorize AI suggestions
  const categorizesSuggestion = (suggestion) => {
    const text = suggestion.toLowerCase();
    if (text.includes('question') || text.includes('ask')) return 'Questions';
    if (text.includes('listen') || text.includes('attention')) return 'Listening';
    if (text.includes('tone') || text.includes('energy')) return 'Tone';
    if (text.includes('clarify') || text.includes('explain')) return 'Clarity';
    if (text.includes('empathy') || text.includes('understand')) return 'Empathy';
    return 'Other';
  };

  // Prepare chart data
  const prepareChartData = (performancePoints, sentimentCounts, callsData, suggestionTypes) => {
    // Performance trend
    const sortedPerformance = performancePoints.sort((a, b) => a.date - b.date);
    setPerformanceData({
      labels: sortedPerformance.map(p => p.date.toLocaleDateString()),
      datasets: [{
        label: 'AI Score',
        data: sortedPerformance.map(p => p.score * 100),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true
      }]
    });

    // Sentiment distribution
    setSentimentData({
      labels: ['Positive', 'Neutral', 'Negative'],
      datasets: [{
        label: 'Sentiment',
        data: [sentimentCounts.positive, sentimentCounts.neutral, sentimentCounts.negative],
        backgroundColor: ['#10b981', '#6b7280', '#ef4444'],
        borderWidth: 2,
        borderColor: '#1f2937'
      }]
    });

    // Engagement by call type
    const engagementByType = {};
    callsData.forEach(call => {
      const type = call.metadata?.call_type || 'Unknown';
      if (!engagementByType[type]) {
        engagementByType[type] = { total: 0, count: 0 };
      }
      if (call.body_analysis?.engagement_score) {
        engagementByType[type].total += call.body_analysis.engagement_score;
        engagementByType[type].count++;
      }
    });

    const engagementLabels = Object.keys(engagementByType);
    const engagementValues = engagementLabels.map(type =>
      engagementByType[type].count > 0
        ? (engagementByType[type].total / engagementByType[type].count) * 100
        : 0
    );

    setEngagementData({
      labels: engagementLabels,
      datasets: [{
        label: 'Avg Engagement %',
        data: engagementValues,
        backgroundColor: 'rgba(168, 85, 247, 0.8)',
        borderColor: 'rgba(168, 85, 247, 1)',
        borderWidth: 1
      }]
    });

    // AI Suggestions
    const suggestionLabels = Object.keys(suggestionTypes).slice(0, 5);
    const suggestionValues = suggestionLabels.map(type => suggestionTypes[type]);

    setSuggestionsData({
      labels: suggestionLabels,
      datasets: [{
        label: 'Frequency',
        data: suggestionValues,
        backgroundColor: 'rgba(251, 146, 60, 0.8)',
        borderColor: 'rgba(251, 146, 60, 1)',
        borderWidth: 1
      }]
    });
  };

  // View call details
  const viewCallDetails = (call) => {
    setSelectedCall(call);
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('dashboardUserName');
    setIsLoggedIn(false);
    setUserName('');
    setUserNameInput('');
    setCalls([]);
    setStats({
      totalCalls: 0,
      avgScore: 0,
      avgEngagement: 0,
      totalDuration: 0
    });
  };

  return (
    <>
      <Head>
        <title>SalesIQ Dashboard</title>
      </Head>

      <div className="min-h-screen bg-dark-950">
        {/* Login Modal */}
        {!isLoggedIn && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xl flex items-center justify-center z-50">
            <div className="relative z-10 flex flex-col items-center justify-center px-8 py-16">
              {/* Header */}
              <div className="text-center mb-12">
                <div className="inline-flex items-center space-x-2 bg-accent-900/20 backdrop-blur-sm border border-accent-800/30 rounded-full px-4 py-2 mb-6">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-500"></span>
                  </span>
                  <span className="text-sm text-accent-300">Dashboard Portal</span>
                </div>

                <h1 className="text-5xl font-bold text-white mb-4">
                  View Your Analytics
                </h1>
                <p className="text-xl text-dark-200">
                  Access your sales performance metrics and insights
                </p>
              </div>

              {/* Login Card */}
              <div className="bg-dark-900/30 backdrop-blur-xl border border-dark-800 rounded-2xl p-8 shadow-2xl max-w-md w-full">
                <div className="space-y-6">
                  {/* Name Input */}
                  <div>
                    <label className="block text-sm font-medium text-dark-200 mb-2">
                      Your Name
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Enter your first and last name (e.g., Alice Johnson)"
                        value={userNameInput}
                        onChange={(e) => setUserNameInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                        className="w-full px-4 py-3 bg-dark-800/50 border border-dark-700 rounded-xl text-white placeholder-dark-400 focus:outline-none focus:border-accent-500 focus:bg-dark-800/70 transition-all"
                        disabled={loading}
                      />
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <svg className="w-5 h-5 text-dark-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                    </div>
                    <p className="text-xs text-dark-400 mt-2">
                      Enter exactly two words: First Last (e.g., "John Doe" or "Alice Sales")
                    </p>
                  </div>

                  {/* Error Message */}
                  {loginError && (
                    <div className="bg-red-900/20 border border-red-800/30 rounded-xl p-4">
                      <div className="flex items-start space-x-2">
                        <svg className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        <p className="text-red-400 text-sm whitespace-pre-line">{loginError}</p>
                      </div>
                    </div>
                  )}

                  {/* Login Button */}
                  <button
                    onClick={handleLogin}
                    disabled={loading}
                    className="w-full group relative px-8 py-4 bg-gradient-to-r from-accent-600 to-accent-500 rounded-xl font-semibold text-white shadow-xl shadow-accent-900/25 hover:shadow-2xl hover:shadow-accent-800/30 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  >
                    <span className="relative z-10 flex items-center justify-center space-x-2">
                      {loading ? (
                        <>
                          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          <span>Searching Database...</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                          </svg>
                          <span>View Dashboard</span>
                        </>
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dashboard */}
        {isLoggedIn && (
          <>
            {/* Header */}
            <nav className="absolute top-0 left-0 right-0 z-50 px-8 py-6 bg-dark-950/80 backdrop-blur-md border-b border-dark-800">
              <div className="max-w-7xl mx-auto flex justify-between items-center">
                <div className="flex items-center space-x-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-lg"></div>
                  <span className="text-xl font-bold text-white">SalesIQ Dashboard</span>
                </div>

                <div className="flex items-center space-x-6">
                  <div className="bg-accent-900/20 backdrop-blur-sm border border-accent-800/30 rounded-lg px-4 py-2">
                    <span className="text-xs text-accent-300">Logged in as</span>
                    <p className="text-sm font-medium text-white">
                      {userName.replace(/_/g, ' ').replace('user ', '').split(' ').map(n => n.charAt(0).toUpperCase() + n.slice(1)).join(' ')}
                    </p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="px-4 py-2 text-sm bg-dark-800/50 border border-dark-700 rounded-lg text-dark-200 hover:text-white hover:bg-dark-800/70 transition-all"
                  >
                    Switch User
                  </button>
                </div>
              </div>
            </nav>

            {/* Main Content */}
            <div className="pt-24 px-8 pb-12">
              <div className="max-w-7xl mx-auto">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <div className="text-3xl font-bold text-primary-400">{stats.totalCalls}</div>
                    <div className="text-dark-300 mt-2">Total Calls</div>
                  </div>
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <div className="text-3xl font-bold text-green-400">{stats.avgScore}%</div>
                    <div className="text-dark-300 mt-2">Average AI Score</div>
                  </div>
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <div className="text-3xl font-bold text-accent-400">{stats.avgEngagement}%</div>
                    <div className="text-dark-300 mt-2">Avg Engagement</div>
                  </div>
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <div className="text-3xl font-bold text-orange-400">{stats.totalDuration}m</div>
                    <div className="text-dark-300 mt-2">Total Call Time</div>
                  </div>
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                  {/* Performance Trend */}
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">Performance Trend</h3>
                    <div style={{ position: 'relative', height: '200px' }}>
                      {mounted && performanceData && (
                        <Line
                          data={performanceData}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                              legend: {
                                display: true,
                                position: 'top',
                                labels: { color: '#9ea1a9' }
                              }
                            },
                            scales: {
                              x: {
                                ticks: { color: '#9ea1a9' },
                                grid: { color: '#33343b' }
                              },
                              y: {
                                ticks: { color: '#9ea1a9' },
                                grid: { color: '#33343b' }
                              }
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>

                  {/* Sentiment Distribution */}
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">Call Sentiment Analysis</h3>
                    <div style={{ position: 'relative', height: '200px' }}>
                      {mounted && sentimentData && (
                        <Doughnut
                          data={sentimentData}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                              legend: {
                                display: true,
                                position: 'bottom',
                                labels: { color: '#9ea1a9' }
                              }
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>

                  {/* Engagement by Call Type */}
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">Engagement by Call Type</h3>
                    <div style={{ position: 'relative', height: '200px' }}>
                      {mounted && engagementData && (
                        <Bar
                          data={engagementData}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                              legend: {
                                display: true,
                                position: 'top',
                                labels: { color: '#9ea1a9' }
                              }
                            },
                            scales: {
                              x: {
                                ticks: { color: '#9ea1a9' },
                                grid: { color: '#33343b' }
                              },
                              y: {
                                ticks: { color: '#9ea1a9' },
                                grid: { color: '#33343b' }
                              }
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>

                  {/* AI Suggestions */}
                  <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">Common AI Suggestions</h3>
                    <div style={{ position: 'relative', height: '200px' }}>
                      {mounted && suggestionsData && (
                        <Bar
                          data={suggestionsData}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                              legend: {
                                display: true,
                                position: 'top',
                                labels: { color: '#9ea1a9' }
                              }
                            },
                            scales: {
                              x: {
                                ticks: { color: '#9ea1a9' },
                                grid: { color: '#33343b' }
                              },
                              y: {
                                ticks: { color: '#9ea1a9' },
                                grid: { color: '#33343b' }
                              }
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Recent Calls Table */}
                <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
                  <h2 className="text-xl font-semibold text-white mb-4">Recent Calls</h2>
                  <div className="overflow-x-auto">
                    <table className="min-w-full">
                      <thead>
                        <tr className="border-b border-dark-700">
                          <th className="text-left py-3 px-4 text-dark-300">Date</th>
                          <th className="text-left py-3 px-4 text-dark-300">Title</th>
                          <th className="text-left py-3 px-4 text-dark-300">Duration</th>
                          <th className="text-left py-3 px-4 text-dark-300">AI Score</th>
                          <th className="text-left py-3 px-4 text-dark-300">Engagement</th>
                          <th className="text-left py-3 px-4 text-dark-300">Sentiment</th>
                          <th className="text-left py-3 px-4 text-dark-300">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {calls.map((call) => (
                          <tr key={call.id} className="border-b border-dark-800 hover:bg-dark-800/30">
                            <td className="py-3 px-4 text-white">
                              {call.created_at ? new Date(call.created_at.seconds * 1000).toLocaleDateString() : 'N/A'}
                            </td>
                            <td className="py-3 px-4 text-white">{call.title || 'Untitled'}</td>
                            <td className="py-3 px-4 text-white">{call.metadata?.duration ? `${Math.round(call.metadata.duration / 60)}m` : 'N/A'}</td>
                            <td className="py-3 px-4">
                              <span className={`font-semibold ${call.ai_score > 0.7 ? 'text-green-400' : call.ai_score > 0.5 ? 'text-yellow-400' : 'text-red-400'}`}>
                                {call.ai_score ? `${Math.round(call.ai_score * 100)}%` : 'N/A'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-white">
                              {call.body_analysis?.engagement_score ? `${Math.round(call.body_analysis.engagement_score * 100)}%` : 'N/A'}
                            </td>
                            <td className="py-3 px-4">
                              <span className={`px-2 py-1 rounded-full text-xs ${
                                call.body_analysis?.sentiment === 'positive' ? 'bg-green-900/30 text-green-400' :
                                call.body_analysis?.sentiment === 'negative' ? 'bg-red-900/30 text-red-400' :
                                'bg-dark-800/50 text-dark-300'
                              }`}>
                                {call.body_analysis?.sentiment || 'N/A'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <button
                                onClick={() => viewCallDetails(call)}
                                className="text-primary-400 hover:text-primary-300"
                              >
                                View Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Call Detail Modal */}
            {selectedCall && (
              <div className="fixed inset-0 bg-black/70 backdrop-blur-xl flex items-center justify-center z-50 p-4">
                <div className="bg-dark-900/95 backdrop-blur-sm border border-dark-800 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                  <div className="sticky top-0 bg-dark-900/95 backdrop-blur-sm border-b border-dark-800 p-6">
                    <div className="flex justify-between items-center">
                      <h2 className="text-2xl font-bold text-white">{selectedCall.title || 'Call Details'}</h2>
                      <button
                        onClick={() => setSelectedCall(null)}
                        className="text-dark-400 hover:text-white text-2xl"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  <div className="p-6">
                    {/* Call Info */}
                    <div className="mb-6">
                      <h3 className="font-semibold text-white mb-3">Call Information</h3>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-dark-400">Date: </span>
                          <span className="text-white">{selectedCall.created_at ? new Date(selectedCall.created_at.seconds * 1000).toLocaleString() : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-dark-400">Duration: </span>
                          <span className="text-white">{selectedCall.metadata?.duration ? `${Math.round(selectedCall.metadata.duration / 60)} minutes` : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-dark-400">AI Score: </span>
                          <span className="text-white">{selectedCall.ai_score ? `${Math.round(selectedCall.ai_score * 100)}%` : 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-dark-400">Participants: </span>
                          <span className="text-white">{selectedCall.metadata?.participants?.join(', ') || 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    {/* AI Suggestions */}
                    {selectedCall.ai_advice?.suggestions && (
                      <div className="mb-6">
                        <h3 className="font-semibold text-white mb-3">AI Suggestions Timeline</h3>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {selectedCall.ai_advice.suggestions.map((suggestion, idx) => (
                            <div key={idx} className="flex items-start gap-3 p-3 bg-primary-900/20 border border-primary-800/30 rounded-lg">
                              <span className="text-xs text-primary-400 font-mono">{suggestion.timestamp}</span>
                              <p className="text-sm flex-1 text-white">{suggestion.suggestion}</p>
                              <span className="text-xs text-dark-400">
                                {Math.round(suggestion.confidence * 100)}% confidence
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Body Language Analysis */}
                    {selectedCall.body_analysis?.key_moments && (
                      <div className="mb-6">
                        <h3 className="font-semibold text-white mb-3">Body Language Key Moments</h3>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {selectedCall.body_analysis.key_moments.map((moment, idx) => (
                            <div key={idx} className="flex items-center gap-4 p-2 bg-accent-900/20 border border-accent-800/30 rounded">
                              <span className="text-xs text-accent-400 font-mono">{moment.timestamp}</span>
                              <span className="text-sm font-medium text-white">{moment.type}</span>
                              <span className="text-xs text-dark-400">{Math.round(moment.score * 100)}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Transcript */}
                    {selectedCall.transcript && (
                      <div className="mb-6">
                        <h3 className="font-semibold text-white mb-3">Transcript</h3>
                        <div className="bg-dark-800/50 border border-dark-700 p-4 rounded-lg max-h-60 overflow-y-auto">
                          {selectedCall.transcript.segments ? (
                            <div className="space-y-2">
                              {selectedCall.transcript.segments.map((segment, idx) => (
                                <div key={idx} className="flex gap-3">
                                  <span className="text-xs text-dark-400 font-mono">{segment.timestamp}</span>
                                  <div className="flex-1">
                                    <span className="font-medium text-sm text-primary-400">{segment.speaker}: </span>
                                    <span className="text-sm text-white">{segment.text}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-white">{selectedCall.transcript.full_text || 'No transcript available'}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Audio Player */}
                    {selectedCall.audio_url && (
                      <div className="mb-6">
                        <h3 className="font-semibold text-white mb-3">Audio Recording</h3>
                        <audio controls className="w-full">
                          <source src={selectedCall.audio_url} type="audio/mpeg" />
                          Your browser does not support the audio element.
                        </audio>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}