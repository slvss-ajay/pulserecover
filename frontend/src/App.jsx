import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

const CATALOG = [
  { sku: "SKU-101", name: "Apex Trail Running Shoes", price: 2499, tag: "Missing Size Chart" },
  { sku: "SKU-102", name: "PulseFit AMOLED Smartwatch", price: 3999, tag: "6-Day Dispatch" },
  { sku: "SKU-103", name: "AeroWeave Everyday Backpack", price: 1499, tag: "UPI Checkout" },
  { sku: "SKU-104", name: "SoundPulse ANC Wireless Earbuds", price: 1999, tag: "Fit & Charging" },
  { sku: "SKU-105", name: "KeyCraft Mechanical Keyboard", price: 3499, tag: "Dispatch ETA" },
  { sku: "SKU-106", name: "ErgoLift Aluminum Laptop Stand", price: 1299, tag: "Checkout Flow" },
];

export default function App() {
  const [summary, setSummary] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [recoveries, setRecoveries] = useState([]);
  const [selectedSku, setSelectedSku] = useState("SKU-101");
  const [cart, setCart] = useState([
    { ...CATALOG[0], qty: 1 },
  ]);
  const [analysis, setAnalysis] = useState(null);
  const [recovered, setRecovered] = useState(false);
  const [loading, setLoading] = useState(false);

  async function refreshAllData() {
    try {
      const [sumRes, sesRes, recRes] = await Promise.all([
        fetch(`${API_BASE}/api/summary`),
        fetch(`${API_BASE}/api/sessions?limit=8`),
        fetch(`${API_BASE}/api/recoveries?limit=8`),
      ]);
      const [sumData, sesData, recData] = await Promise.all([
        sumRes.json(),
        sesRes.json(),
        recRes.json(),
      ]);
      setSummary(sumData);
      setSessions(sesData.sessions || []);
      setRecoveries(recData.recoveries || []);
    } catch (e) {
      console.error("Failed to refresh dashboard data:", e);
    }
  }

  function addToCart(product) {
    setSelectedSku(product.sku);
    setAnalysis(null);
    setRecovered(false);
    setCart((prev) => {
      const existing = prev.find((item) => item.sku === product.sku);
      if (existing) {
        return prev.map((item) =>
          item.sku === product.sku ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
  }

  function removeFromCart(sku) {
    setCart((prev) => prev.filter((item) => item.sku !== sku));
  }

  async function simulateBehavior(preset) {
    setLoading(true);
    setRecovered(false);
    const activeSku = cart[0]?.sku || selectedSku;
    try {
      const res = await fetch(`${API_BASE}/api/events/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...preset, sku: activeSku }),
      });
      const data = await res.json();
      setAnalysis(data);
      await refreshAllData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleAcceptRecovery() {
    const actionId = analysis?.saved_recovery_action?.id;
    if (!actionId) return;
    try {
      await fetch(`${API_BASE}/api/recovery/${actionId}/accept`, { method: "POST" });
      setRecovered(true);
      await refreshAllData();
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    refreshAllData();
  }, []);

  const currentProduct = CATALOG.find((p) => p.sku === selectedSku) || CATALOG[0];
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", fontFamily: "system-ui, sans-serif", padding: "1.5rem" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", borderBottom: "1px solid #1e293b", paddingBottom: "1rem", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.6rem", color: "#38bdf8" }}>PulseRecover AI</h1>
            <p style={{ margin: "0.25rem 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
              Customer Journey Friction Autopsy & Real-Time Recovery Simulator
            </p>
          </div>
          {summary && (
            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
              <div style={{ background: "#1e293b", padding: "0.6rem 1rem", borderRadius: "8px" }}>
                <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Total Sessions</div>
                <strong style={{ fontSize: "1.3rem" }}>{summary.total_sessions}</strong>
              </div>
              <div style={{ background: "#1e293b", padding: "0.6rem 1rem", borderRadius: "8px" }}>
                <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>High Friction</div>
                <strong style={{ fontSize: "1.3rem", color: "#f87171" }}>{summary.high_friction_sessions}</strong>
              </div>
              <div style={{ background: "#1e293b", padding: "0.6rem 1rem", borderRadius: "8px" }}>
                <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Carts Recovered</div>
                <strong style={{ fontSize: "1.3rem", color: "#4ade80" }}>{summary.recovered_sessions ?? 0}</strong>
              </div>
            </div>
          )}
        </div>

        {/* Split Screen: Left Storefront & Cart | Right AI Command Console */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: "1.5rem" }}>
          {/* LEFT PANE: STOREFRONT & CART SANDBOX */}
          <div style={{ background: "#1e293b", borderRadius: "12px", padding: "1.5rem", border: "1px solid #334155" }}>
            <div style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "#38bdf8", marginBottom: "0.75rem" }}>
              1. Live Shopper Storefront & Cart Sandbox
            </div>

            <label style={{ display: "block", fontSize: "0.85rem", color: "#cbd5e1", marginBottom: "0.4rem" }}>
              Browse Catalog & Add Items to Cart:
            </label>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
              <select
                value={selectedSku}
                onChange={(e) => {
                  setSelectedSku(e.target.value);
                  setAnalysis(null);
                  setRecovered(false);
                }}
                style={{ flex: 1, padding: "0.6rem", borderRadius: "8px", background: "#0f172a", color: "#fff", border: "1px solid #475569" }}
              >
                {CATALOG.map((item) => (
                  <option key={item.sku} value={item.sku}>
                    {item.sku} — {item.name} (₹{item.price.toLocaleString("en-IN")})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => addToCart(currentProduct)}
                style={{ padding: "0.6rem 0.9rem", borderRadius: "8px", border: "none", background: "#22c55e", color: "#0f172a", fontWeight: "700", cursor: "pointer", whiteSpace: "nowrap" }}
              >
                + Add to Cart
              </button>
            </div>

            {/* Active Cart Box */}
            <div style={{ background: "#0f172a", padding: "1rem", borderRadius: "10px", marginBottom: "1rem", border: "1px solid #334155" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <strong style={{ fontSize: "0.95rem" }}>Shopping Cart ({cartCount} {cartCount === 1 ? "item" : "items"})</strong>
                <span style={{ color: "#38bdf8", fontWeight: "bold" }}>₹{cartTotal.toLocaleString("en-IN")}</span>
              </div>

              {cart.length === 0 ? (
                <div style={{ color: "#94a3b8", fontSize: "0.85rem" }}>Your cart is empty. Add an item above.</div>
              ) : (
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {cart.map((item) => (
                    <div key={item.sku} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.85rem", background: "#1e293b", padding: "0.45rem 0.65rem", borderRadius: "6px" }}>
                      <div>
                        <strong>{item.name}</strong> <span style={{ color: "#94a3b8" }}>× {item.qty}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                        <span>₹{(item.price * item.qty).toLocaleString("en-IN")}</span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.sku)}
                          style={{ background: "transparent", border: "1px solid #475569", color: "#f87171", borderRadius: "4px", padding: "0.1rem 0.4rem", cursor: "pointer", fontSize: "0.75rem" }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ fontSize: "0.85rem", color: "#94a3b8", marginBottom: "0.6rem" }}>
              Simulate shopper friction on lead cart item ({cart[0]?.sku || currentProduct.sku}):
            </div>
            <div style={{ display: "grid", gap: "0.6rem" }}>
              <button
                disabled={loading}
                onClick={() =>
                  simulateBehavior({
                    raw_user_id: "live_judge_shopper",
                    funnel_stage: "browse",
                    dwell_seconds: 220,
                    spec_backtracks: 6,
                    pincode_checks: 1,
                    payment_retries: 0,
                    payment_error_code: null,
                  })
                }
                style={{ padding: "0.75rem", borderRadius: "8px", border: "none", background: "#3b82f6", color: "#fff", fontWeight: "600", cursor: "pointer" }}
              >
                Toggle Size & Specs 6x (Spec Confusion)
              </button>

              <button
                disabled={loading}
                onClick={() =>
                  simulateBehavior({
                    raw_user_id: "live_judge_shopper",
                    funnel_stage: "cart",
                    dwell_seconds: 155,
                    spec_backtracks: 1,
                    pincode_checks: 5,
                    payment_retries: 0,
                    payment_error_code: null,
                  })
                }
                style={{ padding: "0.75rem", borderRadius: "8px", border: "none", background: "#f59e0b", color: "#0f172a", fontWeight: "600", cursor: "pointer" }}
              >
                Re-check Delivery Pincode 5x (Shipping Shock)
              </button>

              <button
                disabled={loading}
                onClick={() =>
                  simulateBehavior({
                    raw_user_id: "live_judge_shopper",
                    funnel_stage: "payment",
                    dwell_seconds: 195,
                    spec_backtracks: 0,
                    pincode_checks: 1,
                    payment_retries: 3,
                    payment_error_code: "ERR_UPI_TIMEOUT",
                  })
                }
                style={{ padding: "0.75rem", borderRadius: "8px", border: "none", background: "#ef4444", color: "#fff", fontWeight: "600", cursor: "pointer" }}
              >
                Retry UPI Payment 3x (Gateway Timeout)
              </button>
            </div>

            {/* LIVE RECOVERY INTERVENTION POPOVER ON STOREFRONT */}
            {analysis?.recovery?.assisted_message && (
              <div style={{ marginTop: "1.25rem", padding: "1rem", borderRadius: "10px", background: recovered ? "#064e3b" : "#1d4ed8", border: "1px solid #60a5fa" }}>
                <div style={{ fontSize: "0.75rem", fontWeight: "bold", textTransform: "uppercase", marginBottom: "0.3rem" }}>
                  {recovered ? "Cart Rescued!" : "Live AI Recovery Nudge Deployed"}
                </div>
                <p style={{ margin: "0 0 0.75rem", fontSize: "0.95rem" }}>{analysis.recovery.assisted_message}</p>
                {!recovered && analysis?.saved_recovery_action?.id && (
                  <button
                    onClick={handleAcceptRecovery}
                    style={{ padding: "0.5rem 1rem", borderRadius: "6px", border: "none", background: "#4ade80", color: "#0f172a", fontWeight: "bold", cursor: "pointer" }}
                  >
                    Accept Nudge & Complete Purchase
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PANE: AI AUTOPSY & RECOVERY CONSOLE */}
          <div style={{ background: "#1e293b", borderRadius: "12px", padding: "1.5rem", border: "1px solid #334155" }}>
            <div style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "#a78bfa", marginBottom: "0.75rem" }}>
              2. AI Journey Autopsy & Workflow Trigger Console
            </div>

            {loading && <p style={{ color: "#38bdf8" }}>Running Gemini root-cause synthesis across clickstream & reviews...</p>}

            {!loading && !analysis && (
              <div style={{ padding: "2rem", textAlign: "center", color: "#94a3b8", border: "1px dashed #475569", borderRadius: "10px" }}>
                Add items to your cart and trigger a shopper behavior on the left to inspect live friction scoring, cross-silo evidence, and AI recovery actions.
              </div>
            )}

            {!loading && analysis && (
              <div style={{ display: "grid", gap: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0f172a", padding: "0.9rem 1rem", borderRadius: "8px" }}>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Detected Friction</div>
                    <strong style={{ fontSize: "1.1rem", color: "#f87171" }}>{analysis.friction_type}</strong>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Risk Score</div>
                    <strong style={{ fontSize: "1.1rem", color: "#fbbf24" }}>{analysis.friction_score} / 100</strong>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Owner Team</div>
                    <strong style={{ fontSize: "1.1rem", color: "#38bdf8" }}>{analysis.recovery?.target_team}</strong>
                  </div>
                </div>

                <div style={{ background: "#0f172a", padding: "1rem", borderRadius: "8px" }}>
                  <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.25rem" }}>AI Root-Cause Diagnosis</div>
                  <p style={{ margin: 0, lineHeight: 1.5 }}>{analysis.recovery?.root_cause}</p>
                </div>

                <div style={{ background: "#0f172a", padding: "1rem", borderRadius: "8px" }}>
                  <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.25rem" }}>Cross-Silo Evidence (Clickstream + Reviews/Tickets)</div>
                  <p style={{ margin: 0, fontSize: "0.9rem", color: "#cbd5e1", lineHeight: 1.5 }}>{analysis.recovery?.evidence_summary}</p>
                </div>

                <div style={{ background: "#0f172a", padding: "1rem", borderRadius: "8px" }}>
                  <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.25rem" }}>Recommended Team Action & Workflow Trigger</div>
                  <p style={{ margin: "0 0 0.5rem", fontWeight: "600", color: "#4ade80" }}>{analysis.recovery?.recommended_action}</p>
                  <code style={{ fontSize: "0.8rem", color: "#a78bfa" }}>
                    WEBHOOK: {analysis.recovery?.workflow_trigger} | STATUS: {recovered ? "RECOVERED" : "TRIGGERED"}
                  </code>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM SECTION: TEAM ACTION QUEUE + RECENT SESSIONS */}
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "1.5rem", marginTop: "1.5rem" }}>
          {/* Team Action Queue */}
          <div style={{ background: "#1e293b", borderRadius: "12px", padding: "1.25rem", border: "1px solid #334155" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem", color: "#4ade80" }}>
              3. Routed Team Action Queue (Supabase `recovery_actions`)
            </h3>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #334155", color: "#94a3b8", textAlign: "left" }}>
                    <th style={{ padding: "0.5rem" }}>Owner Team</th>
                    <th style={{ padding: "0.5rem" }}>Root Cause</th>
                    <th style={{ padding: "0.5rem" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recoveries.map((rec) => (
                    <tr key={rec.id} style={{ borderBottom: "1px solid #1e293b" }}>
                      <td style={{ padding: "0.5rem", fontWeight: "600", color: "#38bdf8", whiteSpace: "nowrap" }}>
                        {rec.target_team}
                      </td>
                      <td style={{ padding: "0.5rem", color: "#e2e8f0" }}>{rec.root_cause}</td>
                      <td style={{ padding: "0.5rem", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            padding: "0.2rem 0.5rem",
                            borderRadius: "999px",
                            fontSize: "0.75rem",
                            fontWeight: "bold",
                            background: rec.status === "recovered" ? "#065f46" : "#7c2d12",
                            color: rec.status === "recovered" ? "#6ee7b7" : "#fdba74",
                          }}
                        >
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recoveries.length === 0 && (
                    <tr>
                      <td colSpan="3" style={{ padding: "0.75rem", color: "#94a3b8" }}>
                        No recovery actions yet. Trigger a high-friction event above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Anonymized Sessions */}
          <div style={{ background: "#1e293b", borderRadius: "12px", padding: "1.25rem", border: "1px solid #334155" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem", color: "#fbbf24" }}>
              4. Live Anonymized Sessions (`customer_sessions`)
            </h3>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #334155", color: "#94a3b8", textAlign: "left" }}>
                    <th style={{ padding: "0.5rem" }}>Anon Hash</th>
                    <th style={{ padding: "0.5rem" }}>SKU</th>
                    <th style={{ padding: "0.5rem" }}>Type</th>
                    <th style={{ padding: "0.5rem" }}>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.session_id} style={{ borderBottom: "1px solid #1e293b" }}>
                      <td style={{ padding: "0.5rem", fontFamily: "monospace", color: "#94a3b8" }}>
                        {(s.anon_user_hash || "").slice(0, 8)}...
                      </td>
                      <td style={{ padding: "0.5rem" }}>{s.sku}</td>
                      <td style={{ padding: "0.5rem", color: "#f87171" }}>{s.friction_type}</td>
                      <td style={{ padding: "0.5rem", fontWeight: "bold" }}>{s.friction_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}