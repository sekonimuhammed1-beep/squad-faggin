# Squad FAGGIN AI Service — LLM Module
# Handles calls to Gemini or Groq LLM providers.
# When ENABLE_LLM=false, returns None (DB fallback used instead).

from .client import call_gemini, call_groq, generate_answer, is_enabled  # noqa: F401