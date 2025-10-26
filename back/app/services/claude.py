"""Claude AI integration for meeting evaluation"""

import asyncio
import json
import logging
from typing import Optional

from anthropic import Anthropic

from app.core.config import Settings

logger = logging.getLogger(__name__)

# Global Claude client
_client: Optional[Anthropic] = None


def _get_client() -> Optional[Anthropic]:
    """Get or create Anthropic client"""
    global _client

    if _client is None:
        settings = Settings()
        if not settings.anthropic_api_key:
            logger.warning("Anthropic API key not configured - Claude unavailable")
            return None
        _client = Anthropic(api_key=settings.anthropic_api_key)

    return _client


async def evaluate_meeting_async(
    transcript_data: list[dict],
    engagement_data: list[dict],
    suggestions: list[dict],
) -> dict:
    """
    Use Claude Sonnet 4.5 to evaluate overall meeting quality.

    Args:
        transcript_data: Full transcript with username, text, timestamp
        engagement_data: Engagement scores with timestamp, score
        suggestions: AI suggestions with timestamp, suggestion

    Returns:
        dict with:
            - overall_score: float (0.0-1.0)
            - feedback: str (detailed evaluation)
            - strengths: list[str]
            - areas_for_improvement: list[str]
    """
    client = _get_client()

    if client is None:
        logger.warning("Claude client not available - returning default score")
        return {
            "overall_score": 0.5,
            "feedback": "Claude API not configured - evaluation unavailable",
            "strengths": [],
            "areas_for_improvement": [],
        }

    try:
        # Prepare data for Claude
        analysis_prompt = _build_evaluation_prompt(
            transcript_data, engagement_data, suggestions
        )

        # Call Claude API in executor to avoid blocking
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: client.messages.create(
                model="claude-sonnet-4-20250514",  # Claude Sonnet 4.5
                max_tokens=2048,
                temperature=0.3,
                messages=[{"role": "user", "content": analysis_prompt}],
            ),
        )

        # Parse response
        result_text = response.content[0].text

        # Try to parse JSON response
        try:
            result = json.loads(result_text)
        except json.JSONDecodeError:
            # If not JSON, extract manually
            result = {
                "overall_score": 0.7,  # Default
                "feedback": result_text,
                "strengths": [],
                "areas_for_improvement": [],
            }

        logger.info(
            f"Claude evaluation complete - Score: {result.get('overall_score', 0.0):.2f}"
        )
        return result

    except Exception as e:
        logger.error(f"Failed to evaluate meeting with Claude: {e}", exc_info=True)
        return {
            "overall_score": 0.5,
            "feedback": f"Evaluation failed: {str(e)}",
            "strengths": [],
            "areas_for_improvement": [],
        }


def _build_evaluation_prompt(
    transcript: list[dict], engagement: list[dict], suggestions: list[dict]
) -> str:
    """Build prompt for Claude to evaluate the meeting"""

    # Format transcript
    transcript_text = "\n".join(
        [
            f"[{t.get('timestamp', 0)}s] {t.get('username', 'Unknown')}: {t.get('text', '')}"
            for t in transcript
        ]
    )

    # Format engagement scores
    avg_engagement = (
        sum(e.get("score", 0) for e in engagement) / len(engagement)
        if engagement
        else 0.0
    )
    engagement_summary = f"Average: {avg_engagement:.2f}, Samples: {len(engagement)}"

    # Format suggestions
    suggestions_text = "\n".join(
        [
            f"[{s.get('timestamp', 0)}] {s.get('suggestion', '')}"
            for s in suggestions
        ]
    )

    return f"""You are an expert interview coach evaluating a sales/interview meeting. Analyze the following meeting data and provide an overall quality assessment.

# TRANSCRIPT
{transcript_text}

# ENGAGEMENT DATA
{engagement_summary}

# AI SUGGESTIONS PROVIDED DURING MEETING
{suggestions_text}

# TASK
Evaluate this meeting's overall quality on a scale of 0.0 to 1.0, considering:
1. Communication clarity and professionalism
2. Engagement levels
3. Question quality and depth
4. Whether AI suggestions were needed/followed
5. Overall interview effectiveness

Respond in JSON format:
{{
  "overall_score": 0.0-1.0,
  "feedback": "2-3 sentence summary of meeting quality",
  "strengths": ["strength 1", "strength 2", ...],
  "areas_for_improvement": ["area 1", "area 2", ...]
}}

Be concise and actionable. Focus on what matters most for interview success."""
