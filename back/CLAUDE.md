# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**SalesIQ Meeting Intelligence** - A FastAPI backend providing real-time meeting intelligence through WebSocket-based communication with LiveKit Agent. The system generates AI-powered suggestions during meetings and stores data for post-meeting analysis.

**Key Technologies:**

- **Backend**: FastAPI with WebSocket support
- **AI**: Groq (llama-3.3-70b-versatile) for real-time suggestions
- **Database**: Firebase Firestore for persistence
- **Real-time**: LiveKit Cloud + Agent (external, sends data via WebSocket)
- **Optional**: Anthropic Claude for advanced analysis, CV for engagement detection

See `AGENTS.md` for feature details.

## Development Setup

**Python Version:** 3.13 (via `.python-version`)

**Package Manager:** uv (preferred) or pip

```bash
# Install dependencies with uv (recommended)
uv pip install -r requirements.txt

# OR with pip
pip install -r requirements.txt

# Run development server
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Architecture: 2-Endpoint WebSocket Design

**Critical Concept:** This is a **WebSocket-driven architecture** where the WebSocket connection lifecycle equals the meeting lifecycle. No separate start/end endpoints.

### Endpoints

1. **WebSocket:** `/{roomName}/stream`
   - **Purpose:** LiveKit Agent → Backend communication
   - **Data:** Receives transcript messages and video frames
   - **Lifecycle:** Connection open = meeting active, disconnect = meeting ends
   - **Location:** `app/api/routes.py:18`

2. **GET:** `/{roomName}/suggestion`
   - **Purpose:** Frontend polls for latest AI suggestion
   - **Data:** Returns `{suggestion: str, timestamp: int}`
   - **Location:** `app/api/routes.py:57`

### Data Flow

```
LiveKit Agent → WebSocket /{roomName}/stream → websocket_stream() function
                                                       ↓
                                    ┌─────────────────┴──────────────────┐
                                    ↓                                    ↓
                          Transcript Processing              Video Processing (TODO)
                                    ↓                                    ↓
                    1. Store: memory.add_transcript_chunk()    cv.analyze_frame()
                    2. Retrieve: memory.get_recent_transcript()
                    3. Generate: groq.generate_suggestion()
                    4. Store: memory.set_suggestion()
                                    ↓
                          Frontend polls GET /suggestion
                                    ↓
                          memory.get_latest_suggestion()
                                    ↓
                        On WebSocket Disconnect (finally block)
                                    ↓
                          firebase.save_room_data()
                          memory.end_room_session()
```

**Key Point:** ALL features start from the `websocket_stream()` function in `app/api/routes.py`. This is the single entry point for all business logic.

## Project Structure

```
app/
├── main.py                 # FastAPI initialization, CORS, router mounting
├── api/
│   └── routes.py           # 2 endpoints: WebSocket + GET (THE CORE)
├── core/
│   ├── config.py           # Environment variables (Pydantic Settings)
│   └── memory.py           # Room-based in-memory storage
├── services/               # External service integrations (all stubs)
│   ├── groq.py             # Groq AI for suggestions (CRITICAL - TODO)
│   ├── firebase.py         # Firestore persistence (TODO)
│   ├── claude.py           # Advanced analysis (OPTIONAL - TODO)
│   └── cv.py               # Computer vision (OPTIONAL - TODO)
└── schemas/
    └── models.py           # Pydantic models for WebSocket messages

