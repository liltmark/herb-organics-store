/* Herb & Organics — herborganic.store
   Vanilla JS: mobile nav + on-site order form (FormSubmit AJAX, Cash on Delivery)
   + PWA service worker registration and Install App prompt. No trackers. */
(function () {
  "use strict";

  /* Base path: pages live at root or one level down in /products/ */
  var BASE = window.location.pathname.indexOf("/products/") !== -1 ? "../" : "";

  /* ---------- PWA: register service worker ---------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE || "./" })
        .catch(function () { /* offline support simply unavailable — site still works */ });
    });
  }

  /* ---------- PWA: Install App button ---------- */
  var deferredPrompt = null;
  var installBtn = document.createElement("button");
  installBtn.type = "button";
  installBtn.className = "btn btn-gold btn-sm";
  installBtn.textContent = "📲 Install App";
  installBtn.style.display = "none";
  installBtn.setAttribute("aria-label", "Install the Herb and Organics app");

  function placeInstallButton() {
    var footerBottom = document.querySelector(".footer-bottom");
    if (footerBottom && !footerBottom.contains(installBtn)) {
      footerBottom.appendChild(installBtn);
    }
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    placeInstallButton();
    installBtn.style.display = "";
  });

  installBtn.addEventListener("click", function () {
    if (!deferredPrompt) { return; }
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () {
      deferredPrompt = null;
      installBtn.style.display = "none";
    });
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    installBtn.style.display = "none";
  });

  /* Mobile navigation toggle */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* Footer year */
  var yearEl = document.getElementById("year");
  if (yearEl) { yearEl.textContent = new Date().getFullYear(); }

  /* ---------- Order form -> Google Sheet Panel (Apps Script, Cash on Delivery) ----------
     Orders are placed directly on this website; each order lands in the store's
     Google Sheet (Orders tab) and a notification email goes to info@herborganic.store.
     Live prices are fetched from the same panel; the prices baked in below are the
     fallback if the panel cannot be reached. FormSubmit retired 2026-10-22.
     WhatsApp is for questions ONLY — never for ordering. */
  var APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbw_LWxw9jUCBUjsZc2s1oPYfTcB7t9IFccqUES1uNijiHZXmWUu6DyqurfNAWCvPcqelQ/exec";
  var ORDER_SECRET = "CHANGE_ME_hob_secret_2026";
  var CONTACT_NUMBER = "+92 343 7124768";
  var SHAMPOO_PRICE = 999;
  var BELDI_PRICE = 300;
  var BELDI_BIG_PRICE = 500;
  var OIL_PRICE = 700;
  var OIL_BIG_PRICE = 1000;

  /* Beldi size: Large Packet = BELDI_BIG_PRICE, anything else Beldi = Small Packet price. */
  function beldiUnitFor(v) {
    return v.indexOf("Large Packet") !== -1 ? BELDI_BIG_PRICE : BELDI_PRICE;
  }

  /* Nabat Hair Oil size: Big Bottle = OIL_BIG_PRICE, anything else Hair Oil = Small Bottle price. */
  function oilUnitFor(v) {
    return v.indexOf("Big Bottle") !== -1 ? OIL_BIG_PRICE : OIL_PRICE;
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var form = document.getElementById("order-form");
  if (form) {
    var productSel = form.elements["product"];
    var qtyInput = form.elements["quantity"];
    var totalEl = document.getElementById("order-total");
    var statusEl = document.getElementById("order-status");
    var submitBtn = form.querySelector('button[type="submit"]');

    function currentQty() {
      var q = parseInt(qtyInput && qtyInput.value, 10);
      if (isNaN(q) || q < 1) { q = 1; }
      if (q > 10) { q = 10; }
      return q;
    }

    /* Live total: shampoo Rs. 999, Beldi Small Rs. 300 / Large Rs. 500, oil Small Rs. 700 / Big Rs. 1,000 — each x qty. */
    function updateTotal() {
      if (!totalEl || !productSel) { return; }
      var v = productSel.value;
      var qty = currentQty();
      var unit = 0;
      if (v.indexOf("Shampoo") !== -1) { unit += SHAMPOO_PRICE; }
      if (v.indexOf("Herbal Soap") !== -1) { unit += beldiUnitFor(v); }
      if (v.indexOf("Hair Oil") !== -1) { unit += oilUnitFor(v); }
      totalEl.textContent = "Order total: Rs. " + (unit * qty + 200).toLocaleString("en-US") + " (incl. Rs. 200 delivery · Cash on Delivery)";
    }
    if (productSel) { productSel.addEventListener("change", updateTotal); }
    if (qtyInput) {
      qtyInput.addEventListener("input", updateTotal);
      qtyInput.addEventListener("change", updateTotal);
    }

    /* ---------- Live prices from the Sheet Panel (graceful fallback) ---------- */
    function fmtRs(n) { return "Rs. " + Number(n).toLocaleString("en-US"); }

    function applyLivePrices(list) {
      if (!list || !list.length) { return; }
      var byId = {};
      list.forEach(function (p) { byId[p.id] = p; });

      if (byId.shampoo && byId.shampoo.price > 0) { SHAMPOO_PRICE = byId.shampoo.price; }
      if (byId.beldi && byId.beldi.price > 0) { BELDI_PRICE = byId.beldi.price; }
      if (byId.beldi_big && byId.beldi_big.price > 0) { BELDI_BIG_PRICE = byId.beldi_big.price; }
      if (byId.oil && byId.oil.price > 0) { OIL_PRICE = byId.oil.price; }
      if (byId.oil_big && byId.oil_big.price > 0) { OIL_BIG_PRICE = byId.oil_big.price; }

      document.querySelectorAll("[data-price-for]").forEach(function (el) {
        if (el.getAttribute("data-price-for") === "oil-variants") {
          var amtO = el.querySelector(".price-amount");
          if (amtO) { amtO.textContent = fmtRs(OIL_PRICE) + " \u2013 " + fmtRs(OIL_BIG_PRICE); }
          return;
        }
        if (el.getAttribute("data-price-for") === "beldi-variants") {
          var amt = el.querySelector(".price-amount");
          if (amt) { amt.textContent = fmtRs(BELDI_PRICE) + " \u2013 " + fmtRs(BELDI_BIG_PRICE); }
          return;
        }
        var p = byId[el.getAttribute("data-price-for")];
        if (p && p.price > 0) {
          var amount = el.querySelector(".price-amount");
          if (amount) { amount.textContent = fmtRs(p.price); }
        }
      });

      if (productSel) {
        Array.prototype.forEach.call(productSel.options, function (opt) {
          var v = opt.value;
          var unit = 0;
          if (v.indexOf("Shampoo") !== -1 && byId.shampoo) { unit += byId.shampoo.price; }
          if (v.indexOf("Herbal Soap") !== -1 && byId.beldi) { unit += beldiUnitFor(v); }
          if (v.indexOf("Hair Oil") !== -1) { unit += oilUnitFor(v); }
          if (unit > 0) {
            opt.textContent = v.replace(/\s*[—-]\s*Rs\.?\s*[\d,]+.*$/, "") + " — " + fmtRs(unit);
          }
        });

        Array.prototype.slice.call(productSel.options).forEach(function (opt) {
          var v = opt.value.toLowerCase();
          var p = null;
          if (v.indexOf("shampoo") !== -1) { p = byId.shampoo; }
          if (v.indexOf("herbal soap") !== -1) { p = byId.beldi; }
          if (v.indexOf("hair oil") !== -1) { p = null; }  /* oil options are NEVER removed by the live feed — the sheet oil row is inactive/price 0 until the panel owner activates it, while the site sells oil at the baked prices above. */
          if (p && !p.active) { opt.remove(); }
        });
      }

      updateTotal();
    }

    function fetchLivePrices() {
      if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.indexOf("http") !== 0) { return; }
      var ctrl = ("AbortController" in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 4000) : null;
      fetch(APPS_SCRIPT_URL + "?action=products", ctrl ? { signal: ctrl.signal } : {})
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (timer) { clearTimeout(timer); }
          if (data && data.ok && data.products) { applyLivePrices(data.products); }
        })
        .catch(function () { if (timer) { clearTimeout(timer); } /* fallback: baked-in prices */ });
    }
    fetchLivePrices();

    updateTotal();

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var name = form.elements["name"].value.trim();
      var mobileRaw = form.elements["mobile"].value.trim();
      var city = form.elements["city"].value.trim();
      var address = form.elements["address"].value.trim();
      var product = productSel ? productSel.value : "";
      var qty = currentQty();
      var notesEl = form.elements["notes"];
      var notes = notesEl ? notesEl.value.trim() : "";
      var honeyEl = form.elements["_honey"];
      var honey = honeyEl ? honeyEl.value : "";

      function fail(msg) {
        if (statusEl) { statusEl.textContent = msg; }
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Place Order — Cash on Delivery";
        }
      }

      if (!name || !mobileRaw || !city || !address || !product) {
        fail("Please fill in all required fields — name, mobile number, city, complete address and product.");
        return;
      }
      var digits = mobileRaw.replace(/[\s\-()]/g, "");
      if (!/^(\+92|92|0)3\d{9}$/.test(digits)) {
        fail("Please enter a valid Pakistani mobile number, e.g. 03xx xxxxxxx.");
        if (form.elements["mobile"].focus) { form.elements["mobile"].focus(); }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Placing your order…";
      }
      if (statusEl) { statusEl.textContent = "Submitting your order…"; }

      var unit = 0;
      if (product.indexOf("Shampoo") !== -1) { unit += SHAMPOO_PRICE; }
      if (product.indexOf("Herbal Soap") !== -1) { unit += beldiUnitFor(product); }
      if (product.indexOf("Hair Oil") !== -1) { unit += oilUnitFor(product); }

      var payload = {
        "secret": ORDER_SECRET,
        "name": name,
        "mobile": mobileRaw,
        "city": city,
        "address": address,
        "product": product,
        "quantity": qty,
        "unitPrice": unit,
        "total": unit * qty,
        "notes": notes,
        "timestamp": new Date().toISOString()
      };

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        /* text/plain on purpose — no CORS preflight, Apps Script doPost runs directly. */
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var ok = data && data.ok === true;
        if (!ok) {
          fail("Sorry, your order could not be submitted" +
            (data && data.error ? " (" + data.error + ")" : "") +
            ". Please try again, or contact us at " + CONTACT_NUMBER + ".");
          return;
        }
        form.innerHTML =
          '<div class="order-thanks">' +
          "<h3>✅ Shukriya, " + escHtml(name.split(" ")[0]) + "! Your order has been received.</h3>" +
          "<p><strong>Product:</strong> " + escHtml(product) +
          "<br><strong>Quantity:</strong> " + qty +
          "<br><strong>City:</strong> " + escHtml(city) + "</p>" +
          "<p>Our team will call you on <strong>" + escHtml(mobileRaw) + "</strong> shortly to confirm your order. " +
          "Payment is <strong>Cash on Delivery</strong> — you pay only when your parcel arrives at your door.</p>" +
          '<p class="small">Koi sawal ho to WhatsApp par pooch sakte hain (sirf sawalon ke liye): ' + CONTACT_NUMBER + "</p>" +
          "</div>";
      })
      .catch(function () {
        fail("Sorry, your order could not be submitted — please check your internet connection and try again, or contact us at " + CONTACT_NUMBER + ".");
      });
    });
  }
})();

