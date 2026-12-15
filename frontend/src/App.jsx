import React, { useState, useEffect } from "react";

const API_BASE = "https://pulserecover-api.onrender.com";

const CATALOG = [
  { sku: "SKU-101", name: "Apex Trail Running Shoes", category: "Footwear", price: 3499, tag: "Sizing Sensitive" },
  { sku: "SKU-102", name: "PulseFit AMOLED Smartwatch", category: "Wearables", price: 4999, tag: "Dispatch Watch" },
  { sku: "SKU-103", name: "AeroSound ANC Earbuds", category: "Audio", price: 2499, tag: "UPI High-Traffic" },
  { sku: "SKU-104", name: "UrbanFlex Commuter Backpack", category: "Bags", price: 1899, tag: "Zipper & Spec Check" },
  { sku: "SKU-105", name: "HydroPulse Insulated Flask", category: "Fitness", price: 899, tag: "Express Delivery" },
  { sku: "SKU-106", name: "ErgoRest Mesh Office Chair", category: "Furniture", price: 8999, tag: "Assembly & ETA" },
];

export default function App() {
  const [selectedSku, setSelectedSku] = useState("SKU-101");
  const [cart, setCart] = useState([{ ...CATALOG[0], qty: 1 }]);
  const [viewMode, setViewMode] = useState("all"); // "all" | "shopper" | "ops"
  const [loading, setLoading] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [latestResult, setLatestResult] = useState(null);
  const [rescuedMessage, setRescuedMessage] = useState("");
  const [dashboard, setDashboard] = useState({
    metrics: { total_sessions: 0, high_friction_sessions: 0, recovered_carts: 0 },
    recent_sessions: [],
    recovery_actions: [],
  });

  const activeProduct = CATALOG.find((p) => p.sku === selectedSku) || CATALOG[0];

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/dashboard`);
      if (res.ok) {
        const data = await res.json();
        setDashboard(data);
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const addToCart = (item) => {
    setSelectedSku(item.sku);
    setCart((prev) => {
      const exists = prev.find((i) => i.sku === item.sku);
      if (exists) {
        return prev.map((i) => (i.sku === item.sku ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const removeFromCart = (sku) => {
    setCart((prev) => prev.filter((i) => i.sku !== sku));
  };

  const totalItems = cart.reduce((acc, item) => acc + item.qty, 0);
  const totalAmount = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  const triggerFriction = async (scenario) => {
    setLoading(true);
    setRescuedMessage("");
    const targetSku = cart.length > 0 ? cart[cart.length - 1].sku : selectedSku;

    const payloads = {
      spec: {
        user_id: "demo_shopper_01",
        sku: targetSku,
        dwell_seconds: 220,
        spec_backtracks: 6,
        pincode_checks: 0,
        payment_retries: 0,
        payment_error_code: null,
      },
      shipping: {
        user_id: "demo_shopper_02",
        sku: targetSku,
        dwell_seconds: 155,
        spec_backtracks: 0,
        pincode_checks: 5,
        payment_retries: 0,
        payment_error_code: null,
      },
      payment: {
        user_id: "demo_shopper_03",
        sku: targetSku,
        dwell_seconds: 195,
        spec_backtracks: 0,
        pincode_checks: 0,
        payment_retries: 3,
        payment_error_code: "ERR_UPI_TIMEOUT",
      },
    };

    try {
      const res = await fetch(`${API_BASE}/api/events/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloads[scenario]),
      });
      const data = await res.json();
      setLatestResult(data);
      await fetchDashboard();
    } catch (err) {
      alert("Backend is waking up on Render (takes ~30s on first call). Please click again!");
    } finally {
      setLoading(false);
    }
  };

  const acceptRecoveryNudge = async () => {
    const actionId =
      latestResult?.recovery_action?.id ||
      latestResult?.action_id ||
      dashboard.recovery_actions?.[0]?.id;

    if (!actionId) return;
    setRecovering(true);
    try {
      const res = await fetch(`${API_BASE}/api/recovery/${actionId}/accept`, {
        method: "POST",
      });
      if (res.ok) {
        setRescuedMessage("Order Rescued! Customer completed checkout seamlessly.");
        await fetchDashboard();
      }
    } catch (err) {
      console.error("Recovery error:", err);
    } finally {
      setRecovering(false);
    }
  };

  const { total_sessions = 0, high_friction_sessions = 0, recovered_carts = 0 } = dashboard.metrics || {};
  const recoveryRate =
    high_friction_sessions > 0 ? Math.round((recovered_carts / high_friction_sessions) * 100) : 0;

  const teamBadgeStyle = (team) => {
    if (team === "Ops & Payments") return { background: "#fee2e2", color: "#991b1b" };
    if (team === "Logistics") return { background: "#fef3c7", color: "#92400e" };
    return { background: "#dbeafe", color: "#1e40af" };
  };

  const diagnosis = latestResult?.ai_diagnosis || latestResult?.diagnosis || latestResult;

  return (
    <div style={styles.page}>
      {/* Top Navigation & View Switcher */}
      <header style={styles.header}>
        <div>
          <div style={styles.brandRow}>
            <span style={styles.logoDot} />
            <h1 style={styles.title}>PulseRecover AI</h1>
            <span style={styles.livePill}>LIVE CLOUD</span>
          </div>
          <p style={styles.subtitle}>
            Real-Time E-Commerce Journey Friction Detection & Autonomous Cart Recovery
          </p>
        </div>

        <div style={styles.viewSwitcher}>
          {[
            { id: "all", label: "Command Center" },
            { id: "shopper", label: "Shopper View" },
            { id: "ops", label: "Retailer Ops" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              style={{
                ...styles.switchBtn,
                ...(viewMode === tab.id ? styles.switchBtnActive : {}),
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Executive KPI Strip */}
      <section style={styles.kpiGrid}>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>Total Sessions</span>
          <strong style={styles.kpiValue}>{total_sessions}</strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>High-Friction Alerts</span>
          <strong style={{ ...styles.kpiValue, color: "#d97706" }}>{high_friction_sessions}</strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>Carts Recovered</span>
          <strong style={{ ...styles.kpiValue, color: "#059669" }}>{recovered_carts}</strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>Recovery Conversion</span>
          <strong style={{ ...styles.kpiValue, color: "#2563eb" }}>{recoveryRate}%</strong>
        </div>
      </section>

      {/* Main Split Workspace */}
      <main
        style={{
          ...styles.mainGrid,
          gridTemplateColumns: viewMode === "all" ? "1.05fr 1fr" : "1fr",
        }}
      >
        {/* LEFT COLUMN: SHOPPER STOREFRONT & ACTION TRIGGERS */}
        {(viewMode === "all" || viewMode === "shopper") && (
          <section style={styles.panel}>
            <div style={styles.panelHeader}>
              <h2 style={styles.panelTitle}>1. Shopper Storefront & Friction Triggers</h2>
              <span style={styles.badgeNeutral}>
                Cart: {totalItems} {totalItems === 1 ? "item" : "items"} · ₹{totalAmount.toLocaleString("en-IN")}
              </span>
            </div>

            {/* Product Selector */}
            <div style={styles.skuGrid}>
              {CATALOG.map((item) => {
                const isSelected = item.sku === selectedSku;
                return (
                  <div
                    key={item.sku}
                    onClick={() => setSelectedSku(item.sku)}
                    style={{
                      ...styles.skuCard,
                      ...(isSelected ? styles.skuCardActive : {}),
                    }}
                  >
                    <div style={styles.skuTop}>
                      <span style={styles.skuCode}>{item.sku}</span>
                      <span style={styles.skuTag}>{item.tag}</span>
                    </div>
                    <div style={styles.skuName}>{item.name}</div>
                    <div style={styles.skuBottom}>
                      <span style={styles.skuPrice}>₹{item.price.toLocaleString("en-IN")}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart(item);
                        }}
                        style={styles.addBtn}
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Cart Strip */}
            <div style={styles.cartBox}>
              <div style={styles.cartHeader}>
                <strong>Active Cart ({totalItems})</strong>
                <span style={{ color: "#475569", fontSize: 13 }}>
                  Friction tests target: <strong>{cart.length > 0 ? cart[cart.length - 1].sku : selectedSku}</strong>
                </span>
              </div>
              {cart.length === 0 ? (
                <p style={styles.emptyText}>Cart is empty. Add any SKU above to test.</p>
              ) : (
                <div style={styles.cartList}>
                  {cart.map((item) => (
                    <div key={item.sku} style={styles.cartRow}>
                      <span>
                        <strong>{item.name}</strong> ({item.sku}) × {item.qty}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span>₹{(item.price * item.qty).toLocaleString("en-IN")}</span>
                        <button onClick={() => removeFromCart(item.sku)} style={styles.removeBtn}>
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* High-Contrast Action Buttons */}
            <div style={styles.actionBlock}>
              <div style={styles.actionHeading}>Simulate Live Shopper Hesitation</div>
              <div style={styles.triggerGrid}>
                <button
                  disabled={loading}
                  onClick={() => triggerFriction("spec")}
                  style={{ ...styles.triggerBtn, borderLeft: "4px solid #2563eb" }}
                >
                  <span style={styles.triggerTitle}>Toggle Size & Specs 6x</span>
                  <span style={styles.triggerSub}>Triggers Spec / Fit Confusion</span>
                </button>

                <button
                  disabled={loading}
                  onClick={() => triggerFriction("shipping")}
                  style={{ ...styles.triggerBtn, borderLeft: "4px solid #d97706" }}
                >
                  <span style={styles.triggerTitle}>Re-check Delivery Pincode 5x</span>
                  <span style={styles.triggerSub}>Triggers Shipping / ETA Shock</span>
                </button>

                <button
                  disabled={loading}
                  onClick={() => triggerFriction("payment")}
                  style={{ ...styles.triggerBtn, borderLeft: "4px solid #dc2626" }}
                >
                  <span style={styles.triggerTitle}>Retry UPI Payment 3x</span>
                  <span style={styles.triggerSub}>Triggers Gateway Timeout Alert</span>
                </button>
              </div>
              {loading && <div style={styles.loadingBar}>Analyzing session & joining historical SKU feedback...</div>}
            </div>

            {/* Live AI Recovery Nudge Card */}
            {diagnosis?.assisted_message && (
              <div style={styles.nudgeCard}>
                <div style={styles.nudgeHeader}>
                  <span>Live AI Shopper Assistant</span>
                  <span style={styles.nudgeCode}>{diagnosis.workflow_trigger || "INSTANT_HELP"}</span>
                </div>
                <p style={styles.nudgeText}>{diagnosis.assisted_message}</p>
                <div style={styles.nudgeActions}>
                  <button
                    disabled={recovering}
                    onClick={acceptRecoveryNudge}
                    style={styles.acceptBtn}
                  >
                    {recovering ? "Completing Order..." : "Accept Nudge & Complete Purchase"}
                  </button>
                  {rescuedMessage && <span style={styles.rescuedBadge}>{rescuedMessage}</span>}
                </div>
              </div>
            )}
          </section>
        )}

        {/* RIGHT COLUMN: AI AUTOPSY & RETAILER OPS QUEUE */}
        {(viewMode === "all" || viewMode === "ops") && (
          <section style={styles.panel}>
            <div style={styles.panelHeader}>
              <h2 style={styles.panelTitle}>2. AI Root-Cause Autopsy & Team Routing</h2>
              {diagnosis && (
                <span
                  style={{
                    ...styles.speedBadge,
                    background: diagnosis.cache_hit ? "#dcfce7" : "#e0e7ff",
                    color: diagnosis.cache_hit ? "#166534" : "#3730a3",
                  }}
                >
                  {diagnosis.cache_hit
                    ? `Cached (${diagnosis.latency_ms ?? "<1"} ms)`
                    : `Live Gemini (${diagnosis.latency_ms ?? "~800"} ms)`}
                </span>
              )}
            </div>

            {!diagnosis ? (
              <div style={styles.placeholderBox}>
                Click any friction button on the left to watch Gemini correlate live clicks with customer reviews and auto-route a team ticket.
              </div>
            ) : (
              <div style={styles.autopsyCard}>
                <div style={styles.autopsyTop}>
                  <span style={{ ...styles.teamPill, ...teamBadgeStyle(diagnosis.target_team) }}>
                    Owner: {diagnosis.target_team || "Product"}
                  </span>
                  <span style={styles.confText}>
                    Confidence: {Math.round((diagnosis.confidence_score || 0.9) * 100)}%
                  </span>
                </div>

                <div style={styles.autopsyRow}>
                  <span style={styles.fieldLabel}>Root Cause</span>
                  <p style={styles.fieldVal}>{diagnosis.root_cause}</p>
                </div>

                <div style={styles.autopsyRow}>
                  <span style={styles.fieldLabel}>Cross-Silo Evidence</span>
                  <p style={styles.fieldVal}>{diagnosis.evidence_summary}</p>
                </div>

                <div style={styles.autopsyRow}>
                  <span style={styles.fieldLabel}>Recommended Team Action</span>
                  <p style={styles.fieldVal}>{diagnosis.recommended_action}</p>
                </div>
              </div>
            )}

            {/* Routed Action Queue */}
            <div style={{ marginTop: 18 }}>
              <div style={styles.panelHeader}>
                <h3 style={styles.subPanelTitle}>3. Routed Operations Ticket Queue</h3>
                <button onClick={fetchDashboard} style={styles.refreshBtn}>
                  Refresh
                </button>
              </div>

              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>SKU</th>
                      <th style={styles.th}>Team</th>
                      <th style={styles.th}>Workflow</th>
                      <th style={styles.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashboard.recovery_actions || []).slice(0, 6).map((act, idx) => (
                      <tr key={act.id || idx} style={styles.tr}>
                        <td style={styles.td}><strong>{act.sku || "SKU"}</strong></td>
                        <td style={styles.td}>
                          <span style={{ ...styles.teamPill, ...teamBadgeStyle(act.target_team) }}>
                            {act.target_team}
                          </span>
                        </td>
                        <td style={styles.tdCode}>{act.workflow_trigger}</td>
                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.statusPill,
                              background: act.status === "recovered" ? "#dcfce7" : "#fef3c7",
                              color: act.status === "recovered" ? "#166534" : "#92400e",
                            }}
                          >
                            {act.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!dashboard.recovery_actions || dashboard.recovery_actions.length === 0) && (
                      <tr>
                        <td colSpan={4} style={styles.emptyTd}>No tickets routed yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Anonymized Session Audit Log */}
            <div style={{ marginTop: 18 }}>
              <h3 style={styles.subPanelTitle}>4. Live Anonymized Sessions (SHA-256 Zero-PII)</h3>
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>User Hash</th>
                      <th style={styles.th}>SKU</th>
                      <th style={styles.th}>Friction</th>
                      <th style={styles.th}>Risk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashboard.recent_sessions || []).slice(0, 5).map((s, idx) => (
                      <tr key={s.session_id || idx} style={styles.tr}>
                        <td style={styles.tdCode}>{(s.anon_user_hash || "").slice(0, 12)}...</td>
                        <td style={styles.td}>{s.sku}</td>
                        <td style={styles.td}>{s.friction_type}</td>
                        <td style={styles.td}><strong>{s.friction_score}/100</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

const styles = {
  page: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    background: "#f1f5f9",
    color: "#0f172a",
    minHeight: "100vh",
    padding: "20px 24px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18,
  },
  brandRow: { display: "flex", alignItems: "center", gap: 10 },
  logoDot: { width: 12, height: 12, borderRadius: "50%", background: "#2563eb" },
  title: { margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" },
  livePill: {
    background: "#dcfce7",
    color: "#166534",
    fontSize: 11,
    fontWeight: 700,
    padding: "3px 8px",
    borderRadius: 999,
  },
  subtitle: { margin: "4px 0 0", fontSize: 13, color: "#475569" },
  viewSwitcher: {
    display: "flex",
    background: "#e2e8f0",
    padding: 4,
    borderRadius: 10,
    gap: 4,
  },
  switchBtn: {
    border: "none",
    background: "transparent",
    padding: "7px 14px",
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    color: "#475569",
    cursor: "pointer",
  },
  switchBtnActive: {
    background: "#ffffff",
    color: "#0f172a",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
    marginBottom: 18,
  },
  kpiCard: {
    background: "#ffffff",
    padding: "14px 18px",
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  kpiLabel: { fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase" },
  kpiValue: { fontSize: 26, fontWeight: 800, color: "#0f172a" },
  mainGrid: { display: "grid", gap: 18, alignItems: "start" },
  panel: {
    background: "#ffffff",
    borderRadius: 14,
    border: "1px solid #e2e8f0",
    padding: 18,
    boxShadow: "0 1px 3px rgba(15,23,42,0.04)",
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  panelTitle: { margin: 0, fontSize: 16, fontWeight: 700 },
  subPanelTitle: { margin: "0 0 8px", fontSize: 14, fontWeight: 700, color: "#1e293b" },
  badgeNeutral: {
    background: "#f1f5f9",
    color: "#334155",
    padding: "5px 10px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
  },
  skuGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: 10,
    marginBottom: 14,
  },
  skuCard: {
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    padding: 10,
    cursor: "pointer",
    background: "#f8fafc",
    transition: "all 0.15s ease",
  },
  skuCardActive: {
    borderColor: "#2563eb",
    background: "#eff6ff",
    boxShadow: "0 0 0 2px rgba(37,99,235,0.15)",
  },
  skuTop: { display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 },
  skuCode: { fontWeight: 700, color: "#2563eb" },
  skuTag: { color: "#64748b", fontWeight: 500 },
  skuName: { fontSize: 13, fontWeight: 600, marginBottom: 8, color: "#0f172a" },
  skuBottom: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  skuPrice: { fontWeight: 700, fontSize: 13 },
  addBtn: {
    background: "#0f172a",
    color: "#ffffff",
    border: "none",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  cartBox: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  cartHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    fontSize: 13,
  },
  cartList: { display: "flex", flexDirection: "column", gap: 6 },
  cartRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 13,
    background: "#ffffff",
    padding: "6px 10px",
    borderRadius: 6,
    border: "1px solid #e2e8f0",
  },
  removeBtn: {
    background: "transparent",
    border: "1px solid #cbd5e1",
    borderRadius: 5,
    padding: "2px 8px",
    fontSize: 11,
    cursor: "pointer",
    color: "#64748b",
  },
  emptyText: { margin: 0, fontSize: 12, color: "#64748b" },
  actionBlock: { marginBottom: 14 },
  actionHeading: { fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 8, textTransform: "uppercase" },
  triggerGrid: { display: "grid", gridTemplateColumns: "1fr", gap: 8 },
  triggerBtn: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    background: "#ffffff",
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    textAlign: "left",
  },
  triggerTitle: { fontSize: 14, fontWeight: 700, color: "#0f172a" },
  triggerSub: { fontSize: 12, color: "#64748b", marginTop: 2 },
  loadingBar: {
    marginTop: 8,
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "8px 12px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
  },
  nudgeCard: {
    background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
    border: "1px solid #93c5fd",
    borderRadius: 12,
    padding: 14,
  },
  nudgeHeader: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 12,
    fontWeight: 700,
    color: "#1e40af",
    marginBottom: 6,
  },
  nudgeCode: { background: "#ffffff", padding: "2px 8px", borderRadius: 6, fontFamily: "monospace" },
  nudgeText: { margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "#0f172a", lineHeight: 1.45 },
  nudgeActions: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
  acceptBtn: {
    background: "#059669",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    padding: "10px 16px",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
  rescuedBadge: {
    background: "#dcfce7",
    color: "#166534",
    padding: "6px 10px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 700,
  },
  speedBadge: { padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  placeholderBox: {
    background: "#f8fafc",
    border: "1px dashed #cbd5e1",
    borderRadius: 10,
    padding: 20,
    textAlign: "center",
    color: "#64748b",
    fontSize: 13,
  },
  autopsyCard: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 14,
  },
  autopsyTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  teamPill: {
    padding: "3px 10px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
  },
  confText: { fontSize: 12, fontWeight: 600, color: "#475569" },
  autopsyRow: { marginBottom: 10 },
  fieldLabel: { fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#64748b" },
  fieldVal: { margin: "3px 0 0", fontSize: 13, color: "#0f172a", lineHeight: 1.45 },
  refreshBtn: {
    background: "#f1f5f9",
    border: "1px solid #cbd5e1",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  tableWrap: { overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 8 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: {
    textAlign: "left",
    padding: "8px 10px",
    background: "#f8fafc",
    borderBottom: "1px solid #e2e8f0",
    color: "#475569",
    fontWeight: 700,
  },
  tr: { borderBottom: "1px solid #f1f5f9" },
  td: { padding: "8px 10px" },
  tdCode: { padding: "8px 10px", fontFamily: "monospace", fontSize: 11, color: "#334155" },
  statusPill: { padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  emptyTd: { padding: 12, textAlign: "center", color: "#64748b" },
};