import { useState, useEffect } from "react";
import Link from "next/link";
import {
  LiveKitRoom,
  VideoConference,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  useTracks,
} from "@livekit/components-react";
import "@livekit/components-styles";
import { Track } from "livekit-client";

export default function Recording() {
  const [token, setToken] = useState("");
  const [roomName, setRoomName] = useState("");
  const [userName, setUserName] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState("");

  // Generate a random room name when component mounts
  useEffect(() => {
    const randomRoom = `sales-${Math.random().toString(36).substring(2, 8)}`;
    setRoomName(randomRoom);
  }, []);

  const connectToRoom = async () => {
    if (!userName.trim()) {
      setError("Please enter your organization name");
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
    // Generate new room name for next session
    const randomRoom = `sales-${Math.random().toString(36).substring(2, 8)}`;
    setRoomName(randomRoom);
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
              <div className="bg-primary-900/20 backdrop-blur-sm border border-primary-800/30 rounded-lg px-4 py-2">
                <span className="text-xs text-primary-300">Room ID</span>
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
          video={true}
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
      <div className="absolute inset-0 bg-gradient-to-br from-primary-900/10 via-dark-950 to-accent-900/10"></div>
      <div className="absolute top-40 right-20 w-96 h-96 bg-primary-500/5 rounded-full blur-3xl"></div>
      <div className="absolute bottom-20 left-20 w-72 h-72 bg-accent-500/5 rounded-full blur-3xl"></div>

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
            <Link href="/interviewer" className="text-dark-200 hover:text-white transition-colors">
              Join Session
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
          <div className="inline-flex items-center space-x-2 bg-primary-900/20 backdrop-blur-sm border border-primary-800/30 rounded-full px-4 py-2 mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
            </span>
            <span className="text-sm text-primary-300">Recording Portal</span>
          </div>

          <h1 className="text-5xl font-bold text-white mb-4">
            Start Your Sales Call
          </h1>
          <p className="text-xl text-dark-200">
            Create a new recording session with AI-powered insights
          </p>
        </div>

        {/* Connection Card */}
        <div className="bg-dark-900/30 backdrop-blur-xl border border-dark-800 rounded-2xl p-8 shadow-2xl max-w-md w-full">
          <div className="space-y-6">
            {/* Room Info */}
            <div className="bg-gradient-to-r from-primary-900/20 to-accent-900/20 border border-primary-800/30 rounded-xl p-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-xs text-primary-300 mb-1 uppercase tracking-wider">Session ID</p>
                  <p className="text-lg font-mono text-white font-semibold">{roomName}</p>
                </div>
                <button
                  onClick={() => navigator.clipboard.writeText(roomName)}
                  className="p-2 hover:bg-dark-800/50 rounded-lg transition-colors"
                  title="Copy Room ID"
                >
                  <svg className="w-5 h-5 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-dark-300 mt-2">Share this ID with participants to join</p>
            </div>

            {/* Organization Input */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Organization Name
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter your organization"
                className="w-full px-4 py-3 bg-dark-800/50 border border-dark-700 rounded-xl text-white placeholder-dark-400 focus:outline-none focus:border-primary-500 focus:bg-dark-800/70 transition-all"
                disabled={isConnecting}
              />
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
              className="w-full group relative px-8 py-4 bg-gradient-to-r from-primary-600 to-primary-500 rounded-xl font-semibold text-white shadow-xl shadow-primary-900/25 hover:shadow-2xl hover:shadow-primary-800/30 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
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
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <span>Start Recording Session</span>
                  </>
                )}
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-accent-500 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </button>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-12 max-w-2xl text-center">
          <h3 className="text-lg font-semibold mb-4 text-white">
            How It Works
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-4">
              <div className="w-10 h-10 bg-primary-900/30 rounded-lg flex items-center justify-center mb-3 mx-auto">
                <span className="text-primary-400 font-bold">1</span>
              </div>
              <p className="text-sm text-dark-200">Enter your organization name and start the session</p>
            </div>
            <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-4">
              <div className="w-10 h-10 bg-accent-900/30 rounded-lg flex items-center justify-center mb-3 mx-auto">
                <span className="text-accent-400 font-bold">2</span>
              </div>
              <p className="text-sm text-dark-200">Share the room ID with other participants</p>
            </div>
            <div className="bg-dark-900/30 backdrop-blur-sm border border-dark-800 rounded-xl p-4">
              <div className="w-10 h-10 bg-primary-900/30 rounded-lg flex items-center justify-center mb-3 mx-auto">
                <span className="text-primary-400 font-bold">3</span>
              </div>
              <p className="text-sm text-dark-200">Get real-time AI insights during your call</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Custom video conference component
function MyVideoConference({ roomName }) {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.Microphone, withPlaceholder: true },
    ],
    { onlySubscribed: false }
  );

  return (
    <div className="relative h-full bg-dark-950">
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