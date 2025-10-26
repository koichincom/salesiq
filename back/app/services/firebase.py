"""Storage service - Firestore integration"""

import asyncio
import logging
from datetime import datetime
from typing import Optional, Dict, Any

import firebase_admin
from firebase_admin import credentials, firestore, storage

from app.core.config import Settings

logger = logging.getLogger(__name__)

# Global Firestore and Storage clients
_db = None
_storage_bucket = None
_initialized = False


def initialize_firebase() -> bool:
    """
    Initialize Firebase Admin SDK, Firestore client, and Storage bucket.

    Supports two methods:
    1. File path: FIREBASE_CREDENTIALS_PATH (local development)
    2. JSON string: FIREBASE_CREDENTIALS_JSON (Railway/production)

    Returns:
        bool: True if initialization successful, False otherwise
    """
    global _db, _storage_bucket, _initialized

    if _initialized:
        print("Firebase already initialized")
        logger.info("Firebase already initialized")
        return True

    try:
        print("Attempting to initialize Firebase...")
        try:
            settings = Settings()
            print("Settings loaded successfully")
        except Exception as settings_error:
            print(f"Failed to load Settings: {settings_error}")
            logger.error(f"Failed to load Settings: {settings_error}", exc_info=True)
            return False

        # Check if Firebase project ID is configured
        if not settings.firebase_project_id:
            print("Firebase project ID not configured - Firebase services will be unavailable")
            logger.warning(
                "Firebase project ID not configured - Firebase services will be unavailable"
            )
            return False

        print(f"Firebase Project ID: {settings.firebase_project_id}")

        # Try to get credentials from JSON string first (Railway/production)
        if settings.firebase_credentials_json:
            import json

            print("Using Firebase credentials from environment variable (FIREBASE_CREDENTIALS_JSON)")
            cred_dict = json.loads(settings.firebase_credentials_json)
            cred = credentials.Certificate(cred_dict)
            logger.info("Using Firebase credentials from environment variable")
        # Fall back to file path (local development)
        elif settings.firebase_credentials_path:
            print(f"Using Firebase credentials from file: {settings.firebase_credentials_path}")
            cred = credentials.Certificate(settings.firebase_credentials_path)
            logger.info(
                f"Using Firebase credentials from file: {settings.firebase_credentials_path}"
            )
        else:
            print("Firebase credentials not configured - Firebase services will be unavailable")
            logger.warning(
                "Firebase credentials not configured - Firebase services will be unavailable"
            )
            return False

        print("Initializing Firebase Admin SDK...")
        # Initialize Firebase Admin SDK with storage bucket
        firebase_admin.initialize_app(
            cred,
            {
                "projectId": settings.firebase_project_id,
                "storageBucket": "cal-hacks-a6262.firebasestorage.app",  # Your storage bucket
            },
        )

        print("Getting Firestore client...")
        # Get Firestore client
        _db = firestore.client()

        print("Getting Storage bucket...")
        # Get Storage bucket
        _storage_bucket = storage.bucket()

        _initialized = True

        print(f"Firebase initialized successfully for project: {settings.firebase_project_id}")
        logger.info(
            f"Firebase initialized successfully for project: {settings.firebase_project_id}"
        )
        return True

    except Exception as e:
        print(f"Failed to initialize Firebase: {e}")
        logger.error(f"Failed to initialize Firebase: {e}", exc_info=True)
        return False


async def upload_to_storage_async(
    file_data: bytes, file_path: str, content_type: str
) -> Optional[str]:
    """
    Upload a file to Firebase Storage and return the public URL.

    Args:
        file_data: File content as bytes
        file_path: Path in storage (e.g., "users/userId/calls/timestamp/audio.webm")
        content_type: MIME type of the file (e.g., "audio/webm", "video/webm")

    Returns:
        str: Public URL of uploaded file or None if upload failed
    """
    global _storage_bucket

    if not _initialized or _storage_bucket is None:
        logger.warning("Firebase Storage not initialized")
        return None

    try:
        loop = asyncio.get_event_loop()

        def upload_file():
            blob = _storage_bucket.blob(file_path)
            blob.upload_from_string(file_data, content_type=content_type)
            # Make the file publicly accessible
            blob.make_public()
            return blob.public_url

        # Run upload in executor to avoid blocking
        url = await loop.run_in_executor(None, upload_file)
        logger.info(f"Successfully uploaded file to: {file_path}")
        return url

    except Exception as e:
        logger.error(f"Failed to upload file to storage: {e}", exc_info=True)
        return None


