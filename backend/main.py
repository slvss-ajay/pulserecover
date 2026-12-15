import hashlib
import os
from typing import Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import Client, create_client

from ai_engine import analyze_journey_friction

load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY in .env")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

app = FastAPI(title="PulseRecover Backend API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class EventIn(BaseModel):
    raw_user_id: str = "demo_user_01"
    sku: str = "SKU-101"
    funnel_stage: str = "browse"
    dwell_seconds: int = 30
    spec_backtracks: int = 0
    pincode_checks: int = 0
    payment_retries: int = 0
    payment_error_code: Optional[str] = None


def anonymize_id(raw_id: str) -> str:
    return hashlib.sha256(raw_id.encode("utf-8")).hexdigest()[:16]


def score_friction(
    dwell_seconds: int,
    spec_backtracks: int,
    pincode_checks: int,
    payment_retries: int,
    payment_error_code: Optional[str],
) -> tuple[int, str]:
    score = 10
    friction_type = "None"

    if payment_retries >= 2 or payment_error_code is not None:
        score = min(98, 78 + payment_retries * 5)
        friction_type = "Payment_Failure"
    elif spec_backtracks >= 4:
        score = min(92, 65 + spec_backtracks * 4)
        friction_type = "Spec_Confusion"
    elif pincode_checks >= 3:
        score = min(88, 62 + pincode_checks * 4)
        friction_type = "Shipping_Shock"
    elif dwell_seconds > 180:
        score = 65
        friction_type = "Hesitation_Loop"

    return score, friction_type


@app.get("/")
def root():
    return {"status": "running", "service": "PulseRecover Backend API"}


@app.get("/api/sessions")
def get_sessions(limit: int = 25):
    try:
        res = (
            supabase.table("customer_sessions")
            .select("*")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return {"count": len(res.data), "sessions": res.data}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/summary")
def get_summary():
    try:
        sessions = (supabase.table("customer_sessions").select("*").execute()).data or []
        feedback = (supabase.table("customer_feedback").select("*").execute()).data or []
        recoveries = (supabase.table("recovery_actions").select("*").execute()).data or []

        high_friction = [s for s in sessions if (s.get("friction_score") or 0) >= 70]
        recovered_count = len([r for r in recoveries if r.get("status") == "recovered"])

        by_type = {}
        for s in sessions:
            ftype = s.get("friction_type") or "None"
            by_type[ftype] = by_type.get(ftype, 0) + 1

        return {
            "total_sessions": len(sessions),
            "high_friction_sessions": len(high_friction),
            "recovered_sessions": recovered_count,
            "total_feedback_items": len(feedback),
            "friction_breakdown": by_type,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/events/ingest")
def ingest_event(payload: EventIn):
    try:
        score, ftype = score_friction(
            dwell_seconds=payload.dwell_seconds,
            spec_backtracks=payload.spec_backtracks,
            pincode_checks=payload.pincode_checks,
            payment_retries=payload.payment_retries,
            payment_error_code=payload.payment_error_code,
        )

        prod_res = supabase.table("products").select("*").eq("sku", payload.sku).limit(1).execute()
        product_info = prod_res.data[0] if prod_res.data else {"sku": payload.sku}

        fb_res = (
            supabase.table("customer_feedback")
            .select("source, feedback_text, detected_theme")
            .eq("sku", payload.sku)
            .limit(4)
            .execute()
        )
        related_feedback = fb_res.data or []

        session_row = {
            "anon_user_hash": anonymize_id(payload.raw_user_id),
            "sku": payload.sku,
            "funnel_stage": payload.funnel_stage,
            "dwell_seconds": payload.dwell_seconds,
            "spec_backtracks": payload.spec_backtracks,
            "pincode_checks": payload.pincode_checks,
            "payment_retries": payload.payment_retries,
            "payment_error_code": payload.payment_error_code,
            "friction_score": score,
            "friction_type": ftype,
        }

        inserted = supabase.table("customer_sessions").insert(session_row).execute()
        created_session = inserted.data[0] if inserted.data else session_row

        ai_diagnosis = analyze_journey_friction(
            session_metrics=session_row,
            product_info=product_info,
            related_feedback=related_feedback,
            fallback_friction_type=ftype,
            fallback_score=score,
        )

        recovery_record = None
        if score >= 70:
            rec_payload = {
                "session_id": created_session.get("session_id"),
                "root_cause": ai_diagnosis["root_cause"],
                "confidence_score": ai_diagnosis["confidence_score"],
                "evidence_summary": ai_diagnosis["evidence_summary"],
                "target_team": ai_diagnosis["target_team"],
                "recommended_action": ai_diagnosis["recommended_action"],
                "assisted_message": ai_diagnosis["assisted_message"],
                "workflow_payload": {
                    "sku": payload.sku,
                    "friction_type": ftype,
                    "friction_score": score,
                    "trigger": ai_diagnosis["workflow_trigger"],
                },
                "status": "triggered",
            }
            rec_res = supabase.table("recovery_actions").insert(rec_payload).execute()
            recovery_record = rec_res.data[0] if rec_res.data else rec_payload

        return {
            "session": created_session,
            "friction_score": score,
            "friction_type": ftype,
            "recovery": ai_diagnosis,
            "saved_recovery_action": recovery_record,
            "related_feedback": related_feedback,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

@app.get("/api/recoveries")
def get_recoveries(limit: int = 15):
    try:
        res = (
            supabase.table("recovery_actions")
            .select("*")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return {"count": len(res.data), "recoveries": res.data}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

@app.post("/api/recovery/{action_id}/accept")
def accept_recovery(action_id: str):
    try:
        res = (
            supabase.table("recovery_actions")
            .update({"status": "recovered"})
            .eq("id", action_id)
            .execute()
        )
        if not res.data:
            raise HTTPException(status_code=404, detail="Recovery action not found")
        return {"status": "recovered", "recovery_action": res.data[0]}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))