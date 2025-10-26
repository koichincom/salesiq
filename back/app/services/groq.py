"""Based on the conversation transcript so far, generate a suggestion for the interviewer in real-time using Groq's API."""

import logging
import os
import time

from groq import AsyncGroq

logger = logging.getLogger(__name__)

# System prompt for interviewer coaching
SYSTEM_PROMPT = """You are an AI coach helping an interviewer conduct better interviews.
Based on the conversation transcript, provide brief, actionable suggestions to improve the interview.

Focus on:
- Questions the interviewer should ask next
- Areas to probe deeper
- Red flags or positive signals to explore
- Interview techniques to improve engagement

Keep suggestions concise (1-2 sentences) and immediately actionable."""

# System prompt for summarization
SUMMARIZATION_PROMPT = """You are summarizing an interview conversation.
Create a concise summary focusing on:
- Key topics discussed
- Important candidate responses
- Interview progression and flow
- Notable insights or concerns

Keep the summary comprehensive but concise."""


async def summarize_conversation(
    existing_summary: str | None, new_sentences: list[str]
) -> str:
    """
    Generate or update conversation summary by merging existing summary with new sentences.

    Args:
        existing_summary: Previously generated summary (None for first summarization)
        new_sentences: New transcript chunks to incorporate

    Returns:
        Consolidated summary, or existing_summary unchanged on error
    """
    try:
        if not new_sentences:
            logger.warning("Empty new_sentences provided for summarization")
            return existing_summary or ""

        # Join new sentences into text
        new_text = " ".join(new_sentences)
        logger.info(
            f"Summarizing: existing_summary={len(existing_summary or '')} chars, "
            f"new_sentences={len(new_sentences)} items ({len(new_text)} chars)"
        )

        client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))

        # Build prompt based on whether we have existing summary
        if existing_summary is None:
            # First summarization
            user_message = f"Conversation:\n{new_text}"
        else:
            # Merge with existing summary
            user_message = f"""Previous Summary:
{existing_summary}

New Conversation:
{new_text}

Provide an updated consolidated summary incorporating both the previous summary and new conversation."""

        response = await client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": SUMMARIZATION_PROMPT},
                {"role": "user", "content": user_message},
            ],
            temperature=0.5,  # More deterministic for summaries
            max_tokens=400,  # Longer for comprehensive summaries
        )

        summary = response.choices[0].message.content.strip()
        logger.info(f"Generated summary: {len(summary)} chars")

        return summary

    except Exception as e:
        logger.error(f"Groq summarization error: {e}", exc_info=True)
        # Fallback: return existing summary unchanged
        return existing_summary or ""


async def generate_suggestion(
    summary: str | None, recent_sentences: list[str | dict]
) -> str:
    """
    Generate real-time interviewer coaching suggestion using summary and recent context.

    Args:
        summary: Conversation summary (historical context)
        recent_sentences: Unsummarized recent transcript (can be list of strings or dicts)

    Returns:
        Suggestion string, or empty string if generation fails
    """
    try:
        # Build context from summary and recent sentences
        context_parts = []

        if summary:
            context_parts.append(f"Interview Summary So Far:\n{summary}")

        if recent_sentences:
            # Extract text from dicts if needed
            if recent_sentences and isinstance(recent_sentences[0], dict):
                text_list = [item["text"] for item in recent_sentences]
                recent_text = " ".join(text_list)
            else:
                recent_text = " ".join(recent_sentences)
            context_parts.append(f"Recent Conversation:\n{recent_text}")

        if not context_parts:
            logger.warning("No context available for suggestion generation")
            return ""

        full_context = "\n\n".join(context_parts)
        logger.info(
            f"Generating suggestion: summary={len(summary or '')} chars, "
            f"recent_sentences={len(recent_sentences)} items"
        )

        client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))

        response = await client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": full_context},
            ],
            temperature=0.7,
            max_tokens=150,
        )

        suggestion = response.choices[0].message.content.strip()
        logger.info(f"Generated suggestion: {suggestion}")

        return suggestion

    except Exception as e:
        logger.error(f"Groq API error: {e}", exc_info=True)
        return ""
