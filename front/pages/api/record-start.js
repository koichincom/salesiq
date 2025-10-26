import { EgressClient } from "livekit-server-sdk";
import { db } from "../../lib/firebase-admin";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { interviewerName, intervieweeName, meetingId } = req.body;

  // Generate a unique meeting ID if not provided
  // This ID connects LiveKit room + Firebase document
  const roomName = meetingId || `interview-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  if (!interviewerName || !intervieweeName) {
    return res.status(400).json({ error: "Both interviewer and interviewee names are required" });
  }

  try {
    // Initialize LiveKit Egress Client
    const egressClient = new EgressClient(
      process.env.LIVEKIT_URL,
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET
    );

    // Configure recording output
    const fileOutput = {
      protocol: "s3",  // Can be changed to your storage preference
      filepath: `recordings/${roomName}-${Date.now()}.mp4`,
      s3: {
        accessKey: process.env.S3_KEY_ID,
        secret: process.env.S3_KEY_SECRET,
        region: process.env.S3_REGION,
        bucket: process.env.S3_BUCKET,
      }
    };

    // Start room composite egress (records entire room)
    const egressInfo = await egressClient.startRoomCompositeEgress(
      roomName,
      {
        file: fileOutput,
        // Add webhook to notify when recording is complete
        webhooks: {
          urls: [`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/recording-complete`],
        },
      },
      {
        layout: "speaker",  // Focus on active speaker
        encodingOptions: {
          width: 1920,
          height: 1080,
          framerate: 30,
          audioBitrate: 128,
          videoBitrate: 4500,
        }
      }
    );

    // Store initial session data in Firebase
    // The roomName IS the unique ID that connects everything
    if (db) {
      await db.collection("sessions").doc(roomName).set({
        // This is the MAIN ID - use this to access everything
        meetingId: roomName,

        // Participant info
        interviewerName,
        intervieweeName,

        // Session metadata
        startTime: new Date(),
        status: "recording",
        participants: [
          { name: interviewerName, role: "interviewer" },
          { name: intervieweeName, role: "interviewee" }
        ],

        // LiveKit specific data
        livekitRoomName: roomName,  // Same as meetingId
        egressId: egressInfo.egressId,

        createdAt: new Date(),
      });
    }

    return res.status(200).json({
      success: true,

      // THIS IS THE KEY ID YOU NEED TO SAVE/USE:
      meetingId: roomName,  // Use this to access LiveKit room AND Firebase document

      // Additional info
      interviewerName,
      intervieweeName,
      egressId: egressInfo.egressId,

      // How to access the data later:
      firebaseDocPath: `sessions/${roomName}`,  // Firebase document path
      livekitRoomName: roomName,  // LiveKit room to join

      message: "Recording started successfully"
    });

  } catch (error) {
    console.error("Failed to start recording:", error);
    return res.status(500).json({
      error: "Failed to start recording",
      details: error.message
    });
  }
}