import ai_engine


def test_fallback_when_client_unavailable(monkeypatch):
    monkeypatch.setattr(ai_engine, "client", None)
    ai_engine.DIAGNOSIS_CACHE.clear()

    result = ai_engine.analyze_journey_friction(
        session_metrics={"sku": "SKU-101", "spec_backtracks": 6, "dwell_seconds": 220},
        product_info={"sku": "SKU-101", "name": "Apex Trail Running Shoes"},
        related_feedback=[{"source": "review", "feedback_text": "Runs one size small."}],
        fallback_friction_type="Spec_Confusion",
        fallback_score=89,
    )

    assert result["used_fallback"] is True
    assert result["target_team"] == "Product"
    assert "SKU-101" in result["root_cause"]


def test_ttl_cache_returns_cached_diagnosis():
    ai_engine.DIAGNOSIS_CACHE.clear()
    sample = {
        "root_cause": "Shoes run small causing size toggles.",
        "confidence_score": 0.91,
        "evidence_summary": "6 size toggles match tight-fit reviews.",
        "target_team": "Product",
        "recommended_action": "Add size-up banner on SKU-101.",
        "assisted_message": "Tip: Most runners size up half a size on this pair!",
        "workflow_trigger": "SHOW_FIT_GUIDE",
        "cache_hit": False,
        "used_fallback": False,
    }
    ai_engine.DIAGNOSIS_CACHE["SKU-101:Spec_Confusion"] = (9999999999.0, sample)

    cached = ai_engine.analyze_journey_friction(
        session_metrics={"sku": "SKU-101"},
        product_info={"sku": "SKU-101"},
        related_feedback=[],
        fallback_friction_type="Spec_Confusion",
        fallback_score=89,
    )

    assert cached["cache_hit"] is True
    assert cached["workflow_trigger"] == "SHOW_FIT_GUIDE"