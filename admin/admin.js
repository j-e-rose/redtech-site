import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

const OWNER_EMAIL = "justin.edw.rose@gmail.com";

// Public Firebase client identifiers (data security is strictly enforced by Firestore Security Rules)
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAoU7pbgFaXKzpV4C-Hi5cqw7FyQNrIKeA",
  authDomain: "studio-8747237902-e6930.firebaseapp.com",
  projectId: "studio-8747237902-e6930",
  storageBucket: "studio-8747237902-e6930.firebasestorage.app",
  messagingSenderId: "83025472764",
  appId: "1:83025472764:web:e78e127283dee8310c7b79",
};

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const els = {
  authGate: document.getElementById("auth-gate"),
  authStatus: document.getElementById("auth-status"),
  btnSignIn: document.getElementById("btn-google-signin"),
  btnWrongSignOut: document.getElementById("btn-wrong-signout"),
  appShell: document.getElementById("app-shell"),
  ownerEmail: document.getElementById("owner-email"),
  btnSignOut: document.getElementById("btn-signout"),
  syncTime: document.getElementById("sync-time"),
  alertsBand: document.getElementById("alerts-band"),
  kpiStrip: document.getElementById("kpi-strip"),
  panels: {
    overview: document.getElementById("panel-overview"),
    syllabusready: document.getElementById("panel-syllabusready"),
    higheredbench: document.getElementById("panel-higheredbench"),
    revenue: document.getElementById("panel-revenue"),
  },
};

let latestSnapshot = null;
let alertDocs = [];
let unsubLatest = null;
let unsubAlerts = null;

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtUsd(n) {
  const num = Number(n || 0);
  return num.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
}

function fmtInt(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function showAuthError(msg) {
  els.authStatus.textContent = msg;
  els.authStatus.hidden = false;
}

function clearAuthError() {
  els.authStatus.hidden = true;
  els.authStatus.textContent = "";
}

function detachListeners() {
  if (unsubLatest) { unsubLatest(); unsubLatest = null; }
  if (unsubAlerts) { unsubAlerts(); unsubAlerts = null; }
}

els.btnSignIn.addEventListener("click", async () => {
  clearAuthError();
  els.btnSignIn.disabled = true;
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (err?.code === "auth/popup-blocked" || err?.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    if (err?.code !== "auth/popup-closed-by-user") {
      showAuthError(err?.message || "Unable to complete Google sign-in.");
    }
  } finally {
    els.btnSignIn.disabled = false;
  }
});

async function handleSignOut() {
  detachListeners();
  latestSnapshot = null;
  alertDocs = [];
  await signOut(auth);
}
els.btnSignOut.addEventListener("click", handleSignOut);
els.btnWrongSignOut.addEventListener("click", handleSignOut);

// Tab switching
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    Object.entries(els.panels).forEach(([key, panel]) => {
      panel.hidden = key !== target;
    });
  });
});

function switchTab(tabKey) {
  const btn = document.querySelector(`.tab-btn[data-tab="${tabKey}"]`);
  if (btn) btn.click();
}

onAuthStateChanged(auth, (user) => {
  clearAuthError();
  if (!user) {
    detachListeners();
    els.appShell.hidden = true;
    els.authGate.hidden = false;
    els.btnWrongSignOut.hidden = true;
    return;
  }

  const email = (user.email || "").toLowerCase();
  if (email !== OWNER_EMAIL || !user.emailVerified) {
    detachListeners();
    els.appShell.hidden = true;
    els.authGate.hidden = false;
    els.btnWrongSignOut.hidden = false;
    showAuthError(`Signed in as ${user.email || "unknown"}, which is not authorized for REDTech Admin.`);
    return;
  }

  els.authGate.hidden = true;
  els.appShell.hidden = false;
  els.ownerEmail.textContent = user.email;
  subscribeData();
});

function subscribeData() {
  detachListeners();

  unsubLatest = onSnapshot(
    doc(db, "redtech_bi", "latest"),
    (snap) => {
      if (!snap.exists()) {
        els.syncTime.textContent = "Awaiting first BI sync…";
        renderEmptyState();
        return;
      }
      latestSnapshot = snap.data();
      els.syncTime.textContent = `Synced ${latestSnapshot.generated_at_est || "recently"}`;
      renderAll();
    },
    (err) => {
      els.syncTime.textContent = "Firestore read error";
      els.panels.overview.innerHTML = `<div class="card"><div class="empty-note">Could not read BI snapshot: ${esc(err.message)}</div></div>`;
    },
  );

  unsubAlerts = onSnapshot(
    collection(db, "redtech_bi_alerts"),
    (snap) => {
      alertDocs = [];
      snap.forEach((d) => alertDocs.push({ _docId: d.id, ...d.data() }));
      alertDocs.sort((a, b) => String(b.created_at_utc || "").localeCompare(String(a.created_at_utc || "")));
      renderAlerts();
    },
    () => {
      // Optional alerts collection — fail silently if empty
    },
  );
}

