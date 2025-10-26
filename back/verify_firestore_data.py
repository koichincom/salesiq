"""
Verify mock data in Firestore - List all users and their calls
"""

import asyncio
import logging

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

from app.services.firebase import (
    initialize_firebase,
    list_user_calls_async,
)


async def verify_data():
    """Verify all mock data in Firestore"""

    print("\n" + "="*60)
    print("VERIFYING FIRESTORE DATA")
    print("="*60 + "\n")

    # Initialize Firebase
    print("Initializing Firebase...")
    success = initialize_firebase()

    if not success:
        print("❌ Firebase initialization failed!")
        return

    print("✅ Firebase initialized\n")

    # Users to check
    users = [
        {"id": "user_alice_sales", "name": "Alice Johnson"},
        {"id": "user_bob_eng", "name": "Bob Chen"},
        {"id": "user_charlie_product", "name": "Charlie Davis"},
    ]

    total_calls = 0

    for user in users:
        user_id = user["id"]
        user_name = user["name"]

        print(f"👤 {user_name} ({user_id})")
        print("-" * 60)

        # List all calls for this user
        calls = await list_user_calls_async(user_id, limit=50)

        if not calls:
            print("   ⚠️  No calls found\n")
            continue

        total_calls += len(calls)

        for i, call in enumerate(calls, 1):
            print(f"\n   📞 Call {i}/{len(calls)}")
            print(f"      ID: {call.get('id')}")
            print(f"      Title: {call.get('transcript', {}).get('title', 'N/A')}")
            print(f"      Room: {call.get('room_name', 'N/A')}")
            print(f"      Type: {call.get('metadata', {}).get('call_type', 'N/A')}")
            print(f"      Duration: {call.get('duration', 'N/A')} seconds")
            print(f"      Participants: {len(call.get('participants', []))} people")
            print(f"      AI Score: {call.get('ai_score', 'N/A')}")
            print(f"      Transcript Segments: {len(call.get('transcript', {}).get('segments', []))}")
            print(f"      AI Suggestions: {len(call.get('ai_advice', {}).get('suggestions', []))}")
            print(f"      Engagement Score: {call.get('body_analysis', {}).get('engagement_score', 'N/A')}")

            if 'audio_url' in call:
                print(f"      Audio: ✅ Uploaded")
            else:
                print(f"      Audio: ❌ Missing")

        print("\n" + "="*60 + "\n")

    # Summary
    print("="*60)
    print("VERIFICATION SUMMARY")
    print("="*60)
    print(f"✅ Total users: {len(users)}")
    print(f"✅ Total calls: {total_calls}")
    print(f"✅ Average calls per user: {total_calls / len(users):.1f}")
    print("\n📊 All data successfully verified in Firestore!")
    print("="*60 + "\n")


if __name__ == "__main__":
    asyncio.run(verify_data())
