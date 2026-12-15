import React, { useState, useEffect } from "react";

const API_BASE = "https://pulserecover.onrender.com";

const CATALOG = [
  { sku: "SKU-101", name: "Apex Trail Running Shoes", category: "Footwear", price: 3499, tag: "Sizing Sensitive" },
  { sku: "SKU-102", name: "PulseFit AMOLED Smartwatch", category: "Tech", price: 4999, tag: "Dispatch Watch" },
  { sku: "SKU-103", name: "AeroSound ANC Earbuds", category: "Tech", price: 2499, tag: "UPI High-Traffic" },
  { sku: "SKU-104", name: "UrbanFlex Commuter Backpack", category: "Lifestyle", price: 1899, tag: "Spec Check" },
  { sku: "SKU-105", name: "HydroPulse Insulated Flask", category: "Fitness", price: 899, tag: "Express Delivery" },
  { sku: "SKU-106", name: "ErgoRest Mesh Office Chair", category: "Home", price: 8999, tag: "Assembly & ETA" },
  { sku: "SKU-107", name: "VoltCharge 65W GaN Adapter", category: "Tech", price: 1699, tag: "Voltage & Pin Check" },
  { sku: "SKU-108", name: "CloudStep Recovery Slides", category: "Footwear", price: 1299, tag: "Fit & Width" },
  { sku: "SKU-109", name: "PureBrew Pour-Over Kettle", category: "Home", price: 2799, tag: "COD / Delivery ETA" },
  { sku: "SKU-110", name: "FlexCore Resistance Kit", category: "Fitness", price: 1499, tag: "Bundle Options" },
  { sku: "SKU-111", name: "Nomad HardShell Cabin Bag", category: "Lifestyle", price: 4299, tag: "Cabin Size Rule" },
  { sku: "SKU-112", name: "Lumina Desk Task Lamp", category: "Home", price: 2199, tag: "Color Temp Specs" },
];

const CATEGORIES = ["All", "Tech", "Footwear", "Lifestyle", "Fitness", "Home"];