/* OT-look v29 (2026-11-08): announcement marquee + homepage trust strip + new logo mark */
(function () {
  try {
    var items = "Cash on Delivery \u2014 All Pakistan \u2003|\u2003 Handcrafted in Pakistan \u2003|\u2003 Sulphate & Paraben Free \u2003|\u2003 50+ Natural Ingredients \u2003|\u2003 Family-Run Brand \u2003|\u2003 ";
    var bar = document.createElement("div");
    bar.className = "ot-bar";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<div class="ot-track"><span>' + items + '</span><span>' + items + '</span></div>';
    document.body.insertBefore(bar, document.body.firstChild);
    var lm = document.querySelector(".logo-mark");
    if (lm) { lm.innerHTML = '<img src="/images/logo/logo-mark.png" alt="" width="48" height="48">'; }
    var hdr = document.querySelector(".site-header");
    if (hdr && document.querySelector(".hero")) {
      var strip = document.createElement("div");
      strip.className = "trust-strip";
      strip.innerHTML = "<span>\uD83C\uDF3F Pure &amp; Natural Ingredients</span><span>\uD83C\uDFE0 Family-Run Pakistani Brand</span><span>\uD83D\uDCB5 Cash on Delivery</span><span>\uD83D\uDEAB No Harsh Chemicals</span><span>\uD83D\uDCE6 Delivered Across Pakistan</span>";
      hdr.parentNode.insertBefore(strip, hdr.nextSibling);
    }
  } catch (e) {}
})();