async def save_call_to_firestore_async(
    user_id: str,
    transcript: Dict[str, Any],
    audio_data: Optional[bytes] = None,
    video_data: Optional[bytes] = None,
    ai_advice: Optional[Dict[str, Any]] = None,
    body_analysis: Optional[Dict[str, Any]] = None,
    additional_data: Optional[Dict[str, Any]] = None,
    user_name: Optional[str] = None,
) -> Optional[str]:
    """
    Save complete call data to Firestore under users/{userId}/calls/{callId}.

    Args:
        user_id: User document ID
        transcript: JSON object containing the call transcript
        audio_data: Audio file data as bytes (optional)
        video_data: Video file data as bytes (optional)
        ai_advice: JSON object of AI advice with timestamps (optional)
        body_analysis: JSON object of body analysis with timestamps (optional)
        additional_data: Any additional data to store (optional)
        user_name: User's name (optional, will use user_id if not provided)

    Returns:
        str: Call document ID if successful, None otherwise
    """
    global _db, _initialized

    if not _initialized or _db is None:
        logger.warning("Firestore not initialized - skipping save")
        return None

    try:
        # Generate timestamp for file naming
        timestamp = datetime.now().isoformat()

        # Prepare document data
        call_data = {
            "transcript": transcript,
            "ai_advice": ai_advice or {},
            "body_analysis": body_analysis or {},
            "created_at": firestore.SERVER_TIMESTAMP,
            "metadata": {
                "start_time": additional_data.get("start_time")
                if additional_data
                else timestamp,
                "end_time": additional_data.get("end_time")
                if additional_data
                else timestamp,
                "duration": additional_data.get("duration")
                if additional_data
                else None,
                "call_type": additional_data.get("call_type", "general")
                if additional_data
                else "general",
            },
        }

        # Upload audio to Firebase Storage if provided
        if audio_data:
            audio_path = f"users/{user_id}/calls/{timestamp}/audio.webm"
            audio_url = await upload_to_storage_async(
                audio_data, audio_path, "audio/webm"
            )
            if audio_url:
                call_data["audio_url"] = audio_url
            else:
                logger.warning("Failed to upload audio file")

        # Upload video to Firebase Storage if provided
        if video_data:
            video_path = f"users/{user_id}/calls/{timestamp}/video.webm"
            video_url = await upload_to_storage_async(
                video_data, video_path, "video/webm"
            )
            if video_url:
                call_data["video_url"] = video_url
            else:
                logger.warning("Failed to upload video file")

        # Add any additional data
        if additional_data:
            # Exclude already processed fields
            exclude_fields = {"start_time", "end_time", "duration", "call_type"}
            for key, value in additional_data.items():
                if key not in exclude_fields:
                    call_data[key] = value

        # Save to Firestore under users/{userId}/calls
        loop = asyncio.get_event_loop()

        def add_call_doc():
            # IMPORTANT: First ensure the user document exists with data
            user_ref = _db.collection("users").document(user_id)
            user_doc = user_ref.get()

            # If user document doesn't exist or has no data, create/update it
            if not user_doc.exists:
                # Create the user document with the name field
                user_data = {
                    "name": user_name
                    if user_name
                    else user_id,  # Use provided name or user_id as fallback
                    "created_at": firestore.SERVER_TIMESTAMP,
                    "updated_at": firestore.SERVER_TIMESTAMP,
                    "total_calls": 1,
                }
                user_ref.set(user_data)
                logger.info(
                    f"Created new user document for {user_id} with name: {user_data['name']}"
                )
            else:
                # User exists - make sure it has the name field and update call count
                existing_data = user_doc.to_dict()
                update_data = {
                    "updated_at": firestore.SERVER_TIMESTAMP,
                    "total_calls": firestore.Increment(1),
                }

                # If the document exists but doesn't have a name field, add it
                if "name" not in existing_data or existing_data.get("name") is None:
                    update_data["name"] = user_name if user_name else user_id
                    logger.info(f"Added missing name field to user {user_id}")
                elif user_name and existing_data.get("name") != user_name:
                    # Update name if a new one is provided and it's different
                    update_data["name"] = user_name
                    logger.info(f"Updated name for user {user_id} to {user_name}")

                user_ref.update(update_data)

            # Now add the call to the calls subcollection
            calls_ref = user_ref.collection("calls")
            # add() returns (update_time, DocumentReference) tuple
            _, doc_ref = calls_ref.add(call_data)
            return doc_ref.id  # Return the generated document ID

        call_id = await loop.run_in_executor(None, add_call_doc)

        logger.info(
            f"Successfully saved call {call_id} for user {user_id} to Firestore"
        )
        return call_id

    except Exception as e:
        logger.error(f"Failed to save call data for user {user_id}: {e}", exc_info=True)
        return None


