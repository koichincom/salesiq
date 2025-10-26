"""FastAPI application"""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes
from app.services import firebase

logger = logging.getLogger(__name__)

app = FastAPI(
    title="SalesIQ Meeting Intelligence API",
    description="Real-time meeting intelligence with WebSocket support",
    version="1.0.0",
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # TODO: Restrict to specific origins in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    """Initialize services on application startup"""
    logger.info("Starting SalesIQ Meeting Intelligence API...")

    # Initialize Firebase/Firestore
    firebase_success = firebase.initialize_firebase()
    if firebase_success:
        logger.info("Firebase initialized successfully")
    else:
        logger.warning("Firebase initialization failed or not configured")

    logger.info("Startup complete")


# Mount routes
app.include_router(routes.router)


@app.get("/")
async def root():
    """Root endpoint - confirms service is running"""
    return {
        "service": "SalesIQ Meeting Intelligence API",
        "status": "running",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "salesiq-api"}
