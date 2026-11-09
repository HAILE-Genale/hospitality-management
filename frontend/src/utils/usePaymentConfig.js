import { useEffect, useState } from "react";
import { api } from "../api";

/**
 * Payment configuration, as reported by the server.
 *
 * The browser never decides whether online payment is available — it asks.
 * That way the site adapts to whatever the operator put in `.env`
 * (keys present or not, payments switched on or off, sandbox or live)
 * without a rebuild, and a half-configured install simply shows cash.
 *
 *   const { config, loading } = usePaymentConfig();
 *   if (config?.online_ready) { ...show wallets... }
 */
const FALLBACK = {
  enabled: true,
  online_ready: false,
  cash_enabled: true,
  default_gateway: "cash",
  currency: "ETB",
  provider: "chapa",
  gateways: [],
};

/** Loaded once per page load and shared by every component on the page. */
let cache = null;
let inflight = null;

export function loadPaymentConfig() {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = api
      .get("payment_config")
      .then((res) => {
        cache = { ...FALLBACK, ...(res || {}) };
        return cache;
      })
      .catch(() => {
        // If the endpoint is unreachable, stay on cash rather than break checkout.
        cache = FALLBACK;
        return cache;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export const clearPaymentConfigCache = () => {
  cache = null;
};

export function usePaymentConfig() {
  const [config, setConfig] = useState(cache);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    let alive = true;
    loadPaymentConfig().then((c) => {
      if (!alive) return;
      setConfig(c);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  return {
    config,
    loading,
    onlineReady: !!config?.online_ready,
    isTestMode: config?.chapa?.mode === "test",
    currency: config?.currency || "ETB",
  };
}

/**
 * Wallets the customer can pay with, taken from the server so the checkout
 * screen and the server can never disagree about what is supported.
 */
export function usePaymentWallets(enabled = true) {
  const [wallets, setWallets] = useState([]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api
      .get("chapa_wallets")
      .then((res) => {
        if (alive) setWallets(res?.wallets || []);
      })
      .catch(() => {
        if (alive) setWallets([]);
      });
    return () => {
      alive = false;
    };
  }, [enabled]);

  return enabled ? wallets : [];
}
