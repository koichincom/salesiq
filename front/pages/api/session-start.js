// This endpoint is called when an interview session starts
// It sends the initial data to your partner's analysis application

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    interviewerName,
    intervieweeName,
    organizationName,
    meetingId
  } = req.body;

  // Generate unique meeting ID if not provided
  const sessionId = meetingId || `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Validate required fields
  if (!interviewerName || !intervieweeName || !organizationName) {
    return res.status(400).json({
      error: "Missing required fields: interviewerName, intervieweeName, organizationName"
    });
  }

  try {
    // SEND TO EXTERNAL ANALYSIS ENDPOINT (Your partner's app)
    // Replace this URL with your partner's actual endpoint
    const ANALYSIS_APP_URL = process.env.ANALYSIS_APP_URL || "https://your-analysis-app.com";

    const sessionStartData = {
      sessionId,  // This is the key that connects everything
      interviewerName,
      intervieweeName,
      organizationName,
      startTime: new Date().toISOString(),
      livekitRoomName: sessionId,  // Use same ID for LiveKit room
      source: "livekit-interview-app"
    };

    // Send to external endpoint
    const response = await fetch(`${ANALYSIS_APP_URL}/api/session/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.ANALYSIS_APP_API_KEY || 'dummy-key'}`
      },
      body: JSON.stringify(sessionStartData)
    }).catch(err => {
      // If external endpoint fails, log but don't block the interview
      console.log("External endpoint not available (expected during development):", err.message);
      return { ok: false, status: 'dummy' };
    });

    // Return the session info to the frontend
    return res.status(200).json({
      success: true,
      sessionId,  // USE THIS ID FOR EVERYTHING
      message: "Session initialized",

      // Info for connecting to LiveKit
      livekitRoomName: sessionId,

      // Info for your partner
      externalEndpointStatus: response.ok ? "connected" : "dummy-mode",

      // Debug info (remove in production)
      debug: {
        willSendTo: `${ANALYSIS_APP_URL}/api/session/start`,
        dataSent: sessionStartData
      }
    });

  } catch (error) {
    console.error("Session start error:", error);
    return res.status(500).json({
      error: "Failed to initialize session",
      details: error.message
    });
  }
}