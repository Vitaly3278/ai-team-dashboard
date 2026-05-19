from dataclasses import dataclass
import os

from dotenv import load_dotenv


load_dotenv()


@dataclass(frozen=True)
class Settings:
    openai_api_key: str
    openai_model: str
    openai_base_url: str
    openai_fallback_models: list[str]


def get_settings() -> Settings:
    fallback_raw = os.getenv("OPENAI_FALLBACK_MODELS", "")
    fallback_models = [item.strip() for item in fallback_raw.split(",") if item.strip()]
    return Settings(
        openai_api_key=os.getenv("OPENAI_API_KEY", ""),
        openai_model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        openai_base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
        openai_fallback_models=fallback_models,
    )
