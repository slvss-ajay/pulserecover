import os
from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, Field

load_dotenv()

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None


class AIDiagnosis(BaseModel):
    root_cause: str = Field(description="Specific 1-2 sentence business root cause connecting session behavior and product feedback")
    confidence_score: float = Field(description="Confidence between 0.0 and 1.0")
    evidence_summary: str = Field(description="Concise summary of the behavioral + review/ticket signals supporting this diagnosis")
    target_team: str = Field(description="Best owner team: Product, Ops & Payments, Logistics, or Support")
    recommended_action: str = Field(description="Concrete action for the internal business team")
    assisted_message: str = Field(description="Personalized, helpful live nudge to show the customer right now")
    workflow_trigger: str = Field(description="Action code e.g. TRIGGER_UPI_FALLBACK, SHOW_FIT_GUIDE, SHOW_ETA_BREAKDOWN")


def analyze_journey_friction(
    session_metrics: dict,
    product_info: dict,
    related_feedback: list[dict],
    fallback_friction_type: str,
    fallback_score: int,
) -> dict:
    # Safe fallback in case API key is missing or Wi-Fi drops during pitch
    fallback_response = {
        "root_cause": f"Detected {fallback_friction_type} on {session_metrics.get('sku')} based on session hesitation and retry patterns.",
        "confidence_score": round(min(0.99, fallback_score / 100.0), 2),
        "evidence_summary": "; ".join([f"{r['source']}: {r['feedback_text']}" for r in related_feedback])
        or "Session friction metrics crossed threshold.",
        "target_team": "Ops & Payments" if fallback_friction_type == "Payment_Failure" else "Product",
        "recommended_action": "Trigger automated recovery workflow and alert owning team.",
        "assisted_message": f"Need quick help completing your order for {session_metrics.get('sku')}? We've unlocked instant assistance for you.",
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
    - Friction Type: {friction_type} (Score: {friction_score}/100)
    - Dwell Seconds: {dwell_seconds}, Spec Toggles: {spec_backtracks}, Pincode Checks: {pincode_checks}, Payment Retries: {payment_retries}
    - Historical Feedback: {feedback_context}
    """

    Product Info: {product_info}
    Session Metrics: {session_metrics}
    Historical Customer Feedback & Tickets for SKU: {related_feedback}
    Initial Heuristic Signal: {fallback_friction_type} (Score: {fallback_score}/100)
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