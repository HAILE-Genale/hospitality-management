import { useLocation, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';
import { api, API_BASE } from '../api';
import { usePaymentConfig, usePaymentWallets } from '../utils/usePaymentConfig';
import { Loader2, CheckCircle2, XCircle, Clock, RefreshCw } from 'lucide-react';

// How often to auto-poll while waiting (ms)
const POLL_INTERVAL_MS = 3000; // Every 3 seconds
// Max auto-polls before giving up (~60 seconds)
const MAX_POLLS = 20;

// CheckoutPage expects order data via location.state
const CheckoutPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const order = location.state?.order;

  const [wallets, setWallets]   = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [pending, setPending]   = useState(null); // { orderNo } after checkout opened
  const [result, setResult]     = useState(null); // { status, message, orderNo }
  const pollRef   = useRef(null);
  const pollCount = useRef(0);

  // The server owns the payment configuration: which methods exist, whether
  // online payment is switched on, and whether we are in sandbox or live mode.
  const { config, loading: configLoading, onlineReady } = usePaymentConfig();
  const availableWallets = usePaymentWallets(onlineReady);

  // Load wallets once the server says online payment is available.
  useEffect(() => {
    setWallets(availableWallets);
  }, [availableWallets]);

  // Build the URL Chapa sends the customer back to after payment
  // e.g. http://localhost/hospitality-management/public/checkout?verify=1
  const buildReturnUrl = useCallback(() => {
    const base = window.location.origin + window.location.pathname;
    return `${base}?verify=1`;
  }, []);

  // Core verify: call the backend and return a result object
  const doVerify = useCallback(async (orderNo, txRef) => {
    try {
      const res = await fetch(`${API_BASE}?action=payment_verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_no: orderNo, reference: txRef }),
      });
      const d = await res.json();
      const st = (d.success && d.status === 'paid') ? 'paid'
               : (d.status === 'cancelled' || d.status === 'failed') ? 'failed'
               : 'pending';
      return {
        status: st,
        message: d.message || (st === 'paid' ? 'Payment confirmed' : 'Payment not confirmed yet'),
        orderNo,
        orderDetails: d.order_details || null,
      };
    } catch (e) {
      return { status: 'pending', message: e.message || 'Could not verify payment', orderNo };
    }
  }, []);

  // Stop any running poll interval
  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  // Start auto-polling every POLL_INTERVAL_MS until paid/failed or MAX_POLLS reached
  const startPoll = useCallback((orderNo, txRef) => {
    stopPoll();
    pollCount.current = 0;
    pollRef.current = setInterval(async () => {
      pollCount.current += 1;
      const r = await doVerify(orderNo, txRef);
      if (r.status !== 'pending') {
        stopPoll();
        setResult(r);
        setLoading(false);
      } else if (pollCount.current >= MAX_POLLS) {
        stopPoll();
        setResult(r);
        setLoading(false);
      }
    }, POLL_INTERVAL_MS);
  }, [doVerify, stopPoll]);

  // Auto-verify when Chapa redirects back with ?verify=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get('verify')) return;

    console.log('🔄 Chapa redirect detected, starting auto-verification...');

    // Try to get txRef from URL params first (Chapa might include it)
    let txRef = params.get('tx_ref') || params.get('reference') || params.get('chapa_reference');

    // If not in URL, retrieve from sessionStorage
    if (!txRef) {
      const stored = sessionStorage.getItem('chapa_pending');
      if (!stored) {
        console.warn('❌ Payment reference not found in session or URL');
        setPending({ orderNo: 'unknown' });
        setResult({ status: 'error', message: 'Payment reference not found. Session may have expired.' });
        return;
      }
      const data = JSON.parse(stored);
      txRef = data.txRef;
    }

    // Retrieve order number from sessionStorage or use a fallback
    let orderNo = null;
    const stored = sessionStorage.getItem('chapa_pending');
    if (stored) {
      const data = JSON.parse(stored);
      orderNo = data.orderNo;
    }

    if (!orderNo && !txRef) {
      console.warn('❌ No order data found after Chapa redirect');
      setResult({ status: 'error', message: 'Order information lost. Please try again.' });
      return;
    }

    console.log(`✅ Starting verification for: Order=${orderNo}, TxRef=${txRef}`);
    setPending({ orderNo: orderNo || 'pending' });
    setLoading(true);

    // Clean the URL so a refresh doesn't re-trigger
    window.history.replaceState({}, '', window.location.pathname);

    (async () => {
      // Immediately verify first (don't wait)
      console.log('📍 Attempting immediate verification...');
      const r = await doVerify(orderNo, txRef);
      console.log('📍 Immediate verification result:', r.status);
      
      if (r.status === 'paid') {
        console.log('✅ Payment confirmed immediately!');
        setResult(r);
        setLoading(false);
        return;
      }
      
      // If not paid yet, wait a bit then start polling
      console.log('⏳ Payment not verified yet, waiting 2 seconds before polling...');
      await new Promise(res => setTimeout(res, 2000));
      
      const r2 = await doVerify(orderNo, txRef);
      console.log('📍 Second verification attempt:', r2.status);
      setResult(r2);
      setLoading(false);
      
      if (r2.status === 'pending') {
        console.log('🔄 Starting auto-poll (every 3 seconds, max 20 attempts = 60 seconds)...');
        startPoll(orderNo, txRef);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup poll on unmount
  useEffect(() => () => stopPoll(), [stopPoll]);

  // Initiate payment — redirect in same tab so Chapa return_url actually works
  const handlePay = async () => {
    if (!order)    return setError('Order data missing');
    if (!selected) return setError('Select a payment method');
    setLoading(true);
    setError('');
    try {
      const returnUrl   = buildReturnUrl();
      const callbackUrl = `${API_BASE}?action=chapa_callback`;

      const payload = {
        ...order,
        payment:      'chapa',
        wallet:       selected.code,
        return_url:   returnUrl,
        callback_url: callbackUrl,
      };
      
      console.log('Initiating payment with payload:', { ...payload, items: payload.items?.length + ' items' });
      
      const resp = await api.post('public_order', payload);
      console.log('Payment response:', resp);
      
      const checkoutUrl = resp.payment?.checkout_url;
      if (!checkoutUrl) throw new Error('No checkout URL returned — check Chapa credentials');

      const orderNo = resp.order_no || resp.tracking;
      const txRef = resp.payment?.reference || resp.payment?.merchant_reference;
      
      // Persist before navigation so the return handler can read it after redirect
      sessionStorage.setItem('chapa_pending', JSON.stringify({ orderNo, txRef }));
      setPending({ orderNo });

      console.log('Redirecting to checkout URL:', checkoutUrl);
      // Redirect in the same tab — opening a new tab breaks the return_url flow
      window.location.href = checkoutUrl;
    } catch (e) {
      console.error('Payment error:', e);
      setError(e.message || 'Payment failed');
      setLoading(false);
    }
  };

  // Manual verify triggered by the user button
  const verifyPayment = async () => {
    if (!pending?.orderNo) return;
    stopPoll();
    setLoading(true);
    setError('');
    const stored = sessionStorage.getItem('chapa_pending');
    const txRef = stored ? JSON.parse(stored).txRef : null;
    const r = await doVerify(pending.orderNo, txRef);
    setResult(r);
    setLoading(false);
    if (r.status === 'pending') startPoll(pending.orderNo, txRef);
  };

  return (
    <div className="checkout-page" style={{ maxWidth: 560, margin: 'auto', padding: '2rem' }}>
      <h2 style={{ marginBottom: '1rem' }}>Complete Payment</h2>

      {/* The server decides whether online payment is available right now, so
          an unconfigured or switched-off install never shows a dead button. */}
      {!configLoading && !onlineReady && !pending && !result && (
        <div
          style={{
            color: '#92400e', background: '#fef3c7', border: '1px solid #fcd34d',
            padding: '14px 16px', borderRadius: 8, marginBottom: '1rem', fontSize: '0.9rem',
          }}
        >
          Online payment is not available at the moment. Please pay in cash
          {config?.currency ? ` (${config.currency})` : ''} at the counter or on delivery.
        </div>
      )}

      {error && (
        <div style={{ color: '#b91c1c', background: '#ffe5e5', padding: '10px', borderRadius: 6, marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {/* Step 1: Pick a wallet */}
      {!pending && !result && (
        <>
          <div
            className="wallet-grid"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '1rem' }}
          >
            {wallets.map(w => (
              <button
                key={w.code}
                onClick={() => setSelected(w)}
                style={{
                  border: selected?.code === w.code ? '2px solid #2563eb' : '1px solid #e5e7eb',
                  borderRadius: '10px',
                  padding: '0.5rem',
                  background: '#ffffff',
                  cursor: 'pointer',
                }}
              >
                {w.logo && <img src={w.logo} alt={w.name} style={{ width: 36, height: 36, marginBottom: 4 }} />}
                <div>{w.name}</div>
              </button>
            ))}
          </div>

          <button
            onClick={handlePay}
            disabled={loading || !selected || !onlineReady}
            className="btn btn-primary"
            style={{ marginTop: '1.5rem', width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
          >
            {loading && <Loader2 className="spin" size={16} />}
            {loading ? 'Redirecting to payment…' : 'Pay Now'}
          </button>
        </>
      )}

      {/* Step 2: Waiting / auto-verifying */}
      {pending && !result && (
        <div style={{ textAlign: 'center', padding: '2rem 0' }}>
          {loading ? (
            <>
              <Loader2 size={32} className="spin" style={{ color: '#2563eb', marginBottom: 12 }} />
              <p>Verifying your payment…</p>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                Please wait — we&apos;re checking with Chapa automatically.
              </p>
            </>
          ) : (
            <>
              <Clock size={32} style={{ color: '#d97706', marginBottom: 12 }} />
              <p>Payment page opened.</p>
              <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: 16 }}>
                After completing payment, Chapa will redirect you back here automatically.
                If that doesn&apos;t happen, click the button below.
              </p>
              <button
                onClick={verifyPayment}
                disabled={loading}
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <RefreshCw size={16} />
                I&apos;ve completed payment — verify now
              </button>
            </>
          )}
        </div>
      )}

      {/* Step 3: Result */}
      {result && (
        <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
          {result.status === 'paid' ? (
            <>
              <CheckCircle2 size={40} style={{ color: '#16a34a', marginBottom: 12 }} />
              <h3 style={{ margin: '0 0 6px' }}>✓ Payment Successful</h3>
              <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                Your payment has been received and processed.
              </p>
              
              {/* Payment Receipt */}
              <div style={{
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                padding: '1.5rem',
                margin: '1rem 0',
                backgroundColor: '#fafafa',
                textAlign: 'left'
              }}>
                <h4 style={{ marginTop: 0, textAlign: 'center' }}>PAYMENT RECEIPT</h4>
                <div style={{ fontSize: '0.875rem', lineHeight: '1.8' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                    <span><strong>Order Number:</strong></span>
                    <span style={{ fontFamily: 'monospace' }}>{result.orderNo}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                    <span><strong>Payment Status:</strong></span>
                    <span style={{ color: '#16a34a', fontWeight: 'bold' }}>PAID ✓</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                    <span><strong>Date & Time:</strong></span>
                    <span>{new Date().toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                    <span><strong>Payment Method:</strong></span>
                    <span>Chapa / Telebirr</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem' }}>
                    <span><strong>Reference:</strong></span>
                    <span style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>CHAPA-{new Date().getTime()}</span>
                  </div>
                  
                  {result.orderDetails?.items && (
                    <div style={{ marginTop: '1rem', borderTop: '2px dashed #ccc', paddingTop: '1rem' }}>
                      <h5 style={{ margin: '0 0 0.5rem' }}>Ordered Items</h5>
                      {result.orderDetails.items.map((item, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem', fontSize: '0.85rem' }}>
                          <span>{item.quantity}x {item.name}</span>
                          <span>{item.total} ETB</span>
                        </div>
                      ))}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontWeight: 'bold', borderTop: '1px solid #e5e7eb', paddingTop: '0.5rem' }}>
                        <span>Total Paid:</span>
                        <span>{result.orderDetails.total} ETB</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '1rem' }}>
                Order <strong>{result.orderNo}</strong> has been confirmed.
                <br />Your order is now being prepared.
              </p>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '1.5rem' }}>
                <button
                  onClick={() => {
                    // Print receipt
                    window.print();
                  }}
                  className="btn btn-secondary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px' }}
                >
                  🖨️ Print Receipt
                </button>
                <button
                  onClick={() => { sessionStorage.removeItem('chapa_pending'); navigate('/'); }}
                  className="btn btn-primary"
                >
                  Continue
                </button>
              </div>
            </>
          ) : result.status === 'failed' ? (
            <>
              <XCircle size={40} style={{ color: '#dc2626', marginBottom: 12 }} />
              <h3 style={{ margin: '0 0 6px' }}>Payment Not Completed</h3>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>{result.message}</p>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>Your order has not been confirmed.</p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16 }}>
                <button
                  onClick={() => { sessionStorage.removeItem('chapa_pending'); setResult(null); setPending(null); }}
                  className="btn btn-secondary"
                >
                  Try Payment Again
                </button>
                <button
                  onClick={() => { sessionStorage.removeItem('chapa_pending'); navigate('/'); }}
                  className="btn btn-primary"
                >
                  Back to Home
                </button>
              </div>
            </>
          ) : (
            <>
              <Clock size={40} style={{ color: '#d97706', marginBottom: 12 }} />
              <h3 style={{ margin: '0 0 6px' }}>Payment Processing</h3>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>{result.message}</p>
              <p className="text-muted" style={{ fontSize: '0.875rem' }}>Please don&apos;t submit the payment again.</p>
              <button onClick={verifyPayment} disabled={loading} className="btn btn-primary" style={{ marginTop: 16 }}>
                {loading
                  ? <Loader2 size={16} className="spin" style={{ marginRight: 6 }} />
                  : <RefreshCw size={16} style={{ marginRight: 6 }} />}
                Check again
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default CheckoutPage;
