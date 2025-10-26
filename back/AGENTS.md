
# Business Meeting Support Agent

This document describes the backend for our CalHacks 12.0 project: an AI system that supports business meetings by analyzing conversation dynamics to provide real-time suggestions and post-meeting feedback. The goal is to help interviewers and meeting leaders improve their skills through data-driven insights, and to enhance the overall quality of meetings by providing real-time suggestions.

## Key Features

- Real-time audio transcription during online meetings
- Basic participant engagement analysis using facial expression detection (CV prototype)
- Real-time data collection for post-meeting analysis
- Post-meeting dashboard with conversation insights, speaker balance, and improvement suggestions

## Data Flow

1. Audio/video captured during meeting
2. Transcribed and analyzed in real-time (stored in memory)
3. After meeting ends: data pushed to database for persistent storage and analysis

## Tech Stack

- **Frontend**: React.js (TypeScript)
- **Backend**: FastAPI (Python)
- **Database**: Firebase Firestore
- **Deployment**: Docker
- **APIs**: Could be the following, but not limited to: Deepgram/Whisper (transcription), OpenAI/Claude (analysis), MediaPipe (CV)
