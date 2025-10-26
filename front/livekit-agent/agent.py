import asyncio
import logging
import os
import json
import base64
import time
from datetime import datetime, timezone
from typing import Optional

from dotenv import load_dotenv

# Load environment variables from .env.local
load_dotenv('.env.local')

from livekit import agents, rtc
from livekit.agents import JobContext, WorkerOptions, cli
from livekit.agents.stt import SpeechEventType
from livekit.plugins import openai
import websockets

# Set up logging
logger = logging.getLogger("interview-stream-agent")
logger.setLevel(logging.INFO)


class InterviewStreamAgent:
    """Simplified agent that streams video and transcribed audio to WebSocket"""

    def __init__(self, ctx: JobContext):
        self.ctx = ctx
        self.room = ctx.room
        self.ws_client = None
        self.stt_stream = None
        self.last_frame_time = 0  # Track last frame send time
        self.frame_interval_seconds = 5  # Send video frame every 5 seconds
        self.host_identity = None  # Track the host (first participant with video)
        self.participant_stt_streams = {}  # Track STT streams per participant

        # WebSocket endpoint - uses roomName for same meeting
        base_ws_url = os.getenv("WEBSOCKET_ENDPOINT", "wss://salesiq.koichin.com")
        self.ws_url = f"{base_ws_url}/{self.room.name}/stream"

        # Initialize STT engine (using OpenAI Whisper)
        self.stt = openai.STT(
            api_key=os.getenv("OPENAI_API_KEY"),
            model="whisper-1"
        )

    async def start(self):
        """Initialize the agent when someone joins"""
        logger.info(f"Agent starting for room: {self.room.name}")

        # Connect to the LiveKit room first
        await self.ctx.connect()
        logger.info("Connected to LiveKit room")

        # Connect to WebSocket
        await self.connect_websocket()

        # Listen for track subscriptions (handles all participants)
        @self.room.on("track_subscribed")
        def on_track_subscribed(
            track: rtc.Track,
            publication: rtc.RemoteTrackPublication,
            participant: rtc.RemoteParticipant
        ):
            logger.info(f"Track subscribed from {participant.identity}: {publication.kind}")
            if publication.kind == rtc.TrackKind.KIND_AUDIO:
                asyncio.create_task(self.process_audio(track, participant))
            elif publication.kind == rtc.TrackKind.KIND_VIDEO:
                # Set the first participant with video as the host
                if self.host_identity is None:
                    self.host_identity = participant.identity
                    logger.info(f"Host identified: {self.host_identity}")

                # Only process video from the host
                if participant.identity == self.host_identity:
                    asyncio.create_task(self.process_video(track, participant))
                else:
                    logger.info(f"Ignoring video from non-host: {participant.identity}")

        # Listen for participants
        @self.room.on("participant_connected")
        def on_participant_connected(participant: rtc.RemoteParticipant):
            logger.info(f"Participant joined: {participant.identity}")

        # Handle disconnections
        @self.room.on("participant_disconnected")
        def on_participant_disconnected(participant: rtc.RemoteParticipant):
            logger.info(f"Participant left: {participant.identity}")

        # Handle existing participants' tracks that are already subscribed
        for participant in self.room.remote_participants.values():
            logger.info(f"Checking existing participant: {participant.identity}")
            for _, publication in participant.track_publications.items():
                if publication.subscribed and publication.track:
                    logger.info(f"Processing existing track: {publication.kind}")
                    if publication.kind == rtc.TrackKind.KIND_AUDIO:
                        asyncio.create_task(self.process_audio(publication.track, participant))
                    elif publication.kind == rtc.TrackKind.KIND_VIDEO:
                        # Set the first participant with video as the host
                        if self.host_identity is None:
                            self.host_identity = participant.identity
                            logger.info(f"Host identified: {self.host_identity}")

                        # Only process video from the host
                        if participant.identity == self.host_identity:
                            asyncio.create_task(self.process_video(publication.track, participant))
                        else:
                            logger.info(f"Ignoring video from non-host: {participant.identity}")

    async def process_audio(self, track: rtc.AudioTrack, participant: rtc.RemoteParticipant):
        """Process audio track using LiveKit's native STT"""
        logger.info(f"Starting audio transcription for {participant.identity}")

        # Determine speaker role based on participant identity
        # The host (first with video) is the interviewee, others are interviewers
        speaker_role = "interviewee" if participant.identity == self.host_identity else "interviewer"

        try:
            # Create audio stream
            audio_stream = rtc.AudioStream(track)

            # Create STT stream for this participant
            stt_stream = self.stt.stream()

            # Store the stream for cleanup later
            self.participant_stt_streams[participant.identity] = stt_stream

            # Start the STT in the background
            async def forward_audio():
                async for audio_frame_event in audio_stream:
                    # Push audio frames to STT (extract the frame from the event)
                    stt_stream.push_frame(audio_frame_event.frame)

            # Start forwarding audio
            asyncio.create_task(forward_audio())

            # Listen for transcription events
            async for event in stt_stream:
                if event.type == SpeechEventType.FINAL_TRANSCRIPT:
                    # Send final transcription to WebSocket with correct speaker
                    await self.send_to_websocket({
                        "type": "transcript",
                        "text": event.alternatives[0].text,
                        "speaker": speaker_role,
                        "participant_identity": participant.identity,
                        "timestamp": int(datetime.now(timezone.utc).timestamp())
                    })
                    logger.info(f"Transcribed [{speaker_role} - {participant.identity}]: {event.alternatives[0].text}")

        except Exception as e:
            logger.error(f"Audio processing error for {participant.identity}: {e}")
        finally:
            # Clean up the stream
            if participant.identity in self.participant_stt_streams:
                del self.participant_stt_streams[participant.identity]

    async def process_video(self, track: rtc.VideoTrack, participant: rtc.RemoteParticipant):
        """Process video frames and send to WebSocket every 5 seconds (host only)"""
        logger.info(f"Starting video streaming for host {participant.identity} (sending every 5 seconds)...")

        try:
            video_stream = rtc.VideoStream(track)

            async for video_frame_event in video_stream:
                current_time = time.time()

                # Only send frame if 5 seconds have passed since last send
                if current_time - self.last_frame_time >= self.frame_interval_seconds:
                    try:
                        # Extract the VideoFrame from the event
                        video_frame = video_frame_event.frame
                        print(f"Processing frame: width={video_frame.width}, height={video_frame.height}")

                        # Convert frame to RGB24 format for easier processing
                        import numpy as np
                        from PIL import Image
                        import io

                        # Convert to RGBA or RGB format
                        rgb_frame = video_frame.convert(rtc.VideoBufferType.RGBA)
                        print(f"Converted to RGBA: data_size={len(rgb_frame.data)}")

                        # Get raw data and convert to numpy array
                        frame_data = np.frombuffer(rgb_frame.data, dtype=np.uint8)
                        frame_data = frame_data.reshape((rgb_frame.height, rgb_frame.width, 4))

                        # Convert RGBA to RGB (drop alpha channel)
                        frame_rgb = frame_data[:, :, :3]

                        # Convert numpy array to PIL Image
                        image = Image.fromarray(frame_rgb)
                        print(f"Created PIL Image: size={image.size}, mode={image.mode}")

                        # Compress to JPEG
                        buffer = io.BytesIO()
                        image.save(buffer, format='JPEG', quality=70)
                        jpeg_bytes = buffer.getvalue()
                        print(f"JPEG size: {len(jpeg_bytes)} bytes")

                        frame_base64 = base64.b64encode(jpeg_bytes).decode('utf-8')
                        print(f"Base64 length: {len(frame_base64)} chars")

                        if not frame_base64:
                            logger.error("Frame base64 is empty!")
                            continue

                        # Send to WebSocket
                        await self.send_to_websocket({
                            "type": "video_frame",
                            "frame": frame_base64,
                            "timestamp": int(datetime.now(timezone.utc).timestamp())
                        })

                        # Update last frame time
                        self.last_frame_time = current_time
                        print(f"Video frame sent at {current_time}")

                    except Exception as frame_error:
                        logger.error(f"Error processing individual frame: {frame_error}")
                        import traceback
                        traceback.print_exc()

        except Exception as e:
            logger.error(f"Video processing error: {e}")
            import traceback
            traceback.print_exc()

    async def connect_websocket(self):
        """Connect to WebSocket endpoint"""
        try:
            self.ws_client = await websockets.connect(self.ws_url)
            logger.info(f"Connected to WebSocket: {self.ws_url}")
        except Exception as e:
            logger.error(f"Failed to connect to WebSocket: {e}")
            # Continue without WebSocket - just log data
            self.ws_client = None

    async def send_to_websocket(self, data):
        """Send data to WebSocket or log if not connected"""
        try:
            if self.ws_client:
                json_data = json.dumps(data)
                print(f"\n{'='*60}")
                print(f"SENDING TO WEBSOCKET:")
                print(f"Type: {data.get('type')}")
                if data.get('type') == 'transcript':
                    print(f"Text: {data.get('text')}")
                    print(f"Speaker: {data.get('speaker')}")
                    print(f"JSON Object: {json_data}")
                elif data.get('type') == 'video_frame':
                    print(f"Frame length: {len(data.get('frame', ''))} chars")
                    # Print JSON but truncate the frame data for readability
                    display_data = data.copy()
                    if len(display_data.get('frame', '')) > 100:
                        display_data['frame'] = display_data['frame'][:100] + '...[truncated]'
                    print(f"JSON Object: {json.dumps(display_data)}")
                print(f"Timestamp: {data.get('timestamp')}")
                print(f"Full JSON length: {len(json_data)} chars")
                print(f"{'='*60}\n")
                await self.ws_client.send(json_data)
            else:
                # Log if no WebSocket connection
                logger.info(f"[OFFLINE] {data.get('type')}: {data.get('text', '')[:50]}")
        except Exception as e:
            logger.error(f"WebSocket send error: {e}")
            # Try to reconnect
            await self.connect_websocket()


async def entrypoint(ctx: JobContext):
    """Main entry point for the agent"""
    # Create and start the agent
    agent = InterviewStreamAgent(ctx)
    await agent.start()
    
    # Keep running
    await asyncio.Event().wait()


if __name__ == "__main__":
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
        ),
    )