function renderEmptyState() {
  els.kpiStrip.innerHTML = "";
  els.panels.overview.innerHTML = `
    <div class="card">
      <h2 class="card-title">Waiting for first Mac mini BI sync</h2>
      <p class="card-sub">Run <code>redtech_bi_sync.py</code> once to populate live metrics across SyllabusReady, HigherEdBench, and REDTech.app.</p>
    </div>
  `;
}

function renderAlerts() {
  const active = alertDocs.filter((a) => !a.dismissed).slice(0, 6);
  if (!active.length) {
    els.alertsBand.hidden = true;
    els.alertsBand.innerHTML = "";
    return;
  }
  els.alertsBand.hidden = false;
  els.alertsBand.innerHTML = active
    .map(
      (a) => `
      <div class="alert-item" data-sev="${esc(a.severity || "action")}">
        <div>
          <div class="alert-title">${esc(a.title)}</div>
          <div class="alert-detail">${esc(a.detail)}</div>
        </div>
        <button type="button" class="btn-dismiss" data-dismiss="${esc(a._docId)}">Dismiss</button>
      </div>`,
    )
    .join("");

  els.alertsBand.querySelectorAll("[data-dismiss]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.dismiss;
      btn.disabled = true;
      try {
        await updateDoc(doc(db, "redtech_bi_alerts", id), {
          dismissed: true,
          dismissed_at: new Date().toISOString(),
        });
      } catch {
        btn.disabled = false;
      }
    });
  });
}

function renderAll() {
  if (!latestSnapshot) return;
  renderKpis(latestSnapshot);
  renderOverview(latestSnapshot);
  renderSyllabusReady(latestSnapshot);
  renderHigherEdBench(latestSnapshot);
  renderRevenueGtm(latestSnapshot);
}

function renderKpis(d) {
  const p = d.portfolio || {};
  const srLogs = d.products?.syllabusready?.logs_24h || {};
  const hebLogs = d.products?.higheredbench?.logs_24h || {};
  const toolActions =
    Number(srLogs.funnel?.sample_audits || 0) +
    Number(srLogs.funnel?.own_file_uploads || 0) +
    Number(srLogs.funnel?.exports_downloaded || 0) +
    Number(hebLogs.funnel?.college_profiles_viewed || 0) +
    Number(hebLogs.funnel?.compare_views || 0) +
    Number(hebLogs.funnel?.pdf_exports || 0);

  const healthOk = p.services_healthy === p.services_total;

  els.kpiStrip.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Monthly Recurring Revenue <span class="badge ${p.mrr_usd > 0 ? "badge-green" : "badge-muted"}">${fmtInt(p.active_subscribers)} paid</span></div>
      <div class="kpi-val">${fmtUsd(p.mrr_usd)}</div>
      <div class="kpi-sub">ARR ${fmtUsd(p.arr_usd)} · Stripe Live</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Real Visitors (24h) <span class="badge badge-teal">Bot-filtered</span></div>
      <div class="kpi-val">${fmtInt(p.visitors_24h)}</div>
      <div class="kpi-sub">7d GA4: ${fmtInt(p.visitors_7d)} · 28d: ${fmtInt(p.visitors_28d)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Checkout Starts (7d) <span class="badge ${p.checkouts_7d > 0 ? "badge-amber" : "badge-muted"}">${fmtInt(p.checkouts_today)} today</span></div>
      <div class="kpi-val">${fmtInt(p.checkouts_7d)}</div>
      <div class="kpi-sub">Live Stripe Checkout sessions</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Tool Actions (24h)</div>
      <div class="kpi-val">${fmtInt(toolActions)}</div>
      <div class="kpi-sub">Audits, exports, profiles &amp; compares</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Newsletter &amp; Leads</div>
      <div class="kpi-val">${fmtInt(p.newsletter_subscribers)}</div>
      <div class="kpi-sub">Beehiiv Weekly · ${fmtInt(p.sponsor_inquiries)} sponsor lead(s)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Platform Health <span class="badge ${healthOk ? "badge-green" : "badge-rose"}">${p.services_healthy}/${p.services_total} live</span></div>
      <div class="kpi-val">${fmtInt(p.errors_24h)}</div>
      <div class="kpi-sub">Real-user 4xx/5xx errors (24h)</div>
    </div>
  `;
}

function renderTrendChart(series) {
  if (!Array.isArray(series) || !series.length) {
    return `<div class="empty-note">Daily trend data will appear after GA4 reports populate.</div>`;
  }
  const w = 780;
  const h = 210;
  const padL = 34;
  const padR = 12;
  const padT = 16;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxVal = Math.max(4, ...series.map((s) => Number(s.total_users || 0)));
  const stepX = innerW / series.length;
  const barW = Math.max(12, Math.min(30, stepX * 0.62));

  const gridLines = [0, 0.5, 1].map((frac) => {
    const y = padT + innerH * (1 - frac);
    const val = Math.round(maxVal * frac);
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--line)" stroke-dasharray="${frac === 0 ? "" : "3 3"}" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--subtle)" font-size="11" font-family="var(--mono)">${val}</text>
    `;
  });

  const bars = series.map((s, idx) => {
    const cx = padL + idx * stepX + stepX / 2;
    const x = cx - barW / 2;
    const sr = Number(s.sr_users || 0);
    const heb = Number(s.heb_users || 0);
    const rt = Number(s.rt_users || 0);
    const tot = sr + heb + rt;

    const hSr = (sr / maxVal) * innerH;
    const hHeb = (heb / maxVal) * innerH;
    const hRt = (rt / maxVal) * innerH;

    const ySr = padT + innerH - hSr;
    const yHeb = ySr - hHeb;
    const yRt = yHeb - hRt;

    const shortDate = String(s.date || "").slice(5);
    const showLabel = idx % 2 === 0 || idx === series.length - 1;

    return `
      <g>
        <title>${esc(s.date)}: ${tot} users (SyllabusReady ${sr}, HigherEdBench ${heb}, REDTech ${rt})</title>
        ${hSr > 0 ? `<rect x="${x}" y="${ySr}" width="${barW}" height="${hSr}" rx="2" fill="var(--teal)" />` : ""}
        ${hHeb > 0 ? `<rect x="${x}" y="${yHeb}" width="${barW}" height="${hHeb}" rx="2" fill="var(--blue)" />` : ""}
        ${hRt > 0 ? `<rect x="${x}" y="${yRt}" width="${barW}" height="${hRt}" rx="2" fill="var(--red)" />` : ""}
        ${tot > 0 ? `<text x="${cx}" y="${Math.max(12, yRt - 5)}" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-family="var(--mono)">${tot}</text>` : ""}
        ${showLabel ? `<text x="${cx}" y="${h - 10}" text-anchor="middle" fill="var(--subtle)" font-size="10.5" font-family="var(--mono)">${esc(shortDate)}</text>` : ""}
      </g>
    `;
  });

  return `
    <svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="14-day active users by REDTech product">
      ${gridLines.join("")}
      ${bars.join("")}
    </svg>
  `;
}

