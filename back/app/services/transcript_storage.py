"""JSON file storage for transcript persistence"""

import json
import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Dict, List

logger = logging.getLogger(__name__)

# Directory for transcript JSON files
TRANSCRIPTS_DIR = Path("transcripts")


def _ensure_transcripts_dir():
    """Create transcripts directory if it doesn't exist"""
    TRANSCRIPTS_DIR.mkdir(exist_ok=True)


def save_transcripts_to_json(room_name: str, new_transcripts: List[Dict]) -> bool:
    """
    Append new transcript entries to JSON file.

    Args:
        room_name: Room identifier
        new_transcripts: List of transcript dicts with username, text, timestamp

    Returns:
        True if save successful, False otherwise
    """
    try:
        _ensure_transcripts_dir()
        file_path = TRANSCRIPTS_DIR / f"{room_name}.json"

        # Read existing data or create new structure
        if file_path.exists():
            with open(file_path, "r", encoding="utf-8") as f:
                data = json.load(f)
        else:
            data = {
                "room_name": room_name,
                "created_at": datetime.now().isoformat(),
                "transcripts": [],
                "total_messages": 0,
                "last_updated": "",
            }

        # Append new transcripts
        data["transcripts"].extend(new_transcripts)
        data["total_messages"] = len(data["transcripts"])
        data["last_updated"] = datetime.now().isoformat()

        # Write atomically (temp file + rename)
        temp_path = file_path.with_suffix(".tmp")
        with open(temp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

        temp_path.replace(file_path)

        logger.info(
            f"Saved {len(new_transcripts)} transcripts to {file_path} "
            f"(total: {data['total_messages']})"
        )
        return True

    except Exception as e:
        logger.error(
            f"Error saving transcripts for room {room_name}: {e}", exc_info=True
        )
        return False
