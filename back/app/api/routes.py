import asyncio
import json
import logging
import time
from typing import Dict

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, status

from app.core import memory
from app.schemas.models import EngagementResponse, SuggestionResponse
from app.services import claude, firebase, groq

# Optional CV import - will be None if dependencies not installed
try:
    from app.services import cv
except ImportError:
    cv = None

router = APIRouter()

logger = logging.getLogger(__name__)

# Active WebSocket connections: {roomName: WebSocket}
_active_connections: Dict[str, WebSocket] = {}


@router.websocket("/{roomName}/stream")
async def websocket_stream(websocket: WebSocket, roomName: str):
    """
    WebSocket endpoint for LiveKit Agent to stream data.

    Receives:
    - Transcript messages from LiveKit Agent
    - Video frames for CV analysis

    Connection lifecycle = meeting lifecycle
    """
    await websocket.accept()
    print("WebSocket accepted")
    _active_connections[roomName] = websocket
    print("Added to active connections")

    # Create room session in memory
    memory.create_room_session(roomName)
    print("Room session created for {roomName}")

    try:
        print(f"Room {roomName}: Entering message loop, waiting for data...")
        while True:
            # Receive message from LiveKit Agent
            logger.debug(f"Room {roomName}: Waiting for next message...")
            livekit_raw_data = await websocket.receive_text()
            livekit_data = json.loads(livekit_raw_data)
            print(
                f"Room {roomName}: Received message type: {livekit_data.get('type', 'unknown')}"
            )

            # Validate message has required 'type' field
            if "type" not in livekit_data:
                logger.warning(
                    f"Room {roomName}: Received message without 'type' field"
                )
                await websocket.send_json(
                    {"status": "error", "message": "missing 'type' field"}
                )
                continue

            if livekit_data["type"] == "transcript":
                # Validate required fields
                missing_fields = []
                if "text" not in livekit_data:
                    missing_fields.append("text")
                if "speaker" not in livekit_data:
                    missing_fields.append("speaker")
                if "timestamp" not in livekit_data:
                    missing_fields.append("timestamp")

                if missing_fields:
                    logger.warning(
                        f"Room {roomName}: Transcript message missing fields: {', '.join(missing_fields)}"
                    )
                    await websocket.send_json(
                        {
                            "status": "error",
                            "message": f"missing fields: {', '.join(missing_fields)}",
                        }
                    )
                    continue

                # Validate speaker value
                if livekit_data["speaker"] not in ["interviewer", "interviewee"]:
                    logger.warning(
                        f"Room {roomName}: Invalid speaker value: {livekit_data['speaker']}"
                    )
                    await websocket.send_json(
                        {
                            "status": "error",
                            "message": "speaker must be 'interviewer' or 'interviewee'",
                        }
                    )
                    continue

                logger.debug(
                    f"Room {roomName}: Received transcript chunk from {livekit_data['speaker']}"
                )

                # STEP 1: Store transcript with speaker (username) and timestamp
                memory.add_transcript_chunk(
                    roomName,
                    livekit_data["speaker"],  # username
                    livekit_data["text"],
                    livekit_data["timestamp"],
                )

                # STEP 2: Check and summarize if threshold reached
                summarized = await memory.check_and_summarize(roomName)
                if summarized:
                    print(f"Room {roomName}: Summarized and cleared transcript")

                # STEP 3: Get context for suggestion
                context = memory.get_context_for_suggestion(roomName)

                if context is None:
                    logger.warning(f"Room {roomName}: No context available")
                elif context["has_new_content"]:
                    # STEP 4: Generate suggestion (only if new content)
                    try:
                        suggestion = await groq.generate_suggestion(
                            context["summary"], context["recent_sentences"]
                        )
                        if suggestion:
                            timestamp = int(time.time())
                            memory.set_suggestion(roomName, suggestion, timestamp)
                            memory.mark_suggestion_generated(roomName)
                            print(f"Room {roomName}: Generated new suggestion")
                    except Exception as e:
                        logger.error(
                            f"Error generating suggestion for room {roomName}: {e}"
                        )
                else:
                    logger.debug(
                        f"Room {roomName}: No new content, skipping suggestion"
                    )

            if livekit_data["type"] == "video_frame":
                # Validate required fields
                missing_fields = []
                if "frame" not in livekit_data:
                    missing_fields.append("frame")
                if "timestamp" not in livekit_data:
                    missing_fields.append("timestamp")

                if missing_fields:
                    logger.warning(
                        f"Room {roomName}: Video frame message missing fields: {', '.join(missing_fields)}"
                    )
                    await websocket.send_json(
                        {
                            "status": "error",
                            "message": f"missing fields: {', '.join(missing_fields)}",
                        }
                    )
                    continue

                logger.debug(f"Room {roomName}: Received video frame")

                video_frame_data = livekit_data["frame"]

                # Process video frame with CV service (if available)
                if cv is not None:
                    try:
                        engagement_score = await cv.analyze_frame_async(
                            video_frame_data
                        )
                        timestamp = livekit_data["timestamp"]

                        # Store engagement score in memory
                        memory.add_engagement_score(
                            roomName, engagement_score, timestamp
                        )

                        # Get average engagement for logging
                        average_score = memory.get_average_engagement(roomName)

                        print(
                            f"Room {roomName}: Engagement score = {engagement_score:.3f} | Average = {average_score:.3f} | Timestamp = {timestamp}"
                        )
                    except Exception as e:
                        logger.error(
                            f"Error processing video frame for room {roomName}: {e}"
                        )
                else:
                    logger.warning(
                        f"Room {roomName}: CV service not available - skipping video frame"
                    )

            if livekit_data["type"] not in ["transcript", "video_frame"]:
                logger.warning(
                    f"Unknown data type received in room {roomName}: {livekit_data.get('type')}"
                )
                await websocket.send_json(
                    {"status": "error", "message": "unknown data type"}
                )
    except WebSocketDisconnect:
        print(f"WebSocket disconnected for room {roomName}")
    except Exception as e:
        logger.error(f"Unexpected error in room {roomName}: {e}")
    finally:
        # STEP 1: Save any remaining unsummarized transcripts to JSON
        try:
            save_success = memory.save_remaining_transcripts(roomName)
            if save_success:
                print(f"Room {roomName}: Saved remaining transcripts to JSON")
            else:
                logger.error(f"Room {roomName}: Failed to save remaining transcripts")
        except Exception as e:
            logger.error(f"Room {roomName}: Error saving transcripts: {e}")

        # STEP 2: Generate Claude evaluation and save to Firestore
        try:
            # Load complete transcript from JSON
            transcript_data = memory.load_transcript_from_json(roomName)

            # Get room data for engagement scores and suggestions
            room_data = memory.get_room_data(roomName)
            engagement_scores = room_data.get("engagement_scores", []) if room_data else []
            all_suggestions = memory.get_all_suggestions(roomName)

            # Generate Claude evaluation
            print(f"Room {roomName}: Generating Claude evaluation...")
            evaluation = await claude.evaluate_meeting_async(
                transcript_data, engagement_scores, all_suggestions
            )
            print(f"Room {roomName}: Claude score = {evaluation.get('overall_score', 0.0):.2f}")

            # Prepare data for Firestore
            firestore_data = {
                "transcript": transcript_data,
                "ai_advice_transcript": all_suggestions,
                "ai_score": evaluation.get("overall_score", 0.0),
                "engagement_score": engagement_scores,
                "created_at": room_data.get("created_at") if room_data else None,
                "total_sentences": room_data.get("total_sentences", 0) if room_data else 0,
                "evaluation_feedback": evaluation.get("feedback", ""),
                "strengths": evaluation.get("strengths", []),
                "areas_for_improvement": evaluation.get("areas_for_improvement", []),
            }

            # Save to Firestore
            save_success = await firebase.save_meeting_to_firestore_async(
                roomName, firestore_data
            )
            if save_success:
                print(f"Room {roomName}: Saved to Firestore successfully")
            else:
                logger.warning(f"Room {roomName}: Firestore save returned False")

        except Exception as e:
            logger.error(f"Room {roomName}: Firestore save failed: {e}", exc_info=True)

        # STEP 3: End session
        memory.end_room_session(roomName)

        # STEP 4: Cleanup connection
        if roomName in _active_connections:
            del _active_connections[roomName]