function renderOverview(d) {
  const sr = d.products?.syllabusready || {};
  const heb = d.products?.higheredbench || {};
  const rt = d.products?.redtech || {};
  const checkouts = d.revenue?.recent_checkouts || [];

  const productCard = (key, prod, accentBadge, headlineMetricLabel, headlineMetricVal, subLine) => {
    const h = prod.health || {};
    const ga7 = prod.ga4?.d7 || {};
    const logs = prod.logs_24h || null;
    const v24 = logs ? logs.real_visitors : (prod.ga4?.today?.users || 0);
    return `
      <article class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">${esc(prod.name)}</h3>
            <p class="card-sub"><a class="link-ext" href="${esc(prod.url)}" target="_blank" rel="noopener">${esc(prod.url.replace("https://", ""))} ↗</a></p>
          </div>
          <span class="badge ${h.ok ? "badge-green" : "badge-rose"}">
            <span class="dot ${h.ok ? "dot-live" : "dot-err"}"></span>
            ${h.ok ? `${h.latency_ms}ms` : `HTTP ${h.status || "ERR"}`}
          </span>
        </div>

        <div class="metric-grid">
          <div class="metric-box">
            <div class="metric-box-label">Visitors (24h)</div>
            <div class="metric-box-val">${fmtInt(v24)}</div>
            <div class="metric-box-note">7d GA4: ${fmtInt(ga7.users)}</div>
          </div>
          <div class="metric-box">
            <div class="metric-box-label">${esc(headlineMetricLabel)}</div>
            <div class="metric-box-val">${fmtInt(headlineMetricVal)}</div>
            <div class="metric-box-note">${esc(subLine)}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted);">
          <span>Engagement (7d): <strong>${ga7.engagement_rate_pct ?? 0}%</strong> · Mobile: <strong>${ga7.mobile_pct ?? 0}%</strong></span>
          ${key !== "redtech" ? `<button type="button" class="link-ext" data-jump="${key}">Deep dive →</button>` : `<span class="badge ${accentBadge}">Studio Hub</span>`}
        </div>
      </article>
    `;
  };

  els.panels.overview.innerHTML = `
    <div class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">14-Day Daily Active Users (Personal Portfolio)</h2>
          <p class="card-sub">GA4 daily active users segmented by product (hover/tap bars for exact breakdown)</p>
        </div>
        <div class="chart-legend">
          <span class="legend-item"><span class="legend-swatch" style="background:var(--teal)"></span>SyllabusReady</span>
          <span class="legend-item"><span class="legend-swatch" style="background:var(--blue)"></span>HigherEdBench</span>
          <span class="legend-item"><span class="legend-swatch" style="background:var(--red)"></span>REDTech.app</span>
        </div>
      </div>
      ${renderTrendChart(d.daily_series || [])}
    </div>

    <div class="grid-3">
      ${productCard(
        "syllabusready",
        sr,
        "badge-teal",
        "Audits (24h)",
        Number(sr.logs_24h?.funnel?.sample_audits || 0) + Number(sr.logs_24h?.funnel?.own_file_uploads || 0),
        `${fmtInt(sr.logs_24h?.funnel?.own_file_uploads || 0)} uploads · ${fmtInt(sr.logs_24h?.funnel?.exports_downloaded || 0)} downloads`,
      )}
      ${productCard(
        "higheredbench",
        heb,
        "badge-blue",
        "Profiles / Compares",
        Number(heb.logs_24h?.funnel?.college_profiles_viewed || 0) + Number(heb.logs_24h?.funnel?.compare_views || 0),
        `${fmtInt(heb.logs_24h?.funnel?.pdf_exports || 0)} PDF exports · ${fmtInt(heb.newsletter_subscribers || 0)} subs`,
      )}
      ${productCard(
        "redtech",
        rt,
        "badge-muted",
        "Pageviews (7d)",
        rt.ga4?.d7?.pageviews || 0,
        `28d users: ${fmtInt(rt.ga4?.d28?.users || 0)}`,
      )}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Recent Stripe Checkout Activity</h3>
            <p class="card-sub">Live customer checkout attempts across SyllabusReady &amp; HigherEdBench</p>
          </div>
          <button type="button" class="link-ext" data-jump="revenue">All billing →</button>
        </div>
        ${
          checkouts.length === 0
            ? `<div class="empty-note">No customer checkout sessions yet.</div>`
            : `<div class="table-wrap"><table class="bi-table">
                <thead><tr><th>When</th><th>Product</th><th>Plan</th><th class="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  ${checkouts.slice(0, 6).map((c) => `
                    <tr>
                      <td class="mono">${esc(c.created_est)}</td>
                      <td>${esc(c.app)}</td>
                      <td class="mono">${esc(c.plan)}</td>
                      <td class="num">${fmtUsd(c.amount_usd)}</td>
                      <td><span class="badge ${c.payment_status === "paid" ? "badge-green" : "badge-amber"}">${esc(c.payment_status)} (${esc(c.status)})</span></td>
                    </tr>`).join("")}
                </tbody>
              </table></div>`
        }
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Recent LinkedIn Auto-Publishing</h3>
            <p class="card-sub">${fmtInt(d.gtm?.linkedin?.published_count || 0)} verified posts published</p>
          </div>
          <button type="button" class="link-ext" data-jump="revenue">GTM queue →</button>
        </div>
        ${
          !(d.gtm?.linkedin?.published || []).length
            ? `<div class="empty-note">No published LinkedIn posts recorded yet.</div>`
            : `<div class="table-wrap"><table class="bi-table">
                <thead><tr><th>Account</th><th>Campaign</th><th>Published (UTC)</th><th>Link</th></tr></thead>
                <tbody>
                  ${(d.gtm.linkedin.published || []).slice(0, 5).map((p) => `
                    <tr>
                      <td><strong>${esc(p.company_name || p.profile || "REDTech")}</strong></td>
                      <td class="mono">${esc(p.utm_campaign || p.post_key)}</td>
                      <td class="mono">${esc(String(p.published_at_utc || "").slice(0, 16).replace("T", " "))}</td>
                      <td>${p.post_url ? `<a class="link-ext" href="${esc(p.post_url)}" target="_blank" rel="noopener">View ↗</a>` : "—"}</td>
                    </tr>`).join("")}
                </tbody>
              </table></div>`
        }
      </div>
    </div>
  `;

  els.panels.overview.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.jump));
  });
}

function renderDeviceBar(mob, desk) {
  const total = mob + desk;
  const mobPct = total ? Math.round((mob / total) * 100) : 0;
  const deskPct = total ? 100 - mobPct : 0;
  return `
    <div>
      <div class="split-bar-track">
        <div class="split-bar-mob" style="width:${mobPct}%"></div>
        <div class="split-bar-desk" style="width:${deskPct}%"></div>
      </div>
      <div class="split-legend">
        <span>Mobile: <strong>${fmtInt(mob)} (${mobPct}%)</strong></span>
        <span>Desktop: <strong>${fmtInt(desk)} (${deskPct}%)</strong></span>
      </div>
    </div>
  `;
}

function renderGscCard(gsc) {
  const queries = gsc?.top_queries || [];
  return `
    <div class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Google Search Console (28 Days)</h3>
          <p class="card-sub">Organic Google search discovery &amp; indexing performance</p>
        </div>
      </div>
      <div class="metric-grid">
        <div class="metric-box"><div class="metric-box-label">Clicks</div><div class="metric-box-val">${fmtInt(gsc?.clicks)}</div></div>
        <div class="metric-box"><div class="metric-box-label">Impressions</div><div class="metric-box-val">${fmtInt(gsc?.impressions)}</div></div>
        <div class="metric-box"><div class="metric-box-label">CTR</div><div class="metric-box-val">${gsc?.ctr_pct ?? 0}%</div></div>
        <div class="metric-box"><div class="metric-box-label">Avg Position</div><div class="metric-box-val">${gsc?.avg_position || "—"}</div></div>
      </div>
      ${
        !queries.length
          ? `<div class="empty-note">Newly launched domain — Search Console query data will populate as Google indexes your guides.</div>`
          : `<div class="table-wrap"><table class="bi-table">
              <thead><tr><th>Query</th><th class="num">Clicks</th><th class="num">Impr.</th><th class="num">Pos.</th></tr></thead>
              <tbody>${queries.map((q) => `<tr><td>${esc(q.query)}</td><td class="num">${fmtInt(q.clicks)}</td><td class="num">${fmtInt(q.impressions)}</td><td class="num">${q.position}</td></tr>`).join("")}</tbody>
            </table></div>`
      }
    </div>
  `;
}

function renderErrorsCard(logs) {
  const errs = logs?.errors || [];
  const slow = logs?.slow_requests || [];
  return `
    <div class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Reliability &amp; Latency Watch (24h)</h3>
          <p class="card-sub">Bot/scanner probes excluded (${fmtInt(logs?.scanner_ips_blocked)} scanner IPs filtered)</p>
        </div>
        <span class="badge ${errs.length ? "badge-rose" : "badge-green"}">${errs.length} real errors</span>
      </div>
      ${
        errs.length === 0 && slow.length === 0
          ? `<div class="empty-note">All clear — 0 real-user errors and 0 slow requests (&ge;3s) in the last 24 hours.</div>`
          : `<div class="table-wrap"><table class="bi-table">
              <thead><tr><th>Time (EST)</th><th>Type</th><th>Endpoint</th><th class="num">Status</th><th class="num">Latency</th></tr></thead>
              <tbody>
                ${errs.map((e) => `<tr><td class="mono">${esc(e.time_est)}</td><td><span class="badge badge-rose">Error</span></td><td class="mono">${esc(e.method)} ${esc(e.path)}</td><td class="num">${e.status}</td><td class="num">${e.latency_s}s</td></tr>`).join("")}
                ${slow.map((s) => `<tr><td class="mono">${esc(s.time_est)}</td><td><span class="badge badge-amber">Slow</span></td><td class="mono">${esc(s.method)} ${esc(s.path)}</td><td class="num">${s.status}</td><td class="num">${s.latency_s}s</td></tr>`).join("")}
              </tbody>
            </table></div>`
      }
    </div>
  `;
}

function renderSyllabusReady(d) {
  const sr = d.products?.syllabusready || {};
  const logs = sr.logs_24h || {};
  const f = logs.funnel || {};
  const ga = sr.ga4 || {};
  const ev7 = ga.events_7d || {};

  els.panels.syllabusready.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">SyllabusReady Traffic &amp; Channels</h2>
            <p class="card-sub">Revision <span class="mono">${esc(sr.health?.revision || "live")}</span> · ${sr.health?.latency_ms || 0}ms</p>
          </div>
          <span class="badge ${sr.health?.ok ? "badge-green" : "badge-rose"}">${sr.health?.ok ? "Healthy" : "Check"}</span>
        </div>

        <div class="metric-grid">
          <div class="metric-box"><div class="metric-box-label">Real Visitors (24h)</div><div class="metric-box-val">${fmtInt(logs.real_visitors)}</div><div class="metric-box-note">Cloud Run JS loads</div></div>
          <div class="metric-box"><div class="metric-box-label">GA4 Users (7d)</div><div class="metric-box-val">${fmtInt(ga.d7?.users)}</div><div class="metric-box-note">${fmtInt(ga.d7?.pageviews)} pageviews</div></div>
          <div class="metric-box"><div class="metric-box-label">GA4 Users (28d)</div><div class="metric-box-val">${fmtInt(ga.d28?.users)}</div><div class="metric-box-note">Engaged: ${ga.d7?.engagement_rate_pct ?? 0}%</div></div>
          <div class="metric-box"><div class="metric-box-label">UTM Landings (24h)</div><div class="metric-box-val">${fmtInt(logs.utm_landings)}</div><div class="metric-box-note">LinkedIn / campaign</div></div>
        </div>

        ${renderDeviceBar(logs.mobile_visitors || 0, logs.desktop_visitors || 0)}

        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Top 7d Traffic Sources (GA4)</th><th class="num">Users</th><th class="num">Sessions</th></tr></thead>
          <tbody>
            ${(ga.sources_7d || []).length
              ? ga.sources_7d.map((s) => `<tr><td>${esc(s.source)}</td><td class="num">${fmtInt(s.users)}</td><td class="num">${fmtInt(s.sessions)}</td></tr>`).join("")
              : `<tr><td colspan="3" style="color:var(--muted)">Waiting on GA4 source data</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Product Funnel &amp; Feature Adoption</h2>
            <p class="card-sub">Live 24h Cloud Run actions + 7d GA4 feature events</p>
          </div>
          <span class="badge badge-teal">${fmtInt(sr.active_pro_accounts)} active Pro</span>
        </div>

        <div class="metric-grid">
          <div class="metric-box"><div class="metric-box-label">Sample Audits (24h)</div><div class="metric-box-val">${fmtInt(f.sample_audits)}</div><div class="metric-box-note">7d GA4 runs: ${fmtInt(ev7.audit_run?.count)}</div></div>
          <div class="metric-box"><div class="metric-box-label">Own-File Uploads (24h)</div><div class="metric-box-val">${fmtInt(f.own_file_uploads)}</div><div class="metric-box-note">DOCX / PDF / Text</div></div>
          <div class="metric-box"><div class="metric-box-label">Exports Downloaded</div><div class="metric-box-val">${fmtInt(f.exports_downloaded)}</div><div class="metric-box-note">7d GA4: ${fmtInt(ev7.export_downloaded?.count)}</div></div>
          <div class="metric-box"><div class="metric-box-label">Why It Matters (7d)</div><div class="metric-box-val">${fmtInt(ev7.faculty_tip_toggled?.count)}</div><div class="metric-box-note">Faculty tip opens</div></div>
          <div class="metric-box"><div class="metric-box-label">Human Check (7d)</div><div class="metric-box-val">${fmtInt((ev7.human_review_updated?.count || 0) + (f.human_review_edits || 0))}</div><div class="metric-box-note">Alt edits / reading order</div></div>
          <div class="metric-box"><div class="metric-box-label">Paywall 402 / Checkouts</div><div class="metric-box-val">${fmtInt(f.paywall_hits_402)} / ${fmtInt(ev7.checkout_started?.count || f.checkout_starts)}</div><div class="metric-box-note">7d checkout starts</div></div>
        </div>

        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Top Pages Visited (7d GA4)</th><th class="num">Views</th><th class="num">Users</th></tr></thead>
          <tbody>
            ${(ga.top_pages_7d || []).map((p) => `<tr><td class="mono">${esc(p.path)}</td><td class="num">${fmtInt(p.views)}</td><td class="num">${fmtInt(p.users)}</td></tr>`).join("") || `<tr><td colspan="3" style="color:var(--muted)">No page data yet</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>

    <div class="grid-2">
      ${renderGscCard(sr.gsc_28d)}
      ${renderErrorsCard(logs)}
    </div>
  `;
}