tests/
├── __init__.py
└── test_api.py             # Empty placeholder
```

## In-Memory Storage (`app/core/memory.py`)

**Architecture:** Room-based (not meeting-based). Uses `roomName` as the key.

**RoomSession Data Structure:**

```python
{
    room_name: str,
    status: "active" | "ended",
    transcript: list[str],              # All transcript chunks
    latest_suggestion: str | None,      # Most recent Groq suggestion
    suggestion_timestamp: int | None,
    created_at: datetime
}
```

**Key Functions:**

- `create_room_session(room_name)` - Create session when WebSocket connects
- `add_transcript_chunk(room_name, text)` - Store transcript (called from WebSocket)
- `get_recent_transcript(room_name, seconds=60)` - Get context for Groq
- `set_suggestion(room_name, suggestion, timestamp)` - Store Groq output
- `get_latest_suggestion(room_name)` - Retrieve for GET endpoint
- `end_room_session(room_name)` - Mark as ended (WebSocket disconnect)
- `get_room_data(room_name)` - Export all data for Firebase

**Important:** Memory functions use `room_name` not `meeting_id`. The WebSocket path parameter `{roomName}` is the identifier throughout the system.

## Common Commands

```bash
# Run development server
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# View API documentation
# http://localhost:8000/docs (Swagger UI)

# Health check
curl http://localhost:8000/health

# Test WebSocket connection (example with wscat)
# wscat -c ws://localhost:8000/room-123/stream

# Test GET suggestion endpoint
curl http://localhost:8000/room-123/suggestion
```

## Environment Variables

Required in `.env` file (see `.env.example`):

```
# AI Services
GROQ_API_KEY=...              # Required for real-time suggestions
ANTHROPIC_API_KEY=...         # Optional, for advanced analysis

# Firebase
FIREBASE_PROJECT_ID=...
FIREBASE_CREDENTIALS_PATH=... # Path to service account JSON

# Development
DEBUG=false
```

## Implementation Status

### ✅ Implemented

- WebSocket endpoint structure with lifecycle management
- GET endpoint for suggestions
- Room-based in-memory storage (all functions)
- Transcript storage in memory
- Connection tracking and cleanup

### ⚠️ TODO (Critical Path)

1. **Groq Integration** (`app/services/groq.py`)
   - Implement `generate_suggestion_async(text: str) -> str`
   - Call from `websocket_stream()` after receiving transcript
   - Use recent transcript as context (60 seconds)

2. **Firebase Persistence** (`app/services/firebase.py`)
   - Implement `save_room_data_async(data: dict)`
   - Call from `websocket_stream()` finally block (on disconnect)
   - Save all room data including transcripts and suggestions

3. **WebSocket Message Processing** (`app/api/routes.py`)
   - Add Groq call after storing transcript (line ~41)
   - Add Firebase save in finally block (line ~50)
   - Add input validation for message types

### 📦 Optional

- Computer vision analysis (`app/services/cv.py`)
- Claude advanced analysis (`app/services/claude.py`)

## Key Design Decisions

1. **WebSocket Lifecycle = Meeting Lifecycle**
   - No separate `/start` or `/end` endpoints
   - Connection management handles everything
   - Simpler than polling or background tasks

2. **Room-Based Not Meeting-Based**
   - Uses `roomName` from LiveKit as identifier
   - No UUIDs or separate meeting IDs
   - Aligns with LiveKit's room concept

3. **Memory-First Architecture**
   - All data stored in memory during meeting
   - Firebase save happens only on disconnect
   - Fast reads for GET endpoint (no DB query)

4. **Single Entry Point**
   - `websocket_stream()` is the core function
   - All features branch from this one function
   - Easy to understand and maintain

## Working with WebSocket Messages

Expected message format from LiveKit Agent:

```json
// Transcript message
{
  "type": "transcript",
  "transcript": "Hello, this is the transcribed text",
  "timestamp": 1234567890
}

// Video frame message (optional)
{
  "type": "video",
  "frame_data": "base64_encoded_image_data",
  "timestamp": 1234567890
}
```

The `websocket_stream()` function currently:

- ✅ Accepts WebSocket connections
- ✅ Stores transcripts to memory
- ❌ Does NOT generate suggestions (TODO: add Groq call)
- ❌ Does NOT save to Firebase (TODO: add in finally block)

## CORS Configuration

CORS is currently open (`allow_origins=["*"]`) for development. Restrict in production by updating `app/main.py`.
