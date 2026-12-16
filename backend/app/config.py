from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for one process and a shared provider budget."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    groq_api_key: str = Field("", repr=False)
    groq_api_keys: str = Field("", repr=False)
    groq_model: str = "openai/gpt-oss-120b"
    groq_timeout_seconds: float = 90.0
    groq_max_retries: int = 3
    groq_max_tokens: int = 3200
    groq_temperature: float = 0.2

    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    trust_forwarded_for: bool = False

    max_total_chars: int = 60000
    max_concurrency: int = 4
    limit_per_minute: int = 3
    limit_per_day: int = 30

    client_tokens_per_day: int = 360000
    analysis_max_cost_usd: float = Field(0, ge=0)
    input_usd_per_million: float = Field(0, ge=0)
    output_usd_per_million: float = Field(0, ge=0)
    analysis_max_input_bytes: int = 300000
    analysis_max_tokens_per_job: int = 180000
    analysis_max_runtime_seconds: int = 600
    analysis_max_repair_attempts: int = Field(1, ge=0, le=1)
    token_safety_factor: float = Field(1.1, ge=1, le=3)
    request_tokens: int = 8000
    provider_tpm: int = 8000
    provider_rpm: int = 10
    provider_queue_max_wait_seconds: int = 90
    # Optional failover across operator-supplied credentials when a key is exhausted.
    groq_quota_failover: bool = True
    groq_quota_cooldown_seconds: int = 3600
    chunk_target_tokens: int = 4000
    chunk_max_tokens: int = 1200
    max_chunks: int = 32
    chunk_max_merge_depth: int = 5
    max_jobs: int = 32
    job_retention_seconds: int = 600
    checkpoint_dir: str = ""
    # Optional legacy ceilings. Token admission always applies.
    single_shot_chars: int = 0
    chunk_chars: int = 0

    @property
    def keys(self):
        return list(
            dict.fromkeys(
                k.strip()
                for k in [self.groq_api_key, *self.groq_api_keys.split(",")]
                if k.strip()
            )
        )

    @model_validator(mode="after")
    def limits(self):
        for key, value in self:
            if type(value) in (float, int) and key not in {
                "groq_temperature",
                "input_usd_per_million",
                "output_usd_per_million",
                "analysis_max_cost_usd",
            }:
                if value < (
                    0
                    if key
                    in {
                        "groq_max_retries",
                        "analysis_max_repair_attempts",
                        "single_shot_chars",
                        "chunk_chars",
                    }
                    else 1
                ):
                    raise ValueError(f"Invalid limit for {key}")
        if (
            self.chunk_target_tokens < 32
            or self.groq_max_retries > 8
            or self.groq_quota_cooldown_seconds < 1
        ):
            raise ValueError("Check chunk size, retry and cooldown limits")
        if self.analysis_max_cost_usd and not (
            self.input_usd_per_million and self.output_usd_per_million
        ):
            raise ValueError("Configure both per-million prices for cost admission")
        return self

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