/* v35 (2026-11-08): do looks (Classic/Pink) switch + products side drawer */
(function () {
  try {
    /* v38: theme switch khatam — store sirf Pink hai */
    /* products drawer */
    var items = [
      { img: "/images/v4/shampoo-liquid-5.webp", name: "NABAT Herbal & Organic Shampoo", price: "Rs. 999 / 300 ml", link: "/products/nabat-shampoo" },
      { img: "/images/v3/soap-studio-1.webp", name: "Nabat Herbal Soap", price: "Rs. 300 \u2013 Rs. 500", link: "/products/beldi-black-soap" },
      { img: "/images/v3/oil-studio-1.webp", name: "Nabat Hair Oil", price: "Rs. 700 \u2013 Rs. 1,000", link: "/products/nabat-oil" }
    ];
    var fab = document.createElement("button");
    fab.type = "button"; fab.className = "p-fab"; fab.textContent = "\uD83D\uDED2 Products";
    var backdrop = document.createElement("div"); backdrop.className = "p-backdrop";
    var drawer = document.createElement("aside"); drawer.className = "p-drawer";
    drawer.setAttribute("aria-label", "Our products");
    var html = '<div class="p-drawer-head"><strong>Our Products</strong><button type="button" class="p-drawer-close" aria-label="Close">\u00D7</button></div><div class="p-drawer-body">';
    items.forEach(function (it) {
      html += '<div class="p-item"><img src="' + it.img + '" alt="" loading="lazy"><div><h4>' + it.name + '</h4><p class="p-price">' + it.price + '</p><div class="p-links"><a href="' + it.link + '">View</a><a href="/#order">Order Now</a></div></div></div>';
    });
    html += '</div><div class="p-drawer-foot">Cash on Delivery \u2014 all Pakistan \u00B7 WhatsApp (info): +92 343 7124768</div>';
    drawer.innerHTML = html;
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    document.body.appendChild(fab);
    function openD() { drawer.classList.add("open"); backdrop.classList.add("open"); }
    function closeD() { drawer.classList.remove("open"); backdrop.classList.remove("open"); }
    fab.addEventListener("click", openD);
    backdrop.addEventListener("click", closeD);
    drawer.querySelector(".p-drawer-close").addEventListener("click", closeD);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeD(); } });
  } catch (e) {}
})();

