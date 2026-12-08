import os
from pathlib import Path

# Base Paths
BACKEND_DIR = Path(__file__).parent.resolve()
DATA_DIR = BACKEND_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

AUDIT_JOURNAL_PATH = DATA_DIR / "audit_journal.jsonl"
CREDENTIALS_PATH = BACKEND_DIR / "credentials.json"
TOKEN_PATH = BACKEND_DIR / "token.json"

# Ollama Runtime Settings (100% Local on Port 11434 - Zero OpenAI APIs)
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
SYS1_MODEL = os.getenv("SYS1_MODEL", "tev1:0.8b")
SYS2_MODEL = os.getenv("SYS2_MODEL", "qwen2.5-coder:7b")
OLLAMA_MAX_LOADED_MODELS = int(os.getenv("OLLAMA_MAX_LOADED_MODELS", "2"))

# Hardware & Concurrency Limits
TAB_BUDGET_LIMIT = int(os.getenv("TAB_BUDGET_LIMIT", "3"))
DEADLOCK_TIMEOUT_SECONDS = float(os.getenv("DEADLOCK_TIMEOUT_SECONDS", "3.0"))
INFERENCE_LOCK_TIMEOUT = float(os.getenv("INFERENCE_LOCK_TIMEOUT", "10.0"))

# Calendar Settings
CALENDAR_SYNC_INTERVAL = int(os.getenv("CALENDAR_SYNC_INTERVAL", "60"))
PREWARM_AHEAD_SECONDS = int(os.getenv("PREWARM_AHEAD_SECONDS", "60"))
AUTO_OPEN_AHEAD_SECONDS = int(os.getenv("AUTO_OPEN_AHEAD_SECONDS", "30"))

# Server Settings
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))
WS_BROADCAST_INTERVAL = float(os.getenv("WS_BROADCAST_INTERVAL", "1.0"))

