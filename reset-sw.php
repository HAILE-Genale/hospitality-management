<?php
// One-time recovery page. It lives outside the PWA service-worker scope so a
// stuck, stale service worker cannot intercept it. Visiting it unregisters all
// service workers and clears Cache Storage, then sends you back to the app.
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Clear-Site-Data: "cache"');
?>
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Resetting Hospitality Hub…</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #080c17;
        color: #e6e8ee;
        font-family: system-ui, -apple-system, Segoe UI, sans-serif;
        text-align: center;
      }
      p { color: #9aa3b2; }
      a { color: #d4af37; }
    </style>
  </head>
  <body>
    <div>
      <h1>Clearing cached app data…</h1>
      <p id="status">Removing the stale service worker and caches.</p>
      <p><a id="fallback" href="/hospitality-management/staff">Continue to the staff portal</a></p>
    </div>
    <script>
      (async function () {
        var status = document.getElementById('status');
        try {
          if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
            var regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(function (r) { return r.unregister(); }));
          }
        } catch (e) { /* ignore */ }
        try {
          if (window.caches && caches.keys) {
            var keys = await caches.keys();
            await Promise.all(keys.map(function (k) { return caches.delete(k); }));
          }
        } catch (e) { /* ignore */ }
        status.textContent = 'Done. Redirecting…';
        location.replace('/hospitality-management/staff');
      })();
    </script>
  </body>
</html>