const SHOPPER_PROFILES = [
  { id: "shopper_riya_01", label: "Riya (Fit & Size Buyer)", channel: "Mobile App" },
  { id: "shopper_arjun_02", label: "Arjun (PIN & ETA Checker)", channel: "Web Browser" },
  { id: "shopper_meera_03", label: "Meera (UPI Checkout)", channel: "Mobile Web" },
  { id: "shopper_kabir_04", label: "Kabir (Repeat Cart)", channel: "Desktop" },
];

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSku, setSelectedSku] = useState("SKU-101");
  const [selectedUserId, setSelectedUserId] = useState(SHOPPER_PROFILES[0].id);
  const [cart, setCart] = useState([{ ...CATALOG[0], qty: 1 }]);
  const [viewMode, setViewMode] = useState("all");
  const [loading, setLoading] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [latestResult, setLatestResult] = useState(null);
  const [rescuedMessage, setRescuedMessage] = useState("");
  const [summary, setSummary] = useState({
    total_sessions: 0,
    high_friction_sessions: 0,
    recovered_sessions: 0,
    total_feedback_items: 0,
    friction_breakdown: {},
  });
  const [sessions, setSessions] = useState([]);
  const [recoveries, setRecoveries] = useState([]);

  const t = darkMode ? themes.dark : themes.light;

  const filteredCatalog =
    selectedCategory === "All"
      ? CATALOG
      : CATALOG.filter((item) => item.category === selectedCategory);

  const fetchDashboard = async () => {
    try {
      const [sumRes, sesRes, recRes] = await Promise.all([
        fetch(`${API_BASE}/api/summary`),
        fetch(`${API_BASE}/api/sessions?limit=25`),
        fetch(`${API_BASE}/api/recoveries?limit=15`),
      ]);

      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setSummary(sumData);
      }

      if (sesRes.ok) {
        const sesData = await sesRes.json();
        const rows = Array.isArray(sesData) ? sesData : sesData.sessions || [];
        setSessions(rows);
      }

      if (recRes.ok) {
        const recData = await recRes.json();
        const rows = Array.isArray(recData) ? recData : recData.recoveries || [];
        setRecoveries(rows);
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
        raw_user_id: selectedUserId,
        sku: targetSku,
        funnel_stage: "product_detail",
        dwell_seconds: 220,
        spec_backtracks: 6,
        pincode_checks: 0,
        payment_retries: 0,
        payment_error_code: null,
      },
      shipping: {
        raw_user_id: selectedUserId,
        sku: targetSku,
        funnel_stage: "cart",
        dwell_seconds: 155,
        spec_backtracks: 0,
        pincode_checks: 5,
        payment_retries: 0,
        payment_error_code: null,
      },
      payment: {
        raw_user_id: selectedUserId,
        sku: targetSku,
        funnel_stage: "checkout",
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
      if (!res.ok) {
        throw new Error(data.detail || "Ingest failed");
      }
      setLatestResult(data);
      await fetchDashboard();
    } catch (err) {
      alert(err.message || "Backend is waking up on Render (takes ~30s on first call). Please click again!");
    } finally {
      setLoading(false);
    }
  };

  const acceptRecoveryNudge = async () => {
    const actionId =
      latestResult?.saved_recovery_action?.id ||
      latestResult?.saved_recovery_action?.action_id ||
      recoveries?.[0]?.id;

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

  const totalSessions = summary.total_sessions ?? sessions.length ?? 0;
  const highFrictionSessions = summary.high_friction_sessions ?? 0;
  const recoveredCarts = summary.recovered_sessions ?? 0;
  const recoveryRate =
    highFrictionSessions > 0 ? Math.round((recoveredCarts / highFrictionSessions) * 100) : 0;

  const teamBadgeStyle = (team) => {
    if (team === "Ops & Payments") return { background: "#fee2e2", color: "#991b1b" };
    if (team === "Logistics") return { background: "#fef3c7", color: "#92400e" };
    return { background: "#dbeafe", color: "#1e40af" };
  };

  const diagnosis = latestResult?.recovery || null;
  const relatedFeedback = latestResult?.related_feedback || [];
  const activeProfile =
    SHOPPER_PROFILES.find((p) => p.id === selectedUserId) || SHOPPER_PROFILES[0];

  return (
    <div style={{ ...styles.page, background: t.pageBg, color: t.text }}>
      <header style={styles.header}>
        <div>
          <div style={styles.brandRow}>
            <span style={styles.logoDot} />
            <h1 style={styles.title}>PulseRecover AI</h1>
            <span style={styles.livePill}>LIVE CLOUD</span>
          </div>
          <p style={{ ...styles.subtitle, color: t.muted }}>
            Real-Time E-Commerce Journey Friction Detection & Autonomous Cart Recovery
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={() => setDarkMode((prev) => !prev)}
            style={{
              ...styles.themeBtn,
              background: t.cardBg,
              color: t.text,
              borderColor: t.border,
            }}
          >
            {darkMode ? "Light Mode" : "Dark Mode"}
          </button>

          <div style={{ ...styles.viewSwitcher, background: t.switcherBg }}>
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
                  color: viewMode === tab.id ? t.text : t.muted,
                  background: viewMode === tab.id ? t.cardBg : "transparent",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section style={styles.kpiGrid}>
        <div style={{ ...styles.kpiCard, background: t.cardBg, borderColor: t.border }}>
          <span style={{ ...styles.kpiLabel, color: t.muted }}>Total Sessions</span>
          <strong style={{ ...styles.kpiValue, color: t.text }}>{totalSessions}</strong>
        </div>
        <div style={{ ...styles.kpiCard, background: t.cardBg, borderColor: t.border }}>
          <span style={{ ...styles.kpiLabel, color: t.muted }}>High-Friction Alerts</span>
          <strong style={{ ...styles.kpiValue, color: "#d97706" }}>{highFrictionSessions}</strong>
        </div>
        <div style={{ ...styles.kpiCard, background: t.cardBg, borderColor: t.border }}>
          <span style={{ ...styles.kpiLabel, color: t.muted }}>Carts Recovered</span>
          <strong style={{ ...styles.kpiValue, color: "#059669" }}>{recoveredCarts}</strong>
        </div>
        <div style={{ ...styles.kpiCard, background: t.cardBg, borderColor: t.border }}>
          <span style={{ ...styles.kpiLabel, color: t.muted }}>Recovery Conversion</span>
          <strong style={{ ...styles.kpiValue, color: "#3b82f6" }}>{recoveryRate}%</strong>
        </div>
      </section>

      <main
        style={{
          ...styles.mainGrid,
          gridTemplateColumns: viewMode === "all" ? "1.05fr 1fr" : "1fr",
        }}
      >
        {(viewMode === "all" || viewMode === "shopper") && (
          <section style={{ ...styles.panel, background: t.cardBg, borderColor: t.border }}>
            <div style={styles.panelHeader}>
              <h2 style={styles.panelTitle}>1. Shopper Storefront & Friction Triggers</h2>
              <span style={{ ...styles.badgeNeutral, background: t.softBg, color: t.text }}>
                Cart: {totalItems} {totalItems === 1 ? "item" : "items"} · ₹{totalAmount.toLocaleString("en-IN")}
              </span>
            </div>

            <div style={{ ...styles.userBar, background: t.softBg, borderColor: t.border }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: t.muted, textTransform: "uppercase" }}>
                  Active Shopper Persona
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                  {activeProfile.label} · <span style={{ color: t.muted }}>{activeProfile.channel}</span>
                </div>
              </div>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                style={{
                  ...styles.selectBox,
                  background: t.cardBg,
                  color: t.text,
                  borderColor: t.border,
                }}
              >
                {SHOPPER_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.catRow}>
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      ...styles.catPill,
                      background: active ? "#2563eb" : t.softBg,
                      color: active ? "#ffffff" : t.muted,
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div style={styles.skuGrid}>
              {filteredCatalog.map((item) => {
                const isSelected = item.sku === selectedSku;
                return (
                  <div
                    key={item.sku}
                    onClick={() => setSelectedSku(item.sku)}
                    style={{
                      ...styles.skuCard,
                      background: isSelected ? t.activeCardBg : t.softBg,
                      borderColor: isSelected ? "#2563eb" : t.border,
                    }}
                  >
                    <div style={styles.skuTop}>
                      <span style={styles.skuCode}>{item.sku}</span>
                      <span style={{ ...styles.skuTag, color: t.muted }}>{item.tag}</span>
                    </div>
                    <div style={{ ...styles.skuName, color: t.text }}>{item.name}</div>
                    <div style={styles.skuBottom}>
                      <span style={styles.skuPrice}>₹{item.price.toLocaleString("en-IN")}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart(item);
                        }}
                        style={{ ...styles.addBtn, background: darkMode ? "#2563eb" : "#0f172a" }}
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ ...styles.cartBox, background: t.softBg, borderColor: t.border }}>
              <div style={styles.cartHeader}>
                <strong>Active Cart ({totalItems})</strong>
                <span style={{ color: t.muted, fontSize: 12 }}>
                  Target SKU: <strong>{cart.length > 0 ? cart[cart.length - 1].sku : selectedSku}</strong>
                </span>
              </div>
              {cart.length === 0 ? (
                <p style={{ ...styles.emptyText, color: t.muted }}>Cart is empty. Add any item above to test.</p>
              ) : (
                <div style={styles.cartList}>
                  {cart.map((item) => (
                    <div
                      key={item.sku}
                      style={{ ...styles.cartRow, background: t.cardBg, borderColor: t.border }}
                    >
                      <span>
                        <strong>{item.name}</strong> ({item.sku}) × {item.qty}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span>₹{(item.price * item.qty).toLocaleString("en-IN")}</span>
                        <button
                          onClick={() => removeFromCart(item.sku)}
                          style={{ ...styles.removeBtn, color: t.muted, borderColor: t.border }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={styles.actionBlock}>
              <div style={{ ...styles.actionHeading, color: t.muted }}>Simulate Live Shopper Hesitation</div>
              <div style={styles.triggerGrid}>
                <button
                  disabled={loading}
                  onClick={() => triggerFriction("spec")}
                  style={{
                    ...styles.triggerBtn,
                    background: t.cardBg,
                    borderColor: t.border,
                    borderLeft: "4px solid #2563eb",
                  }}
                >
                  <span style={{ ...styles.triggerTitle, color: t.text }}>Toggle Size & Specs 6x</span>
                  <span style={{ ...styles.triggerSub, color: t.muted }}>Triggers Spec / Fit Confusion</span>
                </button>

                <button
                  disabled={loading}
                  onClick={() => triggerFriction("shipping")}
                  style={{
                    ...styles.triggerBtn,
                    background: t.cardBg,
                    borderColor: t.border,
                    borderLeft: "4px solid #d97706",
                  }}
                >
                  <span style={{ ...styles.triggerTitle, color: t.text }}>Re-check Delivery Pincode 5x</span>
                  <span style={{ ...styles.triggerSub, color: t.muted }}>Triggers Shipping / ETA Shock</span>
                </button>

                <button
                  disabled={loading}
                  onClick={() => triggerFriction("payment")}
                  style={{
                    ...styles.triggerBtn,
                    background: t.cardBg,
                    borderColor: t.border,
                    borderLeft: "4px solid #dc2626",
                  }}
                >
                  <span style={{ ...styles.triggerTitle, color: t.text }}>Retry UPI Payment 3x</span>
                  <span style={{ ...styles.triggerSub, color: t.muted }}>Triggers Gateway Timeout Alert</span>
                </button>
              </div>
              {loading && <div style={styles.loadingBar}>Analyzing session & joining historical SKU feedback...</div>}
            </div>

            {diagnosis?.assisted_message && (
              <div
                style={{
                  ...styles.nudgeCard,
                  background: darkMode ? "#172554" : "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
                  borderColor: darkMode ? "#1d4ed8" : "#93c5fd",
                }}
              >
                <div style={{ ...styles.nudgeHeader, color: darkMode ? "#93c5fd" : "#1e40af" }}>
                  <span>Live AI Shopper Assistant</span>
                  <span style={{ ...styles.nudgeCode, background: t.cardBg, color: t.text }}>
                    {diagnosis.workflow_trigger || "INSTANT_HELP"}
                  </span>
                </div>
                <p style={{ ...styles.nudgeText, color: t.text }}>{diagnosis.assisted_message}</p>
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

        {(viewMode === "all" || viewMode === "ops") && (
          <section style={{ ...styles.panel, background: t.cardBg, borderColor: t.border }}>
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
              <div style={{ ...styles.placeholderBox, background: t.softBg, borderColor: t.border, color: t.muted }}>
                Click any friction button on the left to watch Gemini correlate live clicks with customer reviews and auto-route a team ticket.
              </div>
            ) : (
              <div style={{ ...styles.autopsyCard, background: t.softBg, borderColor: t.border }}>
                <div style={styles.autopsyTop}>
                  <span style={{ ...styles.teamPill, ...teamBadgeStyle(diagnosis.target_team) }}>
                    Owner: {diagnosis.target_team || "Product"}
                  </span>
                  <span style={{ ...styles.confText, color: t.muted }}>
                    Score: {latestResult?.friction_score ?? "—"}/100 · Conf:{" "}
                    {Math.round((diagnosis.confidence_score ?? 0.9) * 100)}%
                  </span>
                </div>

                <div style={styles.autopsyRow}>
                  <span style={{ ...styles.fieldLabel, color: t.muted }}>Root Cause</span>
                  <p style={{ ...styles.fieldVal, color: t.text }}>{diagnosis.root_cause}</p>
                </div>

                <div style={styles.autopsyRow}>
                  <span style={{ ...styles.fieldLabel, color: t.muted }}>Cross-Silo Evidence</span>
                  <p style={{ ...styles.fieldVal, color: t.text }}>{diagnosis.evidence_summary}</p>
                </div>

                <div style={styles.autopsyRow}>
                  <span style={{ ...styles.fieldLabel, color: t.muted }}>Recommended Team Action</span>
                  <p style={{ ...styles.fieldVal, color: t.text }}>{diagnosis.recommended_action}</p>
                </div>

                {relatedFeedback.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <span style={{ ...styles.fieldLabel, color: t.muted }}>Historical SKU Feedback</span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                      {relatedFeedback.map((fb, i) => (
                        <div
                          key={i}
                          style={{
                            fontSize: 12,
                            padding: "6px 10px",
                            borderRadius: 6,
                            background: t.cardBg,
                            border: `1px solid ${t.border}`,
                          }}
                        >
                          <strong>[{fb.source || "Review"}]</strong> {fb.feedback_text}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <div style={styles.panelHeader}>
                <h3 style={styles.subPanelTitle}>3. Routed Operations Ticket Queue</h3>
                <button
                  onClick={fetchDashboard}
                  style={{ ...styles.refreshBtn, background: t.softBg, color: t.text, borderColor: t.border }}
                >
                  Refresh
                </button>
              </div>

              <div style={{ ...styles.tableWrap, borderColor: t.border }}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>SKU</th>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>Team</th>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>Workflow</th>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recoveries.slice(0, 6).map((act, idx) => (
                      <tr key={act.id || idx} style={{ ...styles.tr, borderColor: t.border }}>
                        <td style={styles.td}>
                          <strong>{act.sku || act.workflow_payload?.sku || "SKU"}</strong>
                        </td>
                        <td style={styles.td}>
                          <span style={{ ...styles.teamPill, ...teamBadgeStyle(act.target_team) }}>
                            {act.target_team}
                          </span>
                        </td>
                        <td style={{ ...styles.tdCode, color: t.muted }}>
                          {act.workflow_payload?.trigger || act.workflow_trigger || "NUDGE"}
                        </td>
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
                    {recoveries.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ ...styles.emptyTd, color: t.muted }}>No tickets routed yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ marginTop: 18 }}>
              <h3 style={styles.subPanelTitle}>4. Live Anonymized Sessions (SHA-256 Zero-PII)</h3>
              <div style={{ ...styles.tableWrap, borderColor: t.border }}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>User Hash</th>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>SKU</th>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>Friction</th>
                      <th style={{ ...styles.th, background: t.softBg, color: t.muted, borderColor: t.border }}>Risk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.slice(0, 5).map((s, idx) => (
                      <tr key={s.session_id || idx} style={{ ...styles.tr, borderColor: t.border }}>
                        <td style={{ ...styles.tdCode, color: t.muted }}>
                          {(s.anon_user_hash || "").slice(0, 12)}...
                        </td>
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

const themes = {
  light: {
    pageBg: "#f1f5f9",
    cardBg: "#ffffff",
    softBg: "#f8fafc",
    activeCardBg: "#eff6ff",
    switcherBg: "#e2e8f0",
    border: "#e2e8f0",
    text: "#0f172a",
    muted: "#475569",
  },
  dark: {
    pageBg: "#0b1120",
    cardBg: "#111827",
    softBg: "#1e293b",
    activeCardBg: "#172554",
    switcherBg: "#1e293b",
    border: "#334155",
    text: "#f8fafc",
    muted: "#94a3b8",
  },
};

const styles = {
  page: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    minHeight: "100vh",
    padding: "20px 24px",
    transition: "background 0.2s ease, color 0.2s ease",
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
  subtitle: { margin: "4px 0 0", fontSize: 13 },
  themeBtn: {
    border: "1px solid",
    borderRadius: 9,
    padding: "7px 12px",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },
  viewSwitcher: {
    display: "flex",
    padding: 4,
    borderRadius: 10,
    gap: 4,
  },
  switchBtn: {
    border: "none",
    padding: "7px 14px",
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
    marginBottom: 18,
  },
  kpiCard: {
    padding: "14px 18px",
    borderRadius: 12,
    border: "1px solid",
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  kpiLabel: { fontSize: 12, fontWeight: 600, textTransform: "uppercase" },
  kpiValue: { fontSize: 26, fontWeight: 800 },
  mainGrid: { display: "grid", gap: 18, alignItems: "start" },
  panel: {
    borderRadius: 14,
    border: "1px solid",
    padding: 18,
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  panelTitle: { margin: 0, fontSize: 16, fontWeight: 700 },
  subPanelTitle: { margin: "0 0 8px", fontSize: 14, fontWeight: 700 },
  badgeNeutral: {
    padding: "5px 10px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
  },
  userBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid",
    marginBottom: 12,
  },
  selectBox: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  catRow: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 },
  catPill: {
    border: "none",
    borderRadius: 999,
    padding: "5px 11px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  skuGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: 10,
    marginBottom: 14,
  },
  skuCard: {
    border: "1px solid",
    borderRadius: 10,
    padding: 10,
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  skuTop: { display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 },
  skuCode: { fontWeight: 700, color: "#3b82f6" },
  skuTag: { fontWeight: 500 },
  skuName: { fontSize: 13, fontWeight: 600, marginBottom: 8 },
  skuBottom: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  skuPrice: { fontWeight: 700, fontSize: 13 },
  addBtn: {
    color: "#ffffff",
    border: "none",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  cartBox: {
    border: "1px solid",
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
    padding: "6px 10px",
    borderRadius: 6,
    border: "1px solid",
  },
  removeBtn: {
    background: "transparent",
    border: "1px solid",
    borderRadius: 5,
    padding: "2px 8px",
    fontSize: 11,
    cursor: "pointer",
  },
  emptyText: { margin: 0, fontSize: 12 },
  actionBlock: { marginBottom: 14 },
  actionHeading: { fontSize: 12, fontWeight: 700, marginBottom: 8, textTransform: "uppercase" },
  triggerGrid: { display: "grid", gridTemplateColumns: "1fr", gap: 8 },
  triggerBtn: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    border: "1px solid",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    textAlign: "left",
  },
  triggerTitle: { fontSize: 14, fontWeight: 700 },
  triggerSub: { fontSize: 12, marginTop: 2 },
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
    border: "1px solid",
    borderRadius: 12,
    padding: 14,
  },
  nudgeHeader: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 12,
    fontWeight: 700,
    marginBottom: 6,
  },
  nudgeCode: { padding: "2px 8px", borderRadius: 6, fontFamily: "monospace" },
  nudgeText: { margin: "0 0 12px", fontSize: 14, fontWeight: 600, lineHeight: 1.45 },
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
    border: "1px dashed",
    borderRadius: 10,
    padding: 20,
    textAlign: "center",
    fontSize: 13,
  },
  autopsyCard: {
    border: "1px solid",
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
  confText: { fontSize: 12, fontWeight: 600 },
  autopsyRow: { marginBottom: 10 },
  fieldLabel: { fontSize: 11, fontWeight: 700, textTransform: "uppercase" },
  fieldVal: { margin: "3px 0 0", fontSize: 13, lineHeight: 1.45 },
  refreshBtn: {
    border: "1px solid",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  tableWrap: { overflowX: "auto", border: "1px solid", borderRadius: 8 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: {
    textAlign: "left",
    padding: "8px 10px",
    borderBottom: "1px solid",
    fontWeight: 700,
  },
  tr: { borderBottom: "1px solid" },
  td: { padding: "8px 10px" },
  tdCode: { padding: "8px 10px", fontFamily: "monospace", fontSize: 11 },
  statusPill: { padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  emptyTd: { padding: 12, textAlign: "center" },
};
