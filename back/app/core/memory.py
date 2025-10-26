"""In-memory session store for active rooms"""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional


@dataclass
class RoomSession:
    """In-memory data for an active room"""

    room_name: str
    status: str = "active"  # "active", "ended"

    # Transcript: temporary buffer, cleared after summarization
    # Each entry: {"username": str, "text": str, "timestamp": int}
    transcript: list[dict] = field(default_factory=list)

    # Summary: authoritative conversation history (in-memory only, NOT saved to JSON)
    conversation_summary: Optional[str] = None

    # Suggestions
    latest_suggestion: Optional[str] = None
    suggestion_timestamp: Optional[int] = None
    all_suggestions: list[dict] = field(default_factory=list)  # Historical suggestions

    # Tracking counters
    total_sentence_count: int = 0  # Total sentences ever received
    summarization_threshold: int = 10  # Trigger summarization after N sentences
    last_suggestion_sentence_count: int = 0  # Track when last suggestion was made
    last_saved_transcript_index: int = 0  # Track what's been saved to JSON

    # Engagement scores from CV analysis
    # Each entry: {"score": float, "timestamp": int}
    engagement_scores: list[dict] = field(default_factory=list)

    created_at: datetime = field(default_factory=datetime.now)


# Global in-memory store: {room_name: RoomSession}
_rooms: dict[str, RoomSession] = {}


def create_room_session(room_name: str) -> RoomSession:
    """Create and store a new room session"""
    session = RoomSession(room_name=room_name)
    _rooms[room_name] = session
    return session


def get_room_session(room_name: str) -> Optional[RoomSession]:
    """Retrieve a room session by name"""
    return _rooms.get(room_name)


def is_room_active(room_name: str) -> bool:
    """Check if a room is currently active"""
    session = _rooms.get(room_name)
    return session is not None and session.status == "active"


def end_room_session(room_name: str) -> Optional[RoomSession]:
    """Mark room session as ended and return it"""
    session = _rooms.get(room_name)
    if session:
        session.status = "ended"
    return session


def delete_room_session(room_name: str) -> bool:
    """Remove room session from memory"""
    if room_name in _rooms:
        del _rooms[room_name]
        return True
    return False


def add_transcript_chunk(
    room_name: str, username: str, text: str, timestamp: int
) -> bool:
    """
    Append transcript chunk with username and timestamp.

    Args:
        room_name: Room identifier
        username: Speaker name (no user_id, conflicts possible)
        text: Transcript text
        timestamp: UNIX timestamp
    """
    session = _rooms.get(room_name)
    if session:
        transcript_entry = {"username": username, "text": text, "timestamp": timestamp}
        session.transcript.append(transcript_entry)
        session.total_sentence_count += 1
        return True
    return False


def get_recent_transcript(room_name: str, seconds: int = 60) -> str:
    """Get recent transcript text from the last N seconds"""
    session = _rooms.get(room_name)
    if not session or not session.transcript:
        return ""

    # Extract text from dict entries
    text_chunks = [t["text"] for t in session.transcript]
    return " ".join(text_chunks)


def set_suggestion(room_name: str, suggestion: str, timestamp: int) -> bool:
    """Store the latest suggestion for a room and add to history"""
    session = _rooms.get(room_name)
    if session:
        session.latest_suggestion = suggestion
        session.suggestion_timestamp = timestamp
        # Also track in history for Firebase persistence
        session.all_suggestions.append({"timestamp": timestamp, "suggestion": suggestion})
        return True
    return False


def get_latest_suggestion(room_name: str) -> Optional[dict]:
    """Get the latest suggestion for a room"""
    session = _rooms.get(room_name)
    if session and session.latest_suggestion:
        return {
            "suggestion": session.latest_suggestion,
            "timestamp": session.suggestion_timestamp,
        }
    return None


def get_room_data(room_name: str) -> Optional[dict]:
    """Get all data for a room session (for Firebase persistence)"""
    session = _rooms.get(room_name)
    if session:
        return {
            "room_name": session.room_name,
            "status": session.status,
            "conversation_summary": session.conversation_summary,
            "final_unsummarized_transcript": session.transcript,
            "latest_suggestion": session.latest_suggestion,
            "total_sentences": session.total_sentence_count,
            "created_at": session.created_at.isoformat(),
            "engagement_scores": session.engagement_scores,
            "all_suggestions": session.all_suggestions,
        }
    return None


def get_all_suggestions(room_name: str) -> list[dict]:
    """
    Get all suggestions generated during the meeting.

    Returns:
        List of suggestion dicts with timestamp and suggestion text
    """
    session = _rooms.get(room_name)
    if session:
        return session.all_suggestions
    return []


