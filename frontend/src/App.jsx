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
    high_friction_sessions