async def create_or_update_user_async(
    user_id: str, name: str, additional_data: Optional[Dict[str, Any]] = None
) -> bool:
    """
    Create a new user document or update existing one in Firestore.
    This ensures the user document always has the required 'name' field.

    Args:
        user_id: User document ID
        name: User's name
        additional_data: Any additional user data (optional)

    Returns:
        bool: True if user created/updated successfully, False otherwise
    """
    global _db, _initialized

    if not _initialized or _db is None:
        logger.warning("Firestore not initialized")
        return False

    try:
        loop = asyncio.get_event_loop()

        def create_or_update_user():
            user_ref = _db.collection("users").document(user_id)
            user_doc = user_ref.get()

            if not user_doc.exists:
                # Create new user document
                user_data = {
                    "name": name,
                    "created_at": firestore.SERVER_TIMESTAMP,
                    "updated_at": firestore.SERVER_TIMESTAMP,
                    "total_calls": 0,
                }

                # Add any additional data
                if additional_data:
                    user_data.update(additional_data)

                user_ref.set(user_data)
                logger.info(f"Created new user {user_id} with name: {name}")
            else:
                # Update existing user document
                update_data = {
                    "name": name,
                    "updated_at": firestore.SERVER_TIMESTAMP,
                }

                # Add any additional data
                if additional_data:
                    update_data.update(additional_data)

                user_ref.update(update_data)
                logger.info(f"Updated user {user_id} with name: {name}")

            return True

        success = await loop.run_in_executor(None, create_or_update_user)
        return success

    except Exception as e:
        logger.error(f"Failed to create/update user {user_id}: {e}", exc_info=True)
        return False


async def fix_existing_user_documents_async() -> int:
    """
    Fix any existing user documents that don't have the required 'name' field.
    This is a utility function to fix documents that were created incorrectly.

    Returns:
        int: Number of documents fixed
    """
    global _db, _initialized

    if not _initialized or _db is None:
        logger.warning("Firestore not initialized")
        return 0

    try:
        loop = asyncio.get_event_loop()

        def fix_documents():
            users_ref = _db.collection("users")
            all_users = users_ref.stream()

            fixed_count = 0
            for user_doc in all_users:
                user_data = user_doc.to_dict()

                # Check if the document is missing the 'name' field or if it's None/empty
                if (
                    not user_data
                    or "name" not in user_data
                    or user_data.get("name") is None
                ):
                    # Use the document ID as the name
                    user_doc.reference.update(
                        {"name": user_doc.id, "updated_at": firestore.SERVER_TIMESTAMP}
                    )
                    logger.info(f"Fixed user document {user_doc.id} - added name field")
                    fixed_count += 1

            return fixed_count

        count = await loop.run_in_executor(None, fix_documents)
        logger.info(f"Fixed {count} user documents")
        return count

    except Exception as e:
        logger.error(f"Failed to fix user documents: {e}", exc_info=True)
        return 0


# Backwards compatibility wrapper
async def save_meeting_to_firestore_async(room_name: str, data: dict) -> bool:
    """
    Wrapper function to maintain backwards compatibility.
    Converts old meeting format to new user/call format.
    """
    # Extract user_id and user_name from data or room_name
    user_id = data.get("user_id", room_name)

    # Try to extract a readable name from user_id if not provided
    user_name = data.get("user_name")
    if not user_name:
        # If user_id looks like "firstname_lastname", convert it to "Firstname Lastname"
        if "_" in user_id:
            parts = user_id.split("_")
            user_name = " ".join(part.capitalize() for part in parts)
        else:
            user_name = user_id

    return (
        await save_call_to_firestore_async(
            user_id=user_id,
            transcript=data.get("transcript", {}),
            ai_advice=data.get("ai_advice_transcript", {}),
            body_analysis=data.get("engagement_score", {}),
            additional_data={
                "room_name": room_name,
                "ai_score": data.get("ai_score", 0.0),
                "start_time": data.get("created_at"),
                "end_time": data.get("ended_at"),
                "total_sentences": data.get("total_sentences", 0),
            },
            user_name=user_name,
        )
        is not None
    )
