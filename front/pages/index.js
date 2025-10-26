import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function Home() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen bg-dark-950 overflow-hidden relative">
      {/* Animated background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary-900/20 via-dark-950 to-accent-900/20 animate-gradient"></div>

      {/* Floating orbs for depth */}
      <div className="absolute top-20 left-20 w-72 h-72 bg-primary-500/10 rounded-full blur-3xl animate-float"></div>
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '3s' }}></div>

      {/* Navigation */}
      <nav className="relative z-10 px-8 py-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-lg"></div>
            <span className="text-xl font-bold text-white">SalesIQ</span>
          </div>

          <div className="flex space-x-8">
            <Link href="/recording" className="text-dark-200 hover:text-white transition-colors duration-200">
              Start Recording
            </Link>
            <Link href="/interviewer" className="text-dark-200 hover:text-white transition-colors duration-200">
              Join Session
            </Link>
            <Link href="/dashboard" className="text-dark-200 hover:text-white transition-colors duration-200">
              Dashboard
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative z-10 max-w-7xl mx-auto px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left Content */}
          <div className={`space-y-8 ${mounted ? 'animate-in fade-in slide-in-from-left duration-700' : 'opacity-0'}`}>
            <div className="inline-flex items-center space-x-2 bg-primary-900/20 backdrop-blur-sm border border-primary-800/30 rounded-full px-4 py-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
              </span>
              <span className="text-sm text-primary-300">AI-Powered Sales Intelligence</span>
            </div>

            <h1 className="text-6xl lg:text-7xl font-bold">
              <span className="text-white">Transform Your</span>
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 to-accent-400">
                Sales Calls
              </span>
            </h1>

            <p className="text-xl text-dark-200 leading-relaxed">
              Real-time AI coaching and analysis for sales professionals.
              Get instant suggestions, track performance, and close more deals.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link href="/recording" className="group relative px-8 py-4 bg-gradient-to-r from-primary-600 to-primary-500 rounded-xl font-semibold text-white shadow-xl shadow-primary-900/25 hover:shadow-2xl hover:shadow-primary-800/30 transition-all duration-300 hover:-translate-y-0.5">
                <span className="relative z-10">Start Recording</span>
                <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-accent-500 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Link>

              <Link href="/interviewer" className="px-8 py-4 bg-dark-800/50 backdrop-blur-sm border border-dark-700 rounded-xl font-semibold text-white hover:bg-dark-700/50 transition-all duration-300 hover:-translate-y-0.5">
                Join Existing Session
              </Link>
            </div>
          </div>

          {/* Right Visual */}
          <div className={`relative ${mounted ? 'animate-in fade-in slide-in-from-right duration-700 delay-200' : 'opacity-0'}`}>
            <div className="relative w-full h-[500px]">
              {/* Glassmorphic cards stack */}
              <div className="absolute top-0 right-0 w-72 h-40 bg-gradient-to-br from-dark-800/50 to-dark-900/50 backdrop-blur-xl border border-dark-700/50 rounded-2xl p-6 transform rotate-6 hover:rotate-3 transition-transform duration-500">
                <div className="text-sm text-dark-300 mb-2">Live Suggestions</div>
                <div className="text-2xl font-bold text-white">Real-time AI</div>
                <div className="mt-2 flex space-x-1">
                  <div className="w-8 h-1 bg-primary-500 rounded"></div>
                  <div className="w-8 h-1 bg-primary-500/50 rounded"></div>
                  <div className="w-8 h-1 bg-primary-500/30 rounded"></div>
                </div>
              </div>

              <div className="absolute top-20 left-0 w-72 h-40 bg-gradient-to-br from-accent-900/30 to-accent-950/50 backdrop-blur-xl border border-accent-800/30 rounded-2xl p-6 transform -rotate-6 hover:-rotate-3 transition-transform duration-500">
                <div className="text-sm text-accent-300 mb-2">Performance Analytics</div>
                <div className="text-2xl font-bold text-white">98% Accuracy</div>
                <div className="mt-2 flex space-x-2">
                  <div className="w-2 h-2 bg-accent-400 rounded-full"></div>
                  <div className="w-2 h-2 bg-accent-400/70 rounded-full"></div>
                  <div className="w-2 h-2 bg-accent-400/40 rounded-full"></div>
                </div>
              </div>

              <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-72 h-40 bg-gradient-to-br from-primary-900/30 to-primary-950/50 backdrop-blur-xl border border-primary-800/30 rounded-2xl p-6">
                <div className="text-sm text-primary-300 mb-2">Smart Recording</div>
                <div className="text-2xl font-bold text-white">HD Quality</div>
                <div className="mt-2 h-2 bg-dark-800 rounded-full overflow-hidden">
                  <div className="h-full w-3/4 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full animate-pulse-slow"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="relative z-10 max-w-7xl mx-auto px-8 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-white mb-4">Powerful Features</h2>
          <p className="text-dark-200 text-lg">Everything you need to excel in sales</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="group bg-dark-900/50 backdrop-blur-sm border border-dark-800 rounded-2xl p-8 hover:border-primary-700 transition-all duration-300 hover:-translate-y-1">
            <div className="w-14 h-14 bg-gradient-to-br from-primary-600 to-primary-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-white mb-3">HD Recording</h3>
            <p className="text-dark-300">Crystal clear video and audio recording with automatic cloud storage</p>
          </div>

          <div className="group bg-dark-900/50 backdrop-blur-sm border border-dark-800 rounded-2xl p-8 hover:border-accent-700 transition-all duration-300 hover:-translate-y-1">
            <div className="w-14 h-14 bg-gradient-to-br from-accent-600 to-accent-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-white mb-3">AI Suggestions</h3>
            <p className="text-dark-300">Get real-time coaching and suggestions powered by advanced AI</p>
          </div>

          <div className="group bg-dark-900/50 backdrop-blur-sm border border-dark-800 rounded-2xl p-8 hover:border-primary-700 transition-all duration-300 hover:-translate-y-1">
            <div className="w-14 h-14 bg-gradient-to-br from-primary-600 to-accent-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-white mb-3">Analytics Dashboard</h3>
            <p className="text-dark-300">Track performance metrics and improve your sales technique</p>
          </div>
        </div>
      </div>
    </div>
  );
}
