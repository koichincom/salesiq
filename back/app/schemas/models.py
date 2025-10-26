"""Pydantic models for WebSocket messages and API responses"""

from typing import Optional

from pydantic import BaseModel


class SuggestionResponse(BaseModel):
    """Response model for GET /{roomName}/suggestion"""

    suggestion: Optional[str]
    timestamp: Optional[int] = None


class TranscriptMessage(BaseModel):
    """WebSocket message for transcript data"""

    type: str = "transcript"
    username: str
    text: str
    timestamp: int


class VideoFrameMessage(BaseModel):
    """WebSocket message for video frame data"""

    type: str = "video"
    frame_data: str  # Base64 encoded
    timestamp: int


class EngagementResponse(BaseModel):
    """Response model for GET /{roomName}/engagement"""

    score: Optional[float] = None
    timestamp: Optional[int] = None
    average_score: Optional[float] = None
