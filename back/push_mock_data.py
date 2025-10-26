"""
Push comprehensive mock data to Firestore
Creates multiple users with multiple calls to simulate a real database
"""

import asyncio
import logging
from datetime import datetime, timedelta
import random

# Set up logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

from app.services.firebase import (
    initialize_firebase,
    save_call_to_firestore_async,
)


# Mock data templates
MOCK_USERS = [
    {"id": "user_alice_sales", "name": "Alice Johnson"},
    {"id": "user_bob_eng", "name": "Bob Chen"},
    {"id": "user_charlie_product", "name": "Charlie Davis"},
]

MOCK_TRANSCRIPTS = [
    {
        "title": "Q1 Sales Review",
        "segments": [
            {"timestamp": "00:00:15", "speaker": "Alice", "text": "Let's discuss our Q1 performance"},
            {"timestamp": "00:00:30", "speaker": "Bob", "text": "We closed 15 deals totaling $2.5M"},
            {"timestamp": "00:00:45", "speaker": "Alice", "text": "That's 25% above target! Great work team"},
            {"timestamp": "00:01:00", "speaker": "Charlie", "text": "Our enterprise segment grew 40%"},
            {"timestamp": "00:01:15", "speaker": "Bob", "text": "The new pricing strategy is working well"},
        ],
        "call_type": "sales_review",
        "room_name": "sales-q1-review",
    },
    {
        "title": "Product Strategy Meeting",
        "segments": [
            {"timestamp": "00:00:10", "speaker": "Charlie", "text": "We need to prioritize the mobile app"},
            {"timestamp": "00:00:25", "speaker": "Alice", "text": "Customers are requesting offline mode"},
            {"timestamp": "00:00:40", "speaker": "Bob", "text": "I estimate 3 sprints for core features"},
            {"timestamp": "00:00:55", "speaker": "Charlie", "text": "Let's add analytics integration too"},
            {"timestamp": "00:01:10", "speaker": "Alice", "text": "We should beta test with 10 customers first"},
        ],
        "call_type": "product_strategy",
        "room_name": "product-strategy-jan",
    },
    {
        "title": "Engineering Standup",
        "segments": [
            {"timestamp": "00:00:05", "speaker": "Bob", "text": "Yesterday I fixed the authentication bug"},
            {"timestamp": "00:00:20", "speaker": "Alice", "text": "I'm working on the API rate limiting"},
            {"timestamp": "00:00:35", "speaker": "Charlie", "text": "Database migration is complete"},
            {"timestamp": "00:00:50", "speaker": "Bob", "text": "No blockers for me today"},
            {"timestamp": "00:01:05", "speaker": "Alice", "text": "I need help reviewing the security PR"},
        ],
        "call_type": "engineering_standup",
        "room_name": "eng-standup-team-alpha",
    },
    {
        "title": "Customer Success Call",
        "segments": [
            {"timestamp": "00:00:12", "speaker": "Alice", "text": "How has your experience been with the platform?"},
            {"timestamp": "00:00:27", "speaker": "Customer", "text": "Overall great, but onboarding was confusing"},
            {"timestamp": "00:00:42", "speaker": "Alice", "text": "Thanks for the feedback. What specifically?"},
            {"timestamp": "00:00:57", "speaker": "Customer", "text": "The integration setup wasn't clear"},
            {"timestamp": "00:01:12", "speaker": "Alice", "text": "We'll create better documentation for that"},
        ],
        "call_type": "customer_success",
        "room_name": "customer-acme-corp-call",
    },
    {
        "title": "Team Retrospective",
        "segments": [
            {"timestamp": "00:00:08", "speaker": "Charlie", "text": "What went well this sprint?"},
            {"timestamp": "00:00:23", "speaker": "Bob", "text": "We hit all our deliverables on time"},
            {"timestamp": "00:00:38", "speaker": "Alice", "text": "Communication was much better"},
            {"timestamp": "00:00:53", "speaker": "Charlie", "text": "What could we improve?"},
            {"timestamp": "00:01:08", "speaker": "Bob", "text": "Let's do more pair programming"},
        ],
        "call_type": "team_retrospective",
        "room_name": "retro-sprint-12",
    },
]

AI_SUGGESTIONS_TEMPLATES = [
    [
        {
            "timestamp": "00:00:50",
            "suggestion": "Consider asking about specific challenges or pain points",
            "confidence": 0.82
        },
        {
            "timestamp": "00:01:20",
            "suggestion": "Follow up with action items and next steps",
            "confidence": 0.88
        }
    ],
    [
        {
            "timestamp": "00:00:35",
            "suggestion": "This is a good moment to discuss budget and timeline",
            "confidence": 0.75
        },
        {
            "timestamp": "00:01:00",
            "suggestion": "Ask about stakeholder buy-in and decision makers",
            "confidence": 0.79
        }
    ],
    [
        {
            "timestamp": "00:00:45",
            "suggestion": "Acknowledge their concern and offer a concrete solution",
            "confidence": 0.90
        },
        {
            "timestamp": "00:01:15",
            "suggestion": "Schedule a follow-up to track progress on this issue",
            "confidence": 0.85
        }
    ],
]