function renderHigherEdBench(d) {
  const heb = d.products?.higheredbench || {};
  const logs = heb.logs_24h || {};
  const f = logs.funnel || {};
  const ga = heb.ga4 || {};
  const ev7 = ga.events_7d || {};

  els.panels.higheredbench.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">HigherEdBench Traffic &amp; Channels</h2>
            <p class="card-sub">Revision <span class="mono">${esc(heb.health?.revision || "live")}</span> · ${heb.health?.latency_ms || 0}ms</p>
          </div>
          <span class="badge ${heb.health?.ok ? "badge-green" : "badge-rose"}">${heb.health?.ok ? "Healthy" : "Check"}</span>
        </div>

        <div class="metric-grid">
          <div class="metric-box"><div class="metric-box-label">Real Visitors (24h)</div><div class="metric-box-val">${fmtInt(logs.real_visitors)}</div><div class="metric-box-note">Cloud Run real loads</div></div>
          <div class="metric-box"><div class="metric-box-label">GA4 Users (7d)</div><div class="metric-box-val">${fmtInt(ga.d7?.users)}</div><div class="metric-box-note">${fmtInt(ga.d7?.pageviews)} pageviews</div></div>
          <div class="metric-box"><div class="metric-box-label">GA4 Users (28d)</div><div class="metric-box-val">${fmtInt(ga.d28?.users)}</div><div class="metric-box-note">Engaged: ${ga.d7?.engagement_rate_pct ?? 0}%</div></div>
          <div class="metric-box"><div class="metric-box-label">Newsletter Subs</div><div class="metric-box-val">${fmtInt(heb.newsletter_subscribers)}</div><div class="metric-box-note">Beehiiv Weekly</div></div>
        </div>

        ${renderDeviceBar(logs.mobile_visitors || 0, logs.desktop_visitors || 0)}

        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Top 7d Traffic Sources (GA4)</th><th class="num">Users</th><th class="num">Sessions</th></tr></thead>
          <tbody>
            ${(ga.sources_7d || []).length
              ? ga.sources_7d.map((s) => `<tr><td>${esc(s.source)}</td><td class="num">${fmtInt(s.users)}</td><td class="num">${fmtInt(s.sessions)}</td></tr>`).join("")
              : `<tr><td colspan="3" style="color:var(--muted)">Waiting on GA4 source data</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Product Funnel &amp; Directory Usage</h2>
            <p class="card-sub">Peer benchmarks, college profiles, viability &amp; PDF exports</p>
          </div>
          <span class="badge badge-blue">${fmtInt(heb.active_pro_accounts)} active Pro</span>
        </div>

        <div class="metric-grid">
          <div class="metric-box"><div class="metric-box-label">College Profiles (24h)</div><div class="metric-box-val">${fmtInt(f.college_profiles_viewed)}</div><div class="metric-box-note">/colleges/* pages</div></div>
          <div class="metric-box"><div class="metric-box-label">Peer Compares (24h)</div><div class="metric-box-val">${fmtInt(f.compare_views)}</div><div class="metric-box-note">7d cohort edits: ${fmtInt(ev7.peer_cohort_updated?.count)}</div></div>
          <div class="metric-box"><div class="metric-box-label">Viability Views (24h)</div><div class="metric-box-val">${fmtInt(f.viability_views)}</div><div class="metric-box-note">7d scored: ${fmtInt(ev7.viability_scored?.count)}</div></div>
          <div class="metric-box"><div class="metric-box-label">PDF Exports (24h)</div><div class="metric-box-val">${fmtInt(f.pdf_exports)}</div><div class="metric-box-note">7d clicks: ${fmtInt(ev7.export_clicked?.count)}</div></div>
          <div class="metric-box"><div class="metric-box-label">Sponsor Inquiries</div><div class="metric-box-val">${fmtInt(heb.sponsor_inquiries)}</div><div class="metric-box-note">All-time Firestore</div></div>
          <div class="metric-box"><div class="metric-box-label">Checkout Starts (7d)</div><div class="metric-box-val">${fmtInt(ev7.checkout_started?.count || f.checkout_starts)}</div><div class="metric-box-note">Pro / Dept plans</div></div>
        </div>

        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Top Pages Visited (7d GA4)</th><th class="num">Views</th><th class="num">Users</th></tr></thead>
          <tbody>
            ${(ga.top_pages_7d || []).map((p) => `<tr><td class="mono">${esc(p.path)}</td><td class="num">${fmtInt(p.views)}</td><td class="num">${fmtInt(p.users)}</td></tr>`).join("") || `<tr><td colspan="3" style="color:var(--muted)">No page data yet</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>

    <div class="grid-2">
      ${renderGscCard(heb.gsc_28d)}
      ${renderErrorsCard(logs)}
    </div>
  `;
}

function renderRevenueGtm(d) {
  const rev = d.revenue || {};
  const li = d.gtm?.linkedin || {};
  const bh = d.gtm?.beehiiv || {};
  const ads = d.gtm?.google_ads || {};
  const autos = d.automations || [];

  els.panels.revenue.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Stripe Subscriptions (Live)</h2>
            <p class="card-sub">MRR ${fmtUsd(rev.mrr_usd)} · ARR ${fmtUsd(rev.arr_usd)}</p>
          </div>
          <a class="link-ext" href="https://dashboard.stripe.com" target="_blank" rel="noopener">Stripe Dashboard ↗</a>
        </div>
        ${
          !(rev.subscriptions || []).length
            ? `<div class="empty-note">0 active paid subscriptions yet. First checkout attempts are tracked below.</div>`
            : `<div class="table-wrap"><table class="bi-table">
                <thead><tr><th>Customer</th><th>Product</th><th>Plan</th><th class="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  ${rev.subscriptions.map((s) => `
                    <tr>
                      <td>${esc(s.customer_email)}</td>
                      <td>${esc(s.app)}</td>
                      <td class="mono">${esc(s.plan)}</td>
                      <td class="num">${fmtUsd(s.amount_usd)}/${esc(s.interval)}</td>
                      <td><span class="badge ${s.status === "active" ? "badge-green" : "badge-amber"}">${esc(s.status)}</span></td>
                    </tr>`).join("")}
                </tbody>
              </table></div>`
        }

        <h3 class="card-title" style="margin-top:6px;">Recent Checkout Sessions</h3>
        ${
          !(rev.recent_checkouts || []).length
            ? `<div class="empty-note">No customer checkout sessions recorded yet.</div>`
            : `<div class="table-wrap"><table class="bi-table">
                <thead><tr><th>Time</th><th>Product</th><th>Plan</th><th class="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  ${rev.recent_checkouts.map((c) => `
                    <tr>
                      <td class="mono">${esc(c.created_est)}</td>
                      <td>${esc(c.app)}</td>
                      <td class="mono">${esc(c.plan)}</td>
                      <td class="num">${fmtUsd(c.amount_usd)}</td>
                      <td><span class="badge ${c.payment_status === "paid" ? "badge-green" : "badge-amber"}">${esc(c.payment_status)} / ${esc(c.status)}</span></td>
                    </tr>`).join("")}
                </tbody>
              </table></div>`
        }
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">LinkedIn Queue &amp; Publishing Log</h2>
            <p class="card-sub">Autonomous Tue (HigherEdBench) &amp; Thu (SyllabusReady) cadence</p>
          </div>
          <span class="badge badge-green">${fmtInt(li.published_count)} published</span>
        </div>

        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Day</th><th>Brand</th><th>Hook</th><th>Status</th></tr></thead>
          <tbody>
            ${(li.queue || []).map((q) => `
              <tr>
                <td><strong>${esc(q.schedule_day)}</strong></td>
                <td>${esc(q.company_name)}</td>
                <td>${esc(q.hook)}…</td>
                <td><span class="badge ${q.status === "published" ? "badge-green" : "badge-blue"}">${esc(q.status)}</span></td>
              </tr>`).join("") || `<tr><td colspan="4" style="color:var(--muted)">Queue empty</td></tr>`}
          </tbody>
        </table></div>

        <h3 class="card-title" style="margin-top:6px;">Published Posts</h3>
        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Account</th><th>Campaign</th><th>Date (UTC)</th><th>Post</th></tr></thead>
          <tbody>
            ${(li.published || []).map((p) => `
              <tr>
                <td>${esc(p.company_name || p.profile || "REDTech")}</td>
                <td class="mono">${esc(p.utm_campaign || "")}</td>
                <td class="mono">${esc(String(p.published_at_utc || "").slice(0, 16).replace("T", " "))}</td>
                <td>${p.post_url ? `<a class="link-ext" href="${esc(p.post_url)}" target="_blank" rel="noopener">Open ↗</a>` : "—"}</td>
              </tr>`).join("")}
          </tbody>
        </table></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Beehiiv Newsletter &amp; Paid Search Kit</h3>
            <p class="card-sub">${esc(bh.publication_name || "HigherEdBench Weekly")}</p>
          </div>
          <span class="badge badge-teal">${fmtInt(bh.active_subscribers)} subscribers</span>
        </div>
        <div class="metric-grid">
          <div class="metric-box"><div class="metric-box-label">Beehiiv Active Subs</div><div class="metric-box-val">${fmtInt(bh.active_subscribers)}</div></div>
          <div class="metric-box"><div class="metric-box-label">Google Ads Kit</div><div class="metric-box-val">${esc(ads.budget_cap || "$5/day")}</div><div class="metric-box-note">${esc(ads.status || "Ready")}</div></div>
        </div>
        ${(bh.recent_posts || []).length
          ? `<div class="table-wrap"><table class="bi-table"><thead><tr><th>Recent Issues</th><th>Status</th></tr></thead><tbody>${bh.recent_posts.map((p) => `<tr><td>${p.web_url ? `<a class="link-ext" href="${esc(p.web_url)}" target="_blank" rel="noopener">${esc(p.title)} ↗</a>` : esc(p.title)}</td><td><span class="badge badge-muted">${esc(p.status)}</span></td></tr>`).join("")}</tbody></table></div>`
          : `<div class="empty-note">Beehiiv publication connected and syncing live signups from higheredbench.com.</div>`}
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Mac Mini Autonomous Loops</h3>
            <p class="card-sub">Scheduled personal REDTech background automations</p>
          </div>
          <span class="badge badge-muted">${autos.length} configured</span>
        </div>
        <div class="table-wrap"><table class="bi-table">
          <thead><tr><th>Automation</th><th>Schedule</th></tr></thead>
          <tbody>
            ${autos.map((a) => `
              <tr>
                <td><strong>${esc(a.name)}</strong><div style="font-size:12px;color:var(--muted);margin-top:2px;">${esc(a.description)}</div></td>
                <td class="mono" style="white-space:nowrap;">${esc(a.schedule)}</td>
              </tr>`).join("")}
          </tbody>
        </table></div>
      </div>
    </div>
  `;
}
