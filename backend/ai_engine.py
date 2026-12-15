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
    You are an AI Customer Journey Friction & Recovery Analyst for an e-commerce platform.
    Analyze the shopper's session metrics, the product attributes, and historical customer feedback/tickets for this SKU.
    Connect *what* the shopper did with *why* it likely happened, and prescribe a practical recovery action.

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