def load_transcript_from_json(room_name: str) -> list[dict]:
    """
    Load complete transcript from JSON file.

    Args:
        room_name: Room identifier

    Returns:
        List of transcript entries from JSON file, or empty list if not found
    """
    from app.services import transcript_storage
    import logging
    import json
    from pathlib import Path

    logger = logging.getLogger(__name__)

    try:
        file_path = transcript_storage.TRANSCRIPTS_DIR / f"{room_name}.json"

        if not file_path.exists():
            logger.warning(f"No transcript file found for room {room_name}")
            return []

        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        return data.get("transcripts", [])

    except Exception as e:
        logger.error(f"Error loading transcript for room {room_name}: {e}", exc_info=True)
        return []


async def check_and_summarize(room_name: str) -> bool:
    """
    Check if summarization threshold is met, save transcripts to JSON,
    generate summary, and clear transcript.

    Returns:
        True if summarization happened, False otherwise
    """
    from app.services import groq, transcript_storage
    import logging

    logger = logging.getLogger(__name__)
    session = _rooms.get(room_name)
    if not session:
        return False

    # Check if threshold is met
    if len(session.transcript) < session.summarization_threshold:
        return False

    # Threshold met - need to summarize
    try:
        # STEP 1: Save transcripts to JSON BEFORE clearing
        transcripts_to_save = session.transcript[session.last_saved_transcript_index :]

        save_success = transcript_storage.save_transcripts_to_json(
            room_name, transcripts_to_save
        )

        if not save_success:
            logger.error(f"Failed to save transcripts for {room_name}, not clearing")
            return False

        # STEP 2: Generate summary (for Groq efficiency, NOT saved to JSON)
        # Extract text only for summarization
        text_list = [t["text"] for t in session.transcript]

        new_summary = await groq.summarize_conversation(
            session.conversation_summary, text_list
        )

        if new_summary:
            session.conversation_summary = new_summary

        # STEP 3: Update tracking
        session.last_saved_transcript_index = len(session.transcript)

        # STEP 4: Clear memory (safe now, data persisted)
        session.transcript = []

        return True

    except Exception as e:
        logger.error(f"Error during summarization for room {room_name}: {e}")
        return False


def get_context_for_suggestion(room_name: str) -> Optional[dict]:
    """
    Get full conversation context for suggestion generation.

    Returns:
        Dictionary with summary, recent_sentences, and has_new_content flag
    """
    session = _rooms.get(room_name)
    if not session:
        return None

    has_new_content = session.total_sentence_count > session.last_suggestion_sentence_count

    return {
        "summary": session.conversation_summary,
        "recent_sentences": session.transcript,
        "has_new_content": has_new_content,
    }


def mark_suggestion_generated(room_name: str) -> bool:
    """Record that a suggestion was generated at current transcript state"""
    session = _rooms.get(room_name)
    if session:
        session.last_suggestion_sentence_count = session.total_sentence_count
        return True
    return False


def save_remaining_transcripts(room_name: str) -> bool:
    """
    Save any unsummarized transcripts to JSON when session ends.

    Returns:
        True if save successful, False otherwise
    """
    from app.services import transcript_storage
    import logging

    logger = logging.getLogger(__name__)
    session = _rooms.get(room_name)
    if not session:
        return False

    # Check if there are unsaved transcripts
    unsaved = session.transcript[session.last_saved_transcript_index :]

    if not unsaved:
        logger.info(f"Room {room_name}: No remaining transcripts to save")
        return True

    # Save remaining transcripts
    try:
        success = transcript_storage.save_transcripts_to_json(room_name, unsaved)

        if success:
            logger.info(f"Saved {len(unsaved)} remaining transcripts for {room_name}")
            return True
        else:
            logger.error(f"Failed to save remaining transcripts for {room_name}")
            return False

    except Exception as e:
        logger.error(f"Error saving remaining transcripts for {room_name}: {e}")
        return False


def add_engagement_score(room_name: str, score: float, timestamp: int) -> bool:
    """
    Store engagement score for a room.

    Args:
        room_name: Room identifier
        score: Engagement score (0.0 to 1.0)
        timestamp: UNIX timestamp

    Returns:
        True if successful, False otherwise
    """
    session = _rooms.get(room_name)
    if session:
        engagement_entry = {"score": score, "timestamp": timestamp}
        session.engagement_scores.append(engagement_entry)
        return True
    return False


def get_latest_engagement_score(room_name: str) -> Optional[dict]:
    """
    Get the most recent engagement score for a room.

    Returns:
        Dictionary with score and timestamp, or None if not found
    """
    session = _rooms.get(room_name)
    if session and session.engagement_scores:
        return session.engagement_scores[-1]
    return None


def get_average_engagement(room_name: str) -> Optional[float]:
    """
    Calculate average engagement score for a room.

    Returns:
        Average engagement score (0.0 to 1.0), or None if no scores
    """
    session = _rooms.get(room_name)
    if session and session.engagement_scores:
        scores = [entry["score"] for entry in session.engagement_scores]
        return sum(scores) / len(scores)
    return None