/* v52/v53 store scaler: asal 1200px layout ko mobile screen par
   transform scale se poora fit karo (khali space khatam,
   structure waisa hi). Sirf un pages par jahan
   <meta name="store-scale" content="1200"> hai. */
(function () {
  "use strict";
  var meta = document.querySelector('meta[name="store-scale"]');
  if (!meta || window.innerWidth >= 900) {
    document.documentElement.classList.remove("store-scaling");
    return;
  }
  var W = parseInt(meta.getAttribute("content"), 10) || 1200;
  var wrap = document.createElement("div");
  wrap.id = "store-scaler";
  var fixed = document.body.querySelectorAll(".wa-float, .p-fab, .p-drawer, .p-backdrop");
  while (document.body.firstChild) { wrap.appendChild(document.body.firstChild); }
  document.body.appendChild(wrap);
  fixed.forEach(function (el) { document.body.appendChild(el); });
  document.body.classList.add("store-scaled");
  function fit() {
    var s = window.innerWidth / W;
    wrap.style.transform = "scale(" + s + ")";
    /* v53: wrapper absolute hai (flow se bahar), body ki height
       hi page ki height hai = scaled content height. offsetHeight
       asal layout height hai; images/fonts/embed load honay par
       badalti hai, is liye neechay har tabdeeli par recalc hai. */
    document.body.style.height = Math.ceil(wrap.offsetHeight * s) + "px";
  }
  fit();
  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", function () { setTimeout(fit, 300); });
  window.addEventListener("load", fit);
  if (window.ResizeObserver) { new ResizeObserver(fit).observe(wrap); }
  wrap.querySelectorAll("img").forEach(function (img) {
    if (!img.complete) { img.addEventListener("load", fit); img.addEventListener("error", fit); }
  });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fit); }
  [500, 1500, 3000].forEach(function (t) { setTimeout(fit, t); });
  document.documentElement.classList.remove("store-scaling");
})();
