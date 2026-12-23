"""One cumulative USD budget for the local studio. A request is recorded before any network I/O."""
import hashlib
from contextlib import contextmanager
from decimal import Decimal, ROUND_UP
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import text

from .db import database

Model = Literal["openai/gpt-oss-20b", "openai/gpt-oss-120b"]
Money = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=8, allow_inf_nan=False)]
ModelName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100, pattern=r"^[\w .:/-]*$")]
# Both GPT-OSS models have a 131,072-token window. Reserve conservatively even for short prompts.
CONTEXT = 131072
BOARD_LIMIT = 2400
EDIT_LIMIT = 8192


class Rate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    input: Money = Field(gt=0)
    output: Money = Field(gt=0)


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["unknown", "free", "paid"] = "unknown"
    limit_usd: Money = Decimal(0)
    rates: dict[Model, Rate] = Field(default_factory=dict)
    image: ModelName = ""
    video: ModelName = ""
    voice: ModelName = ""


class Update(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: int = Field(ge=0)
    preferences: Preferences


class Confirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmed_usd: Money


def key_id(settings):
    if not settings.groq_api_key:
        return None
    return hashlib.sha256(settings.groq_api_key.get_secret_value().encode()).hexdigest()


def read(conn, fingerprint, *, lock=False):
    sql = "SELECT * FROM ai_settings WHERE id" + (" FOR UPDATE" if lock else "")
    row = conn.execute(text(sql)).mappings().one()
    prefs = Preferences.model_validate(row["preferences"])
    if not fingerprint or row["key_id"] != fingerprint:
        prefs.mode = "unknown"
    return row["revision"], prefs


def totals(conn):
    return conn.execute(text("""
        SELECT coalesce(sum(confirmed_usd),0) AS confirmed,
               coalesce(sum(estimated_usd) FILTER (WHERE confirmed_usd IS NULL),0) AS held
        FROM usage_logs
    """)).mappings().one()


def estimate(prefs, model, limit):
    if prefs.mode == "free":
        return Decimal(0)
    rate = prefs.rates.get(model)
    if prefs.mode != "paid" or not rate:
        return None
    return ((CONTEXT * rate.input + limit * rate.output) / 1_000_000).quantize(
        Decimal("0.00000001"), rounding=ROUND_UP)


def reserve(engine, settings, rid, pid, model, operation, limit):
    fingerprint = key_id(settings)
    if not fingerprint:
        raise HTTPException(503, "Chưa cấu hình GROQ_API_KEY trong apps/backend/.env.")
    with database(engine) as conn:
        _, prefs = read(conn, fingerprint, lock=True)
        amount = estimate(prefs, model, limit)
        if amount is None:
            raise HTTPException(409, "Chưa xác nhận gói Groq hoặc đơn giá mô hình. Mở Cài đặt AI.")
        if conn.scalar(text("SELECT 1 FROM usage_logs WHERE id=:rid"), {"rid": rid}):
            raise HTTPException(409, "Yêu cầu này đã được nhận. Kiểm tra lịch sử trước khi gửi lại.")
        if pid and conn.scalar(text("""
            SELECT 1 FROM usage_logs WHERE project_id=:pid AND status='running'
              AND created_at > now() - interval '2 minutes'
        """), {"pid": pid}):
            raise HTTPException(409, "Phim đang có một yêu cầu Groq. Hãy đợi kết quả.")
        spent = totals(conn)
        if amount and spent["held"] + spent["confirmed"] + amount > prefs.limit_usd:
            raise HTTPException(402, "Vượt ngân sách AI. Kiểm tra khoản đang giữ hoặc tiếp tục viết tay.")
        conn.execute(text("""
            INSERT INTO usage_logs(id,project_id,provider,key_id,model,operation,estimated_usd,confirmed_usd)
            VALUES (:rid,:pid,'groq',:key,:model,:op,:cost,:confirmed)
        """), dict(rid=rid, pid=pid, key=fingerprint, model=model, op=operation, cost=amount,
                   confirmed=None if amount else Decimal(0)))


@contextmanager
def metered(engine, settings, rid, pid, model, operation, limit):
    reserve(engine, settings, rid, pid, model, operation, limit)
    receipt = {}
    status = "uncertain"
    try:
        yield receipt
        status = "succeeded"
    except HTTPException as exc:
        if exc.status_code == 429 or receipt.get("received"):
            status = "failed"
        raise
    finally:
        # A timeout or an invalid completion is not evidence of zero cost.
        with database(engine) as conn:
            conn.execute(text("""
                UPDATE usage_logs SET status=:status, finished_at=now(), input_tokens=:input,
                       output_tokens=:output, provider_id=:provider_id WHERE id=:id
            """), dict(status=status, input=receipt.get("input"), output=receipt.get("output"),
                       provider_id=receipt.get("provider_id"), id=rid))


def usage_router(engine, settings):
    router = APIRouter(prefix="/api/v1/settings/ai", tags=["Cài đặt AI"])

    @router.get("")
    def info():
        fingerprint = key_id(settings)
        with database(engine) as conn:
            conn.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"))
            revision, prefs = read(conn, fingerprint)
            spent = totals(conn)
            success = conn.scalar(text("""
                SELECT max(finished_at) FROM usage_logs WHERE key_id=:key AND status='succeeded'
            """), {"key": fingerprint})
            logs = conn.execute(text("""
                SELECT id,model,operation,project_id,status,estimated_usd,confirmed_usd,created_at,
                       input_tokens,output_tokens,provider_id,
                       (confirmed_usd IS NULL AND (status <> 'running' OR
                          created_at < now() - interval '2 minutes')) AS can_confirm
                FROM usage_logs ORDER BY created_at DESC
            """)).mappings().all()
            return dict(revision=revision, preferences=prefs, configured=bool(fingerprint),
                        last_success=success, confirmed=spent["confirmed"], held=spent["held"], logs=logs,
                        quotes={m: {"board": estimate(prefs, m, BOARD_LIMIT), "edit": estimate(prefs, m, EDIT_LIMIT)}
                                for m in Model.__args__})

    @router.put("")
    def update(data: Update):
        fingerprint = key_id(settings)
        with database(engine) as conn:
            revision, _ = read(conn, fingerprint, lock=True)
            if data.revision != revision:
                raise HTTPException(409, "Cài đặt đã thay đổi. Đọc lại cấu hình trước khi lưu.")
            prefs = data.preferences
            if not fingerprint and prefs.mode != "unknown":
                raise HTTPException(409, "Cần cấu hình khóa trước khi chọn gói Groq.")
            if prefs.mode == "paid" and not prefs.rates:
                raise HTTPException(422, "Cần đơn giá đầu vào và đầu ra của ít nhất một mô hình.")
            conn.execute(text("""
                UPDATE ai_settings SET preferences=CAST(:prefs AS jsonb),key_id=:key,revision=revision+1
                WHERE id
            """), {"prefs": prefs.model_dump_json(), "key": fingerprint})
            return {"revision": revision + 1}

    @router.post("/usage/{rid}/confirm")
    def confirm(rid: UUID, data: Confirmation):
        with database(engine) as conn:
            conn.execute(text("SELECT id FROM ai_settings WHERE id FOR UPDATE"))
            changed = conn.execute(text("""
                UPDATE usage_logs SET confirmed_usd=:cost,confirmed_at=now(),
                    status=CASE WHEN status='running' THEN 'uncertain' ELSE status END
                WHERE id=:id AND confirmed_usd IS NULL
                  AND (status <> 'running' OR created_at < now() - interval '2 minutes')
            """), {"id": rid, "cost": data.confirmed_usd})
            if not changed.rowcount:
                raise HTTPException(409, "Không tìm thấy khoản đang chờ đối soát.")
            return {"id": rid, "confirmed_usd": data.confirmed_usd}

    return router