@router.get("/{roomName}/suggestion", response_model=SuggestionResponse)
async def get_suggestion(roomName: str):
    """
    GET endpoint for frontend to fetch latest AI suggestion.

    Returns the most recent suggestion generated for the room.
    """
    print("Suggestion endpoint called for room:", roomName)
    suggestion_data = memory.get_latest_suggestion(roomName)

    if suggestion_data is None:
        raise HTTPException(
            status_code=418,
            detail=f"No suggestions found for room {roomName}, 418 I'm a teapot is intentional",
        )

    return SuggestionResponse(**suggestion_data)


@router.get("/{roomName}/engagement", response_model=EngagementResponse)
async def get_engagement(roomName: str):
    """
    GET endpoint for frontend to fetch latest engagement score.

    Returns the most recent engagement score and average for the room.
    Optimized for frequent polling (every 1 second).
    """
    print("Engagement endpoint called for room:", roomName)

    # Get latest engagement score
    latest_data = memory.get_latest_engagement_score(roomName)

    if latest_data is None:
        raise HTTPException(
            status_code=404,
            detail=f"No engagement data found for room {roomName}"
        )

    # Get average score
    average_score = memory.get_average_engagement(roomName)

    return EngagementResponse(
        score=latest_data["score"],
        timestamp=latest_data["timestamp"],
        average_score=average_score
    )
