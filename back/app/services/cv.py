"""Computer vision service for engagement detection using DeepFace"""

import asyncio
import base64
import logging
from typing import Optional

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Global flag to track if model has been warmed up
_model_warmed_up = False


def calculate_engagement_score(emotions: dict) -> float:
    """
    Calculate engagement score from DeepFace emotion probabilities.

    Args:
        emotions: Dictionary of emotion probabilities from DeepFace
                 (e.g., {'happy': 60.2, 'sad': 0.3, 'angry': 0.1, ...})

    Returns:
        Engagement score normalized to 0.0-1.0 range
    """
    # Engaged emotions (positive weights)
    engaged_score = (
        emotions.get("happy", 0.0)
        + emotions.get("surprise", 0.0) * 0.8
        + emotions.get("neutral", 0.0) * 0.3
    )

    # Disengaged emotions (negative weights)
    disengaged_score = (
        emotions.get("sad", 0.0)
        + emotions.get("angry", 0.0) * 1.2
        + emotions.get("fear", 0.0) * 0.8
    )

    # Calculate final score and normalize to 0.0-1.0
    raw_score = (engaged_score - disengaged_score) / 100
    final_score = max(0.0, min(1.0, raw_score))

    return final_score


async def analyze_frame_async(base64_frame: str) -> float:
    """
    Analyze a Base64-encoded JPEG video frame for engagement.

    This function runs DeepFace analysis in a thread executor to avoid
    blocking the async event loop. Returns a default score of 0.5 on errors.

    Args:
        base64_frame: Base64-encoded JPEG image data

    Returns:
        Engagement score (0.0 to 1.0), or 0.5 on failure
    """
    try:
        # Decode Base64 JPEG to numpy array
        img_data = base64.b64decode(base64_frame)
        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            logger.warning("Failed to decode image from Base64")
            return 0.5

        # Run DeepFace analysis in executor to avoid blocking
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, _analyze_frame_sync, img)

        return result

    except Exception as e:
        logger.error(f"Error analyzing frame: {e}")
        return 0.5


def _analyze_frame_sync(img: np.ndarray) -> float:
    """
    Synchronous helper function to run DeepFace analysis.

    This is called in a thread executor to avoid blocking the async event loop.

    Args:
        img: OpenCV image as numpy array

    Returns:
        Engagement score (0.0 to 1.0), or 0.5 on failure
    """
    try:
        from deepface import DeepFace

        # Run DeepFace emotion analysis
        result = DeepFace.analyze(
            img,
            actions=["emotion"],  # Only emotion (fastest)
            enforce_detection=False,  # Continue if no face detected
            silent=True,  # Suppress logs
            detector_backend="opencv",  # Fastest backend (80% accuracy)
        )

        # Extract emotions from result
        emotions = result[0]["emotion"]

        # Calculate engagement score
        score = calculate_engagement_score(emotions)

        logger.debug(
            f"DeepFace analysis complete - Emotions: {emotions}, Score: {score:.3f}"
        )

        return score

    except Exception as e:
        logger.error(f"DeepFace analysis failed: {e}")
        return 0.5


async def warmup() -> bool:
    """
    Warmup function to trigger initial model download.

    DeepFace downloads ~200MB of model weights on first run to
    ~/.deepface/weights/. This function triggers that download
    using a dummy image to avoid latency on first real request.

    Returns:
        True if warmup successful, False otherwise
    """
    global _model_warmed_up

    if _model_warmed_up:
        logger.info("DeepFace model already warmed up")
        return True

    try:
        logger.info("Warming up DeepFace model (first run may download ~200MB)...")

        # Create a dummy 224x224 RGB image (DeepFace standard size)
        dummy_img = np.zeros((224, 224, 3), dtype=np.uint8)

        # Run analysis in executor
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, _analyze_frame_sync, dummy_img)

        _model_warmed_up = True
        logger.info("DeepFace model warmup complete")
        return True

    except Exception as e:
        logger.error(f"DeepFace warmup failed: {e}")
        return False
