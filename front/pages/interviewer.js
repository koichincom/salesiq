import { useState, useEffect } from "react";
import Link from "next/link";
import {
  LiveKitRoom,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  useTracks,
} from "@livekit/components-react";
import "@livekit/components-styles";
import { Track } from "livekit-client";

export default function Interviewer() {
  const [token, setToken] = useState("");
  const [roomName, setRoomName] = useState("");
  const [userName, setUserName] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState("");

  const connectToRoom = async () => {
    if (!userName.trim()) {
      setError("Please enter your name");
      return;
    }

    if (!roomName.trim()) {
      setError("Please enter a room ID");
      return;
    }

    setIsConnecting(true);
    setError("");

    try {
      // Get token from API
      const response = await fetch("/api/livekit-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          room: roomName,
          username: userName,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get token");
      }

      const data = await response.json();
      setToken(data.token);
      setIsConnected(true);
    } catch (err) {
      console.error("Error connecting to room:", err);
      setError("Failed to connect to room. Please try again.");
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectFromRoom = () => {
    setToken("");
    setIsConnected(false);
    setRoomName("");
  };

  if (isConnected && token) {
    return (
      <div className="min-h-screen bg-dark-950">
        {/* Navigation Bar */}
        <nav className="absolute top-0 left-0 right-0 z-50 px-8 py-6 bg-dark-950/80 backdrop-blur-md border-b border-dark-800">
          <div className="max-w-7xl mx-auto flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Link href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
                <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-lg"></div>
                <span className="text-xl font-bold text-white">SalesIQ</span>
              </Link>
            </div>

            <div className="flex items-center space-x-6">
              <div className="bg-accent-900/20 backdrop-blur-sm border border-accent-800/30 rounded-lg px-4 py-2">
                <span className="text-xs text-accent-300">Session ID</span>
                <p className="text-sm font-mono text-white">{roomName}</p>
              </div>
              <Link href="/dashboard" className="text-dark-200 hover:text-white transition-colors">
                Dashboard
              </Link>
              <Link href="/" className="text-dark-200 hover:text-white transition-colors">
                Exit
              </Link>
            </div>
          </div>
        </nav>

        {/* LiveKit Room */}
        <LiveKitRoom
          video={false}
          audio={true}
          token={token}
          serverUrl={
            process.env.NEXT_PUBLIC_LIVEKIT_URL ||
            "wss://calhacks-130-twtl3iwj.livekit.cloud"
          }
          onDisconnected={disconnectFromRoom}
          data-lk-theme="default"
          style={{ height: "100vh", paddingTop: "80px" }}
        >
          <MyVideoConference roomName={roomName} />
          <RoomAudioRenderer />
        </LiveKitRoom>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-950 overflow-hidden relative">
      {/* Background effects */}
      <div className="absolute inset-0 bg-gradient-to-br from-accent-900/10 via-dark-950 to-primary-900/10"></div>
      <div className="absolute top-40 left-20 w-96 h-96 bg-accent-500/5 rounded-full blur-3xl"></div>
      <div className="absolute bottom-20 right-20 w-72 h-72 bg-primary-500/5 rounded-full blur-3xl"></div>

      {/* Navigation */}
      <nav className="relative z-10 px-8 py-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Link href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-lg"></div>
              <span className="text-xl font-bold text-white">SalesIQ</span>
            </Link>
          </div>

          <div className="flex space-x-8">
            <Link href="/" className="text-dark-200 hover:text-white transition-colors">
              Home
            </Link>
            <Link href="/recording" className="text-dark-200 hover:text-white transition-colors">
              Start Recording
            </Link>
            <Link href="/dashboard" className="text-dark-200 hover:text-white transition-colors">
              Dashboard
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center justify-center px-8 py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center space-x-2 bg-accent-900/20 backdrop-blur-sm border border-accent-800/30 rounded-full px-4 py-2 mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-500"></span>
            </span>
            <span className="text-sm text-accent-300">Interviewer Portal</span>
          </div>

          <h1 className="text-5xl font-bold text-white mb-4">
            Join Sales Session
          </h1>
          <p className="text-xl text-dark-200">
            Connect to an ongoing session with AI-powered assistance
          </p>
        </div>

        {/* Connection Card */}
        <div className="bg-dark-900/30 backdrop-blur-xl border border-dark-800 rounded-2xl p-8 shadow-2xl max-w-md w-full">
          <div className="space-y-6">
            {/* Room ID Input */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Session ID
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Enter session ID (e.g., sales-abc123)"
                  className="w-full px-4 py-3 bg-dark-800/50 border border-dark-700 rounded-xl text-white placeholder-dark-400 focus:outline-none focus:border-accent-500 focus:bg-dark-800/70 transition-all"
                  disabled={isConnecting}
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-dark-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* User Name Input */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Your Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-3 bg-dark-800/50 border border-dark-700 rounded-xl text-white placeholder-dark-400 focus:outline-none focus:border-accent-500 focus:bg-dark-800/70 transition-all"
                  disabled={isConnecting}
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-dark-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-900/20 border border-red-800/30 rounded-xl p-4">
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <p className="text-red-400 text-sm">{error}</p>
                </div>
              </div>
            )}

            {/* Connect Button */}
            <button
              onClick={connectToRoom}
              disabled={isConnecting}
              className="w-full group relative px-8 py-4 bg-gradient-to-r from-accent-600 to-accent-500 rounded-xl font-semibold text-white shadow-xl shadow-accent-900/25 hover:shadow-2xl hover:shadow-accent-800/30 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
            >
              <span className="relative z-10 flex items-center justify-center space-x-2">
                {isConnecting ? (
                  <>
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                    </svg>
                    <span>Join Session</span>
                  </>
                )}
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-accent-500 to-primary-500 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </button>
          </div>
        </div>

        {/* Features Info */}
        <div className="mt-12 max-w-2xl">
          <div className="bg-dark-900/20 backdrop-blur-sm border border-dark-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4 text-white flex items-center">
              <svg className="w-5 h-5 mr-2 text-accent-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              AI Assistant Features
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-accent-900/30 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-accent-400 text-sm font-bold">]</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-white mb-1">Quick Suggestions</p>
                  <p className="text-xs text-dark-300">Press ] key to get AI-powered suggestions during the call</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-primary-900/30 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-4 h-4 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-white mb-1">Audio Only</p>
                  <p className="text-xs text-dark-300">Your audio is transcribed and analyzed in real-time</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-primary-900/30 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-4 h-4 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-white mb-1">View Host Video</p>
                  <p className="text-xs text-dark-300">See the recording host's video stream</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-accent-900/30 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-4 h-4 text-accent-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-white mb-1">Real-time Analysis</p>
                  <p className="text-xs text-dark-300">Get instant insights and coaching tips</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Custom video conference component
function MyVideoConference({ roomName }) {
  const [suggestion, setSuggestion] = useState("");
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [isLoadingSuggestion, setIsLoadingSuggestion] = useState(false);

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.Microphone, withPlaceholder: true },
    ],
    { onlySubscribed: false }
  );

  // Handle key press for "]" to fetch suggestions
  useEffect(() => {
    const handleKeyPress = async (event) => {
      if (event.key === "]") {
        console.log("Fetching suggestion for room:", roomName);
        setIsLoadingSuggestion(true);
        setShowSuggestion(true);

        try {
          const response = await fetch(
            `https://salesiq.koichin.com/${roomName}/suggestion`
          );

          if (!response.ok) {
            throw new Error("Failed to fetch suggestion");
          }

          const data = await response.json();
          setSuggestion(data.suggestion || "No suggestion available");
        } catch (error) {
          console.error("Error fetching suggestion:", error);
          setSuggestion("Failed to load suggestion. Please try again.");
        } finally {
          setIsLoadingSuggestion(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyPress);

    return () => {
      window.removeEventListener("keydown", handleKeyPress);
    };
  }, [roomName]);

  return (
    <div className="relative h-full bg-dark-950">
      {/* Suggestion Overlay */}
      {showSuggestion && (
        <div className="absolute top-4 right-4 z-50 bg-gradient-to-br from-accent-900/95 to-accent-950/95 backdrop-blur-xl border border-accent-800/50 rounded-2xl p-6 max-w-md shadow-2xl animate-in slide-in-from-top duration-300">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-accent-800/30 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-accent-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-accent-200">
                AI Suggestion
              </h3>
            </div>
            <button
              onClick={() => setShowSuggestion(false)}
              className="p-1 hover:bg-dark-800/50 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-dark-400 hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="bg-dark-900/50 rounded-xl p-4 mb-4">
            {isLoadingSuggestion ? (
              <div className="flex items-center space-x-3">
                <svg className="animate-spin h-4 w-4 text-accent-400" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <p className="text-sm text-dark-200">Loading suggestion...</p>
              </div>
            ) : (
              <p className="text-sm text-white leading-relaxed">{suggestion}</p>
            )}
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-dark-400">Press ] for new suggestion</p>
            <div className="flex items-center space-x-1">
              <div className="w-6 h-6 bg-dark-800 rounded border border-dark-700 flex items-center justify-center">
                <span className="text-xs text-dark-300 font-bold">]</span>
              </div>
              <span className="text-xs text-dark-400">hotkey</span>
            </div>
          </div>
        </div>
      )}

      {/* Video Grid */}
      <GridLayout tracks={tracks} style={{ height: "calc(100% - 70px)" }}>
        <ParticipantTile />
      </GridLayout>

      {/* Control Bar */}
      <div className="absolute bottom-0 left-0 right-0 bg-dark-900/90 backdrop-blur-md border-t border-dark-800">
        <ControlBar />
      </div>
    </div>
  );
}