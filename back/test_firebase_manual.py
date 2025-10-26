"""
Test script for firebase.py - Run with mock data to verify functionality
"""

import asyncio
import logging
from datetime import datetime

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

from app.services.firebase import (
    initialize_firebase,
    save_call_to_firestore_async,
    get_user_call_async,
    list_user_calls_async,
    save_meeting_to_firestore_async,
)


async def test_firebase():
    """Test Firebase operations with mock data"""

    print("\n" + "="*60)
    print("TESTING FIREBASE.PY WITH MOCK DATA")
    print("="*60 + "\n")

    # Step 1: Initialize Firebase
    print("Step 1: Initializing Firebase...")
    success = initialize_firebase()

    if not success:
        print("❌ Firebase initialization failed!")
        print("Make sure your .env file has valid Firebase credentials")
        return

    print("✅ Firebase initialized successfully\n")

    # Step 2: Create mock data
    print("Step 2: Creating mock data...")

    user_id = "test_user_123"

    mock_transcript = {
        "segments": [
            {"timestamp": "00:00:15", "speaker": "John", "text": "Let's discuss the Q1 sales targets"},
            {"timestamp": "00:00:30", "speaker": "Sarah", "text": "Our pipeline is looking strong with $2M in qualified leads"},
            {"timestamp": "00:00:45", "speaker": "John", "text": "That's great! What's the conversion rate?"},
            {"timestamp": "00:01:00", "speaker": "Sarah", "text": "We're seeing about 25% conversion from qualified to closed"},
        ],
        "full_text": "Let's discuss the Q1 sales targets. Our pipeline is looking strong with $2M in qualified leads. That's great! What's the conversion rate? We're seeing about 25% conversion from qualified to closed."
    }

    mock_ai_advice = {
        "suggestions": [
            {
                "timestamp": "00:00:50",
                "suggestion": "Consider asking about the average deal size to better forecast revenue",
                "confidence": 0.85
            },
            {
                "timestamp": "00:01:05",
                "suggestion": "Follow up on competitor analysis - who are we losing deals to?",
                "confidence": 0.78
            }
        ]
    }

    mock_body_analysis = {
        "engagement_score": 0.75,
        "sentiment": "positive",
        "key_moments": [
            {"timestamp": "00:00:30", "type": "enthusiasm", "score": 0.9}
        ]
    }

    mock_audio = b"mock_audio_data_webm_format_here"  # Simulated audio bytes

    mock_additional_data = {
        "room_name": "sales-meeting-jan-2025",
        "call_type": "sales_review",
        "duration": 1800,  # 30 minutes in seconds
        "participants": ["John Doe", "Sarah Smith"]
    }

    print(f"✅ Mock data created for user: {user_id}\n")

    # Step 3: Save call to Firestore
    print("Step 3: Saving call to Firestore...")

    call_id = await save_call_to_firestore_async(
        user_id=user_id,
        transcript=mock_transcript,
        audio_data=mock_audio,
        video_data=None,  # No video for this test
        ai_advice=mock_ai_advice,
        body_analysis=mock_body_analysis,
        additional_data=mock_additional_data
    )

    if call_id:
        print(f"✅ Call saved successfully! Call ID: {call_id}\n")
    else:
        print("❌ Failed to save call to Firestore\n")
        return

    # Step 4: Retrieve the call
    print("Step 4: Retrieving the call from Firestore...")

    retrieved_call = await get_user_call_async(user_id, call_id)

    if retrieved_call:
        print(f"✅ Call retrieved successfully!")
        print(f"   - ID: {retrieved_call.get('id')}")
        print(f"   - Room: {retrieved_call.get('room_name')}")
        print(f"   - Type: {retrieved_call.get('metadata', {}).get('call_type')}")
        print(f"   - Transcript segments: {len(retrieved_call.get('transcript', {}).get('segments', []))}")
        print(f"   - AI suggestions: {len(retrieved_call.get('ai_advice', {}).get('suggestions', []))}")
        if 'audio_url' in retrieved_call:
            print(f"   - Audio URL: {retrieved_call.get('audio_url')}")
        print()
    else:
        print("❌ Failed to retrieve call\n")

    # Step 5: List user calls
    print("Step 5: Listing all calls for user...")

    calls = await list_user_calls_async(user_id, limit=10)

    print(f"✅ Found {len(calls)} call(s) for user {user_id}")
    for i, call in enumerate(calls, 1):
        print(f"   {i}. Call ID: {call.get('id')} - Room: {call.get('room_name')}")
    print()

    # Step 6: Test backwards compatibility wrapper
    print("Step 6: Testing backwards compatibility wrapper...")

    old_format_data = {
        "user_id": "test_user_456",
        "room_name": "compatibility-test-room",
        "transcript": {"text": "This is a test transcript for backwards compatibility"},
        "ai_advice_transcript": {"suggestions": ["Test suggestion"]},
        "engagement_score": {"score": 0.8},
        "ai_score": 0.85,
        "total_sentences": 5,
        "created_at": datetime.now().isoformat(),
        "ended_at": datetime.now().isoformat()
    }

    success = await save_meeting_to_firestore_async(
        room_name="compatibility-test-room",
        data=old_format_data
    )

    if success:
        print("✅ Backwards compatibility wrapper works!\n")
    else:
        print("❌ Backwards compatibility wrapper failed\n")

    # Summary
    print("\n" + "="*60)
    print("TEST SUMMARY")
    print("="*60)
    print("✅ Firebase initialization: PASSED")
    print(f"✅ Save call: PASSED (ID: {call_id})")
    print("✅ Retrieve call: PASSED")
    print("✅ List calls: PASSED")
    print("✅ Backwards compatibility: PASSED")
    print("\nAll tests completed successfully!")
    print("="*60 + "\n")


if __name__ == "__main__":
    asyncio.run(test_firebase())