BODY_ANALYSIS_TEMPLATES = [
    {
        "engagement_score": 0.85,
        "sentiment": "positive",
        "key_moments": [
            {"timestamp": "00:00:30", "type": "enthusiasm", "score": 0.9},
            {"timestamp": "00:01:00", "type": "agreement", "score": 0.88}
        ]
    },
    {
        "engagement_score": 0.72,
        "sentiment": "neutral",
        "key_moments": [
            {"timestamp": "00:00:25", "type": "thinking", "score": 0.75},
            {"timestamp": "00:00:55", "type": "concern", "score": 0.68}
        ]
    },
    {
        "engagement_score": 0.91,
        "sentiment": "very_positive",
        "key_moments": [
            {"timestamp": "00:00:20", "type": "excitement", "score": 0.95},
            {"timestamp": "00:01:10", "type": "agreement", "score": 0.92}
        ]
    },
]


async def push_mock_data():
    """Push comprehensive mock data to Firestore"""

    print("\n" + "="*60)
    print("PUSHING MOCK DATA TO FIRESTORE")
    print("="*60 + "\n")

    # Initialize Firebase
    print("Initializing Firebase...")
    success = initialize_firebase()

    if not success:
        print("❌ Firebase initialization failed!")
        return

    print("✅ Firebase initialized\n")

    # Generate and push data
    total_calls = 0
    base_date = datetime.now() - timedelta(days=30)  # Start from 30 days ago

    for user in MOCK_USERS:
        user_id = user["id"]
        user_name = user["name"]

        print(f"📝 Pushing calls for user: {user_name} ({user_id})")

        # Create 2-4 calls per user with different types
        num_calls = random.randint(3, 5)

        for i in range(num_calls):
            # Select random transcript template
            template = random.choice(MOCK_TRANSCRIPTS)

            # Create call timestamp (spread over last 30 days)
            call_date = base_date + timedelta(days=random.randint(0, 30), hours=random.randint(9, 17))

            # Build full transcript text
            full_text = " ".join([seg["text"] for seg in template["segments"]])

            transcript = {
                "title": template["title"],
                "segments": template["segments"],
                "full_text": full_text,
                "duration_seconds": len(template["segments"]) * 15,  # ~15 seconds per segment
            }

            # Random AI advice
            ai_advice = {
                "suggestions": random.choice(AI_SUGGESTIONS_TEMPLATES)
            }

            # Random body analysis
            body_analysis = random.choice(BODY_ANALYSIS_TEMPLATES)

            # Generate mock audio data (small amount)
            mock_audio = b"mock_audio_webm_data_" + str(i).encode() * 100

            # Additional metadata
            additional_data = {
                "room_name": f"{template['room_name']}-{call_date.strftime('%Y%m%d')}",
                "call_type": template["call_type"],
                "duration": len(template["segments"]) * 15,
                "participants": [user_name] + random.sample(["Alice Johnson", "Bob Chen", "Charlie Davis", "Customer"], 2),
                "ai_score": round(random.uniform(0.7, 0.95), 2),
                "total_sentences": len(template["segments"]),
                "start_time": call_date.isoformat(),
                "end_time": (call_date + timedelta(seconds=len(template["segments"]) * 15)).isoformat(),
            }

            # Save to Firestore
            call_id = await save_call_to_firestore_async(
                user_id=user_id,
                transcript=transcript,
                audio_data=mock_audio,
                video_data=None,
                ai_advice=ai_advice,
                body_analysis=body_analysis,
                additional_data=additional_data
            )

            if call_id:
                total_calls += 1
                print(f"   ✅ Call {i+1}/{num_calls}: {template['title']} (ID: {call_id})")
            else:
                print(f"   ❌ Failed to save call {i+1}")

        print()

    # Summary
    print("="*60)
    print("MOCK DATA PUSH COMPLETE")
    print("="*60)
    print(f"✅ Created {len(MOCK_USERS)} users")
    print(f"✅ Pushed {total_calls} total calls")
    print(f"✅ Each call includes:")
    print(f"   - Transcript with multiple segments")
    print(f"   - AI-generated suggestions")
    print(f"   - Body language analysis")
    print(f"   - Audio file uploaded to Storage")
    print(f"   - Metadata (room, type, duration, participants)")
    print("\n📊 Your Firestore database is now populated with realistic mock data!")
    print("="*60 + "\n")


if __name__ == "__main__":
    asyncio.run(push_mock_data())
