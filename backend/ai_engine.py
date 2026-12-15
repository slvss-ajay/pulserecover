import os
from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, Field

load_dotenv()

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None


class AIDiagnosis(BaseModel):
    root_cause: str = Field(description="Max 1 short sentence under 18 words stating the exact problem clearly")
    confidence_score: float = Field(description="Confidence between 0.0 and 1.0")
    evidence_summary: str = Field(description="Max 1 short sentence combining live click behavior and past review/ticket")
    target_team: str = Field(description="Choose ONLY one of: Product, Logistics, or Ops & Payments")
    recommended_action: str = Field(description="Max 1 short action sentence for the internal team")
    assisted_message: str = Field(description="Max 1 friendly, helpful sentence shown to the shopper with no jargon")
    workflow_trigger: str = Field(description="Short uppercase code like SHOW_FIT_GUIDE, SHOW_ETA_BREAKDOWN, or RETRY_UPI_EXPRESS")


def analyze_journey_friction(
    session_metrics: dict,
    product_info: dict,
    related_feedback: list[dict],
    fallback_friction_type: str,
    fallback_score: int,
) -> dict:
    sku = session_metrics.get("sku") or product_info.get("sku") or "UNKNOWN"
    product_name = product_info.get("name") or sku
    feedback_text = (
        "; ".join([f"{r.get('source', 'feedback')}: {r.get('feedback_text', '')}" for r in related_feedback])
        or "No prior customer feedback logged for this SKU."
    )

    fallback_response = {
        "root_cause": f"Detected {fallback_friction_type} on {sku} from session hesitation and retry patterns.",
        "confidence_score": round(min(0.99, fallback_score / 100.0), 2),
        "evidence_summary": feedback_text,
        "target_team": "Ops & Payments" if fallback_friction_type == "Payment_Failure" else "Product",
        "recommended_action": "Trigger automated recovery workflow and alert owning team.",
        "assisted_message": f"Need quick help completing your order for {sku}? Instant assistance is ready.",
        "workflow_trigger": f"AUTO_{fallback_friction_type.upper()}",
    }

    if not client:
        return fallback_response

    prompt = f"""
    Analyze this e-commerce session and write short, plain-English output for a live demo.

    STRICT STYLE RULES:
    - root_cause: Max 1 short sentence (under 18 words). State the exact problem clearly.
    - evidence_summary: Max 1 short sentence combining the live click behavior + past review/ticket.
    - recommended_action: Max 1 short action sentence for the internal team.
    - assisted_message: Max 1 friendly, helpful sentence shown to the shopper (no jargon).
    - target_team: Choose ONLY one of: "Product", "Logistics", or "Ops & Payments".
    - workflow_trigger: Short uppercase code like "SHOW_FIT_GUIDE", "SHOW_ETA_BREAKDOWN", or "RETRY_UPI_EXPRESS".

    Session Data:
    - SKU: {sku} ({product_name})
    - Product Info: {product_info}
    - Initial Friction Type: {fallback_friction_type} (Score: {fallback_score}/100)
    - Session Metrics: {session_metrics}
    - Historical Feedback & Tickets: {feedback_text}
    """

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config={
                "response_mime_type": "application/json",
                "response_schema": AIDiagnosis,
            },
        )
        parsed = AIDiagnosis.model_validate_json(response.text)
        return parsed.model_dump()
    except Exception as exc:
        print(f"Gemini fallback triggered: {exc}")
        return fallback_response