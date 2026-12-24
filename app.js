/* KEY Request: front-end only. SAMPLE DATA. Not connected to KOS, Zapier or any server yet.
   Privacy rule for the real version: the SERVER decides what each agent sees (verified Google sign-in token
   matched to the KOS Agents tab). This file never holds other agents' data. */
const API = "https://script.google.com/macros/s/AKfycbyJCyViDGe6-hY2i9n2VjeLcz4H_VHUf5l8BHYEEn66i5Wh7-7d_1QyT09-YuiupfIkgw/exec";
// TODO(Jen): paste the team portal "Prospecting shift" sign-up link here. Until then the button shows a "coming soon" message.
const PROSPECT_URL = "https://sites.google.com/view/team-agents/team-operations/prospecting-shift-calendar";
function prospectShift() { if (PROSPECT_URL) window.open(PROSPECT_URL, "_blank", "noopener"); else toast("The sign-up link is coming soon."); }
const CLIENT_ID = "337406619248-htja1pehknq2huir1cfeomfhqvgttoo1.apps.googleusercontent.com";
// ---- Sign-in (the SERVER verifies the Google token and decides access; the phone only holds the token) ----
const AUTH = { session: null, token: null, name: "", role: "", canViewAs: false, viewAs: null, agents: [], err: "", busy: false };
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }
let REFRESH_ID = null, refreshing = false;
async function call(body, tries = 3) {
  for (let n = 1; ; n++) {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 60000);
    try {
      const r = await fetch(API, { method: "POST", signal: ac.signal, headers: { "Content-Type": "text/plain" }, body: JSON.stringify(Object.assign({ session: AUTH.session || undefined, idToken: AUTH.session ? undefined : AUTH.token, viewAs: AUTH.viewAs || undefined, refresh: REFRESH_ID || undefined }, body)) });
      return await r.json();
    } catch (e) {
      // The server sometimes rejects one of several simultaneous requests; these are read-only, so try again.
      if (n >= tries) throw e;
      await new Promise(res => setTimeout(res, 700 * n));
    } finally { clearTimeout(to); }
  }
}
function saveSnap() { ls("snap", JSON.stringify({ n: AUTH.name, r: AUTH.role, cv: AUTH.canViewAs, ag: AUTH.agents, full: SAMPLE.agent.full, d: SAMPLE.deals, p: SAMPLE.prod, va: SAMPLE.va, vl: SAMPLE.vaLive, vw: AUTH.viewAs, g: SAMPLE.goal, gn: SAMPLE.goalNext, gy: SAMPLE.goalYear, tm: SAMPLE.team, pl: SAMPLE.pl, at: SAMPLE.attn, ao: SAMPLE.asOf, bo: SAMPLE.brokOn, pa: SAMPLE.prodAll, ag2: SAMPLE.agentsG, bg: SAMPLE.brokG, du: SAMPLE.du })); }
function loadSnap() { try { const o = JSON.parse(ls("snap") || "null"); if (!o || !o.n) return false; if ((o.vw || null) !== (ss("va") || null)) return false; AUTH.name = o.n; AUTH.role = o.r; AUTH.canViewAs = o.cv; AUTH.agents = o.ag || []; SAMPLE.agent.full = o.full; SAMPLE.agent.name = (o.full || "").split(" ")[0] || "there"; SAMPLE.live = true; SAMPLE.requests = []; SAMPLE.deals = o.d || []; SAMPLE.prod = o.p; if (o.va) SAMPLE.va = o.va; SAMPLE.vaLive = !!o.vl; SAMPLE.goal = o.g || null; SAMPLE.goalNext = o.gn || null; SAMPLE.goalYear = o.gy || null; SAMPLE.team = o.tm || null; SAMPLE.pl = o.pl || null; SAMPLE.attn = o.at || null; SAMPLE.du = o.du || null; SAMPLE.asOf = o.ao || null; SAMPLE.brokOn = !!o.bo; SAMPLE.prodAll = !!o.pa; if (o.ag2 && !o.ag2.err) SAMPLE.agentsG = o.ag2; if (o.bg && !o.bg.err) SAMPLE.brokG = o.bg; return true; } catch (e) { return false; } }
function signOut() { pushStop(); SAMPLE.du = null; SAMPLE.forms = []; SAMPLE.ct = []; ls("snap", null);AUTH.session = null; ls("sess", null); AUTH.token = null; AUTH.name = ""; AUTH.role = ""; AUTH.canViewAs = false; AUTH.viewAs = null; ss("tok", null); ss("va", null); try { google.accounts.id.disableAutoSelect(); } catch (e) {} render(); }
async function enter(token, session, silent) {
  window.PEEK = null;
  AUTH.busy = !silent; AUTH.err = ""; AUTH.token = token; AUTH.session = session || null; AUTH.viewAs = ss("va") || null; if (!silent) render();
  try {
    const early = (SAMPLE.team || AUTH.role === "admin") ? { pl: call({ action: "pl" }).catch(() => null), at: call({ action: "attention" }).catch(() => null) } : null;
    const pre = Promise.all([call({ action: "agents" }).catch(() => ({})), call({ action: "deals" }).catch(() => ({})), call({ action: "production" }).catch(() => ({})), call({ action: "schedule" }).catch(() => ({})), call({ action: "requests" }).catch(() => ({}))]);
    let j = await call({ action: "whoami" });
    if (!j.ok && AUTH.viewAs) { AUTH.viewAs = null; ss("va", null); j = await call({ action: "whoami" }); }
    if (!j.ok && silent && !["BAD_SESSION", "SESSION_EXPIRED", "NO_ACCESS"].includes(j.error)) { AUTH.session = session; AUTH.busy = false; return; }
    if (!j.ok) { AUTH.token = null; ss("tok", null); if (["BAD_SESSION", "SESSION_EXPIRED", "NO_ACCESS"].includes(j.error)) ls("sess", null); AUTH.session = null; AUTH.err = ["BAD_SESSION", "SESSION_EXPIRED"].includes(j.error) ? "" : j.error === "NO_ACCESS" ? "This email is not on the Team KEY access list. Please contact Jen." : j.error === "TOKEN_EXPIRED" ? "" : "Sign-in did not work (" + j.error + "). Please try again."; }
    else {
      if (j.session) { AUTH.session = j.session; ls("sess", j.session); }
      AUTH.name = j.name || ""; AUTH.role = j.role; AUTH.canViewAs = !!j.canViewAs; SAMPLE.agent.full = (j.viewingAs || j.name || ""); SAMPLE.agent.name = SAMPLE.agent.full.split(" ")[0] || "there";
      SAMPLE.live = true; const prevReq = SAMPLE.requests || []; if (!silent) { SAMPLE.deals = []; SAMPLE.prod = null; } SAMPLE.dealsErr = SAMPLE.prodErr = false;
      let [l, d, p, sc, rq] = await pre; if (!(rq && rq.ok && Array.isArray(rq.requests))) { await new Promise(r => setTimeout(r, 1500)); rq = await call({ action: "requests" }).catch(() => ({})); } SAMPLE.requests = rq && rq.ok && Array.isArray(rq.requests) ? rq.requests : prevReq; if (sc && sc.ok && sc.schedule) { SAMPLE.va = sc.schedule; SAMPLE.vaLive = true; } else SAMPLE.vaLive = false;
      if (AUTH.viewAs !== (ss("va") || null)) { let r2; [d, p, r2] = await Promise.all([call({ action: "deals" }), call({ action: "production" }), call({ action: "requests" }).catch(() => ({}))]); if (r2 && r2.ok && Array.isArray(r2.requests)) SAMPLE.requests = r2.requests; }
      AUTH.agents = AUTH.canViewAs && l.ok ? (l.agents || []) : [];
      try { const gj = await call({ action: "goal" }); if (gj && gj.ok) { takeGoal(gj); window.GOAL_EDIT = false; SAMPLE.team = gj.team || null; SAMPLE.brokOn = !!gj.brokerage || !!gj.prodAll; SAMPLE.prodAll = !!gj.prodAll; } } catch (e) {}
      loadDaily();
      loadForms(); SAMPLE.todos = null; if (SAMPLE.prodAll) loadTodos();SAMPLE.agentsG = null; SAMPLE.brokG = null; if (SAMPLE.team || SAMPLE.prodAll) loadAgentGoals(); if (SAMPLE.brokOn) loadBrok(); // warm the Team and Brokerage tabs in the background
      if (SAMPLE.team) {
        const apply = (jp, ja) => { if (jp && jp.ok) SAMPLE.pl = jp.pl; if (ja && ja.ok) SAMPLE.attn = ja.attention; saveSnap(); if (/^#?\/?$/.test(location.hash) || /^#?\/(pl|attention)/.test(location.hash)) render(); };
        const pp = early ? early.pl : call({ action: "pl" }).catch(() => null), aa = early ? early.at : call({ action: "attention" }).catch(() => null);
        Promise.all([pp, aa]).then(([jp, ja]) => apply(jp, ja));
      } else if (AUTH.role === "va" && !AUTH.viewAs) {
        SAMPLE.attn = null;
        call({ action: "pl" }).catch(() => null).then((jp) => { if (jp && jp.ok) { SAMPLE.pl = jp.pl; saveSnap(); if (/^#?\/?$/.test(location.hash) || /^#?\/pl/.test(location.hash)) render(); } });
      } else { SAMPLE.pl = null; SAMPLE.attn = null; }
      if (d.ok) SAMPLE.deals = d.deals; else if (!silent) SAMPLE.dealsErr = true;
      if (p.ok) SAMPLE.prod = p.production; else if (!silent) SAMPLE.prodErr = true;
      if (d.ok && p.ok) SAMPLE.asOf = Date.now();
      saveSnap();
    }
  } catch (e) { if (silent) { AUTH.session = session; AUTH.busy = false; return; } AUTH.token = null; AUTH.session = null; ss("tok", null); AUTH.err = "The server is slow or there is no connection. Please try again."; }
  AUTH.busy = false; render(); weekendPop();
}
async function setViewAs(email) { AUTH.viewAs = email || null; ss("va", email || null); await enter(AUTH.token, AUTH.session); }
/* Production tables: tap an agent's name to open that agent's dashboard (same as View as). Matches by name against the
   Agents list from the server; no match = plain text (no guessing). Way back: View as menu, Admin view. */
const agentIdx = name => { const k = noMid(name).toLowerCase(); return (AUTH.agents || []).findIndex(a => noMid(a.name).toLowerCase() === k); };
const agentName = name => { const i = AUTH.canViewAs ? agentIdx(name) : -1; return i < 0 ? `<b>${esc(name)}</b>` : `<b class="alink" role="button" tabindex="0" onclick="peekAgent(${i})">${esc(name)} ›</b>`; };
async function openAgentDash(i) {
  const a = (AUTH.agents || [])[i]; if (!a || !a.email) return;
  const o = document.createElement("div"); o.className = "opening"; o.textContent = "Opening…"; ($('#phone') || document.body).appendChild(o);
  try { await setViewAs(a.email); history.pushState({ k: ((history.state && history.state.k) || 0) + 1 }, "", location.pathname + location.search + "#/"); render(); window.scrollTo(0, 0); }
  catch (e) { toast("Could not open. Try again."); }
  o.remove();
}
/* Tap an agent's name in Team production: show that agent's production page. Alan stays in his own account (no View as switch). */
async function peekAgent(i) {
  const a = (AUTH.agents || [])[i]; if (!a || !a.email) return;
  const o = document.createElement("div"); o.className = "opening"; o.textContent = "Opening…"; ($('#phone') || document.body).appendChild(o);
  try {
    const r = await call({ action: "production", viewAs: a.email });
    if (!r || !r.ok || !r.production) { toast("Could not open. Try again."); o.remove(); return; }
    if (!window.PEEK) window.PEEK = { prod: SAMPLE.prod, full: SAMPLE.agent.full, name: SAMPLE.agent.name }; window.PEEK.email = a.email;
    SAMPLE.prod = r.production; SAMPLE.agent.full = noMid(a.name); SAMPLE.agent.name = SAMPLE.agent.full.split(" ")[0] || "";
    history.pushState({ k: ((history.state && history.state.k) || 0) + 1 }, "", location.pathname + location.search + "#/agentprod"); render(); window.scrollTo(0, 0);
  } catch (e) { toast("Could not open. Try again."); }
  o.remove();
}
function unPeek() { if (window.PEEK) { SAMPLE.prod = window.PEEK.prod; SAMPLE.agent.full = window.PEEK.full; SAMPLE.agent.name = window.PEEK.name; window.PEEK = null; } }
function loginView() {
  return `<div class="login"><img class="logo" src="logo-line.png" alt="KEY Real Estate"><img class="kos" src="kos-title2.png" alt="KOS Key Operating System"><div class="lbot">
  <p>Sign in with your Team KEY Google account.</p>${AUTH.busy ? `<p class="s">Signing in…</p>` : `<div id="gbtn"></div>`}
  ${AUTH.err ? `<p class="lerr">${esc(AUTH.err)}</p>` : ""}</div></div>`;
}
function mountGoogle() {
  const el = document.getElementById("gbtn"); if (!el) return;
  if (!window.google || !google.accounts) { setTimeout(mountGoogle, 300); return; }
  google.accounts.id.initialize({ client_id: CLIENT_ID, callback: r => enter(r.credential).then(pushBack), auto_select: false });
  google.accounts.id.renderButton(el, { theme: "outline", size: "large", text: "signin_with", width: 280 });
}
const noMid = n => String(n || "").replace(/\s+[A-Za-z]\.?(?=\s)/g, "").replace(/\s+/g, " ").trim();
function staffBar() {
  if (!AUTH.canViewAs) return "";
  return `<button class="dots" aria-label="View as" onclick="openStaff()"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>`;
}
function setDealTab(k) { window.DEAL_TAB = k; window.DEAL_Q = ""; render(); }
/* Search field in My deals (Jen, 12/22/2026): address, client, agent, VA or MLS #, in both tabs. "street" also finds "St". */
const DQ_AB = { street: "st", avenue: "ave", av: "ave", road: "rd", drive: "dr", lane: "ln", court: "ct", circle: "cir", place: "pl", boulevard: "blvd", terrace: "ter", highway: "hwy" };
const dqWords = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").split(/[^a-z0-9]+/).filter(Boolean).map(w => DQ_AB[w] || w);
function dealHit(x, q) {
  const v = n => { let o = ""; (x.groups || []).forEach(g => g[1].forEach(p => { if (p[0] === n) o = p[1]; })); return o; };
  const have = dqWords([x.addr, x.agent, x.va, v("Client"), v("MLS #")].join(" "));
  return dqWords(q).every(w => have.some(h => h.indexOf(w) === 0));
}
function dealSearch(v) {
  window.DEAL_Q = v; const d = document.createElement("div"); d.innerHTML = views.deals();
  ["#dtabs", "#dlist"].forEach(k => { const a = $(k), b = d.querySelector(k); if (a && b) a.innerHTML = b.innerHTML; });
  const x = $("#dealx"); if (x) x.hidden = !v;
}
function dealClear() { const e = $("#dealq"); e.value = ""; dealSearch(""); e.focus(); }
function setAttnTab(k) { window.ATTN_TAB = k; render(); }
async function openStaff() {
  if (!AUTH.canViewAs) return;
  if (!(AUTH.agents || []).length) { // the list did not load at sign-in: fetch it now instead of showing Admin view only
    try { toast("Loading\u2026"); const l = await call({ action: "agents" }); if (l && l.ok) { AUTH.agents = l.agents || []; saveSnap(); } } catch (e) {}
  }
  const old = document.getElementById("staffsheet"); if (old) old.remove();
  const ini = n => noMid(n).split(" ").filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
  const row = (email, name, ic, on, last) => `<button type="button" class="srow${on ? " on" : ""}" data-e="${esc(email)}" data-n="${esc(String(name).toLowerCase())}"><span class="sic${ic === "A" ? " g" : ""}">${esc(ic)}</span><span class="snm">${esc(name)}${last ? `<small class="slast">Last opened ${esc(last)}</small>` : ""}</span>${on ? '<span class="schk">\u2713</span>' : ""}</button>`;
  const rows = row("", "Admin view", "A", !AUTH.viewAs) + AUTH.agents.slice().sort((x, y) => noMid(x.name).localeCompare(noMid(y.name))).map(a => row(a.email, noMid(a.name), ini(a.name), AUTH.viewAs === a.email, a.last)).join("");
  const o = document.createElement("div"); o.id = "staffsheet"; o.className = "ssheet";
  o.innerHTML = `<div class="sp"><div class="sl"><span>VIEW AS</span><button type="button" class="sx" aria-label="Close">\u2715</button></div><input class="ssrch" type="search" placeholder="Search a name\u2026" autocomplete="off"><div class="slist">${rows}</div></div>`;
  o.addEventListener("click", async e => {
    if (e.target === o || e.target.closest(".sx")) { o.remove(); return; }
    const r = e.target.closest(".srow"); if (!r) return;
    o.remove(); await setViewAs(r.dataset.e); // the full loading screen shows right away, so no second "Opening" box on top of it
  });
  o.querySelector(".ssrch").addEventListener("input", e => { const q = e.target.value.trim().toLowerCase(); o.querySelectorAll(".srow").forEach(r => { r.style.display = !q || r.dataset.n.indexOf(q) >= 0 ? "" : "none"; }); });
  document.body.appendChild(o);
}

const SAMPLE = {
  agent: { name: "James" },
  requests: [
    { id: 1, title: "Send seller disclosure", addr: "22 Pine Rd, Warwick RI", status: "wait", va: "Janette", ask: "Janette asked: Which email should I send it to?", upd: "", waitSince: Date.now() - (3 * 60 + 12) * 6e4,
      hist: [[new Date("2026-12-01T09:05:00-05:00").getTime(), "You sent the request"], [new Date("2026-12-01T09:40:00-05:00").getTime(), "Janette picked it up"], [new Date("2026-12-01T14:20:00-05:00").getTime(), "Janette sent the seller disclosure draft to the attorney"], [Date.now() - (3 * 60 + 12) * 6e4, "Janette asked you: Which email should I send it to?"]] },
    { id: 2, title: "Order smoke inspection", addr: "14 Elm St, Cranston RI", status: "prog", va: "Jordan", upd: "Scheduled for Fri 12/04, 10 AM",
      hist: [[new Date("2026-12-02T15:10:00-05:00").getTime(), "You sent the request"], [new Date("2026-12-02T15:25:00-05:00").getTime(), "Jordan picked it up"], [new Date("2026-12-03T08:00:00-05:00").getTime(), "Jordan scheduled the inspection for Fri 12/04, 10 AM"]] },
    { id: 3, title: "Update listing price", addr: "9 Oak Ave, Providence RI", status: "done", va: "Stephen", upd: "Completed Mon 12/01 · Price now $389,900",
      hist: [[new Date("2026-11-30T11:00:00-05:00").getTime(), "You sent the request"], [new Date("2026-11-30T11:12:00-05:00").getTime(), "Stephen picked it up"], [new Date("2026-12-01T09:30:00-05:00").getTime(), "Stephen changed the price to $389,900 in MLS and TransactionDesk"], [new Date("2026-12-01T09:42:00-05:00").getTime(), "Stephen marked it Done"]] }
  ],
  deals: [
    { addr: "14 Elm St, Cranston RI", st: "uc", side: "Buy", price: "$342,000", dl: "Closing", date: "12/18/2026", agent: "James", va: "Jordan", stage: "Under Contract",
      groups: [
        ["Key Dates", [["Contract signed", "11/12/2026"], ["Inspection", "11/20/2026"], ["Appraisal", ""], ["Financing commitment", "12/03/2026"], ["Closing", "12/18/2026"]]],
        ["Price and Money", [["Purchase price", "$342,000"], ["Escrow deposit", "$5,000"], ["Seller credit", ""]]],
        ["People", [["Seller agent", "Pat Lee (sample)"], ["Lender", "Sample Mortgage Co."], ["Buyer attorney", ""]]],
        ["Property", [["Type", "Single family"], ["Links", "Transaction Desk"]]]],
      tasks: [["Schedule final walkthrough", "12/16/2026", "Jordan"], ["Send closing disclosure to attorney", "12/10/2026", "Jordan"], ["Confirm utilities transfer", "12/14/2026", "Cherry"]],
      act: [["Wed 12/02", "Jordan", "Smoke inspection ordered"], ["Mon 11/30", "Cherry", "Financing commitment received"], ["Thu 11/12", "Jordan", "Contract uploaded"]] },
    { addr: "22 Pine Rd, Warwick RI", st: "uc", side: "List", price: "$415,000", dl: "Closing", date: "12/22/2026", agent: "James", va: "Janette", stage: "Under Contract",
      groups: [
        ["Key Dates", [["Contract signed", "11/20/2026"], ["Inspection", "11/27/2026"], ["Appraisal", "12/08/2026"], ["Closing", "12/22/2026"]]],
        ["Price and Money", [["List price", "$415,000"], ["Sale price", "$410,000"], ["Escrow deposit", "$5,000"]]],
        ["People", [["Buyer agent", "Sam Ortiz (sample)"], ["Seller attorney", "Rossi Law (sample)"], ["Lender", ""]]],
        ["Property", [["Type", "Single family"], ["Links", "Transaction Desk"]]]],
      tasks: [["Send seller disclosure", "12/03/2026", "Janette"], ["Order payoff letter", "12/10/2026", "Janette"]],
      act: [["Tue 12/01", "Janette", "Asked you which email to send the seller disclosure to"], ["Fri 11/27", "Stephen", "Inspection completed"], ["Fri 11/20", "Janette", "Contract uploaded"]] },
    { addr: "9 Oak Ave, Providence RI", st: "act", side: "List", price: "$389,900", dl: "Listed", date: "11/05/2026", agent: "James", va: "Stephen", stage: "Active",
      groups: [
        ["Key Dates", [["Listing agreement", "10/20/2026"], ["Active date", "11/05/2026"], ["Open house", "11/14/2026"], ["Expiration", "04/20/2027"]]],
        ["Listing price", [["List price", "$389,900"], ["Previous price", "$399,000"]]],
        ["Listing info", [["MLS #", ""], ["Days on market", "28"], ["Type", "Condo"], ["Links", "Transaction Desk"]]]],
      tasks: [["Review showing feedback", "12/07/2026", "Stephen"]],
      act: [["Mon 12/01", "Stephen", "Price changed to $389,900"], ["Sat 11/14", "Stephen", "Open house posted"]] },
    { addr: "71 Bay St, Narragansett RI", st: "soon", side: "Buy", price: "$528,000", dl: "Closing", date: "12/04/2026", agent: "James", va: "Cherry", stage: "Closing soon",
      groups: [
        ["Key Dates", [["Contract signed", "10/28/2026"], ["Inspection", "11/05/2026"], ["Closing", "12/04/2026"]]],
        ["Price and Money", [["Purchase price", "$528,000"], ["Escrow deposit", "$10,000"]]],
        ["People", [["Lender", "Sample Bank"], ["Buyer attorney", "Gray Law (sample)"]]]],
      tasks: [["Final walkthrough", "12/03/2026", "Cherry"], ["Confirm wire instructions with attorney", "12/03/2026", "Cherry"]],
      act: [["Wed 12/02", "Cherry", "Clear to close received"], ["Mon 11/30", "Cherry", "Appraisal received"]] }
  ],
  prod: {
    year: 2026, level: "Level 6", split: "75/25", since: "Sep 2021",
    kpi: [["Closed (sales + rental)", "16", "15 sales · 1 rental"], ["Volume (sale)", "$6.78M", "15 sales in 2026"], ["Net (sales + referrals)", "$105,489", "Lead agent net + referral"],
          ["Under contract", "1", "$380K pending"], ["Active listings", "3", ""], ["Avg days on market", "60", "106.2% sale-to-list"]],
    unitsByMonth: [0, 3, 2, 3, 3, 1, 3, 1, 1, 0, 3, 0],
    volByMonth: [0, 0.8, 0.5, 1.2, 0.9, 0.7, 0.9, 0.3, 0.2, 0, 1.3, 0],
    ucStage: [["Closing Prep", 1]], listStage: [["Listing Prep", 2], ["Coming Soon", 0], ["Active Listing", 1]],
    mix: [["Buy", 13], ["List", 4], ["Referral", 1]],
    area: [["Colchester CT", 2], ["Norwich CT", 2], ["Berlin CT", 1], ["West Haven CT", 1], ["Other", 9]],
    deadlines: [["12/03/2026", "Closing · 64 Broadway Street"]],
    years: [["2026", 16, "$6.78M", 12, 4, 1, "$105,489"], ["2025", 25.5, "$10.18M", 17, 10, 0, "$129,011"], ["2024", 24, "$5.95M", 17, 7, 0, "$80,470"], ["2023", 16, "$3.98M", 12, 4, 0, "—"], ["2022", 16, "$2.87M", 9, 11, 0, "—"]]
  },
  va: { date: "Today, Tue 12/01 · Eastern time", list: [
    { n: "Jennifer", on: true, time: "2 PM - 10 PM", note: "Ends in 6h 30m", brk: "Break 6 PM - 6:30 PM", pct: 20 },
    { n: "Jordan", on: true, onBreak: true, back: "3:00 PM", time: "9 AM - 5 PM", note: "Shift ends 5 PM", brk: "Break 2:30 PM - 3:00 PM", pct: 80 },
    { n: "Cherry", on: true, time: "11 AM - 7 PM", note: "Ends in 3h 30m", brk: "", pct: 50 },
    { n: "Stephen", on: true, time: "10 AM - 6 PM", note: "Ends in 2h 30m", brk: "Break 2 PM - 2:30 PM", pct: 70 },
    { n: "Janette", on: false }
  ] }
};

const ago = ms => { const m = Math.floor((Date.now() - ms) / 6e4); if (m < 60) return m + " min"; const h = Math.floor(m / 60); if (h < 24) return h + (h === 1 ? " hour" : " hours"); const d = Math.floor(h / 24); return d + (d === 1 ? " day" : " days"); };
const waitHrs = ms => (Date.now() - ms) / 36e5;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ini = n => n.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const PHOTO = { Kate: "agents/kate.jpg", James: "agents/james-feeney.jpg", Emily: "agents/emily.jpg", Danielle: "agents/danielle.jpg", Kelda: "agents/kelda.jpg", Gary: "agents/gary.jpg", Naomi: "agents/naomi.jpg", Kaprece: "agents/kaprece.jpg", Rainer: "agents/rainer.jpg", Raelynn: "agents/raelynn.jpg", Monique: "agents/monique.jpg", Amanda: "agents/amanda.jpg", Heather: "agents/heather.jpg", Dawn: "agents/dawn.jpg", Cole: "agents/cole.jpg", "Michelle Sireci": "agents/michelle-sireci.jpg", Alan: "agents/alan.jpg", David: "agents/david-cappucci.jpg", Keith: "agents/keith.jpg", Tara: "agents/tara.jpg", Alana: "agents/alana-chaffee.jpg", Ashley: "agents/ashley-bowne.jpg", Brendan: "agents/brendan-nolty.jpg", CJ: "agents/cj-tudino.jpg", "Michelle Calash": "agents/michelle-calash.jpg", "Alan Yick": "agents/alan.jpg", Jennifer: "va/jen.jpg", Jen: "va/jen.jpg", Stephen: "va/stephen.jpg", Jordan: "va/jordan.jpg", Cherry: "va/cherry.jpg", Janette: "va/janette.jpg", Janet: "va/janette.jpg" };
const VAORD = ["jordan", "janette", "janet", "stephen", "cherry", "jen", "jennifer"];
const vaLine = x => (x.state === "break" || x.onBreak || x.state === "on" || (!x.state && x.on)) ? 0 : 1;
const vaRank = n => { const i = VAORD.indexOf(String(n).trim().split(/\s+/)[0].toLowerCase()); return i < 0 ? 50 : i; };
const splitCls = sp => { const n = parseInt(String(sp), 10); return n >= 90 ? "sp4" : n >= 80 ? "sp3" : n >= 70 ? "sp2" : "sp1"; };
const photoFor = n => PHOTO[n] || PHOTO[String(n).split(/\s+/)[0]];
const av = (n, c = "") => photoFor(n) ? `<div class="av ${c}"><img src="${photoFor(n)}" alt="${esc(n)}"></div>` : `<div class="av ${c}">${esc(ini(n))}</div>`;
let latest = "";
const pill = { new: ["p-prog", "Sent"], wait: ["p-wait", "Waiting on you"], prog: ["p-prog", "In progress"], done: ["p-done", "Done"],
  uc: ["p-uc", "Under Contract"], act: ["p-act", "Active"], soon: ["p-soon", "Closing soon"] };

let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; render(); });
window.addEventListener("appinstalled", () => { deferredInstall = null; render(); sendOpen(true); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }

/* ---- Goals (stored on this phone/app, not in KOS). Formulas are written out in the chat for review. ---- */
let goalTab = "me";
function setGoalTab(t) { goalTab = t; render(); if (t === "agents") loadAgentGoals(); }
const loadCard = (what, fn) => `<div class="card" style="cursor:default"><div class="t">Loading ${what}…</div><div class="slow"><div class="s">Taking longer than usual. Check your connection.</div><button class="btn" onclick="${fn || "retryLoad()"}">Retry</button></div></div>`;
const errCard = what => `<div class="card" style="cursor:default"><div class="t">Unable to load ${what}.</div><div class="s">Tap to retry.</div><button class="btn pri" onclick="retryLoad()">Retry</button></div>`;
function retryLoad() { ["todos", "brain"].forEach(k => { if (SAMPLE[k] && !Array.isArray(SAMPLE[k])) SAMPLE[k] = null; }); ["agentsG", "brokG"].forEach(k => { if (SAMPLE[k] && SAMPLE[k].err) SAMPLE[k] = null; }); render(); }
async function loadAgentGoals() { try { const r = await call({ action: "agentGoals" }); if (r && r.ok) { SAMPLE.agentsG = { list: r.agents || [], edit: !!r.canEdit }; } else SAMPLE.agentsG = { err: true, list: [] }; } catch (e) { SAMPLE.agentsG = { err: true, list: [] }; } saveSnap(); if (location.hash === "#/goal" || (prodTab === "team" && location.hash === "#/production")) render(); }
async function editAgentGoal(i) {
  const g = SAMPLE.agentsG; if (!g || !g.edit) return; const a = g.list[i]; if (!a) return;
  const u = prompt("Units goal for " + a.name + " (leave empty to remove the goal)", a.goalU || ""); if (u === null) return;
  if (String(u).trim() === "" || Number(u) === 0) { if (!confirm("Remove the goal for " + a.name + "?")) return; const rr = await call({ action: "clearAgentGoal", name: a.name }); if (rr && rr.ok) loadAgentGoals(); else alert("Could not remove. Try again."); return; }
  const v = prompt("Volume goal for " + a.name + " (numbers only, like 4000000)", a.goalV || ""); if (v === null) return;
  const r = await call({ action: "setAgentGoal", name: a.name, u: Number(u), v: Number(String(v).replace(/[^0-9.]/g, "")) });
  if (r && r.ok) loadAgentGoals(); else alert("Could not save. Check the numbers.");
}
function goalTabs(on) { const t = [["me", "Personal"], ["team", "Team"], ["agents", "Agents"]]; return `<div class="gtabs">${t.map(x => `<button class="${on === x[0] ? "on" : ""}" onclick="setGoalTab('${x[0]}')">${x[1]}</button>`).join("")}</div>`; }
let prodTab = "me", teamSort = { k: "v", dir: -1 };
function setTeamSort(k) { teamSort = teamSort.k === k ? { k, dir: -teamSort.dir } : { k, dir: k === "name" ? 1 : -1 }; render(); }
function setProdTab(t) { prodTab = t; render(); if (t === "team" && !SAMPLE.agentsG) loadAgentGoals(); if (t === "brok" && !SAMPLE.brokG) loadBrok(); }
async function loadTodos() { try { const r = await call({ action: "todos" }); SAMPLE.todos = r && r.ok ? r.todos : { err: true }; } catch (e) { SAMPLE.todos = { err: true }; } render(); }
async function loadBrok() { try { const r = await call({ action: "brokerage" }); SAMPLE.brokG = r && r.ok ? Object.assign({}, r.brokerage, { at: Date.now() }) : { err: true, list: [] }; } catch (e) { SAMPLE.brokG = { err: true, list: [] }; } saveSnap(); if (prodTab === "brok") render(); }
function brokProdView() {
  const g = SAMPLE.brokG;
  if (!g) { loadBrok(); return loadCard("brokerage production"); }
  if (g.err) return errCard("brokerage production");
  const n1 = x => String(Math.round(x * 10) / 10);
  const list = g.list.filter(a => (a.u || 0) > 0 || (a.v || 0) > 0).slice().sort((a, b) => teamSort.k === "name" ? teamSort.dir * String(a.name).localeCompare(String(b.name)) : teamSort.dir * ((a[teamSort.k] || 0) - (b[teamSort.k] || 0)));
  const arr = k => teamSort.k === k ? (teamSort.dir > 0 ? " ▲" : " ▼") : "";
  const hb = (k, l) => `<button class="shd ${teamSort.k === k ? "on" : ""}" onclick="setTeamSort('${k}')">${l}${arr(k)}</button>`;
  const gs = ' style="grid-template-columns:1.6fr .6fr 1fr"';
  const rows = list.map(a => `<div class="trow"${gs}>${agentName(a.name)}<span>${n1(a.u || 0)}</span><span>${moneyS(a.v || 0)}</span></div>`).join("");
  const at = g.updated || "", Y = g.year || new Date().getFullYear();
  const stale = (() => { const m = at.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m && (Date.now() - new Date(+m[3], +m[1] - 1, +m[2]).getTime()) / 864e5 > 7; })();
  const card = (title, kind, u, v) => `<div class="card pcard" onclick="showTeamList('${kind}')"><div class="gh2">${title}</div><div class="pk"><div class="pbox"><div><div class="pl">Units</div><div class="pv1">${n1(u || 0)}</div></div></div><div class="pbox"><div><div class="pl">Volume</div><div class="pv1">${moneyS(v || 0)}</div></div></div></div><div class="ptap">Tap to see details ›</div></div>`;
  return (stale ? `<div class="pwarn">⚠ Brokerage data may be outdated (last updated ${at})</div>` : "") + card("Brokerage under contract", "brokuc", g.ucUnits, g.ucVolume) + card("Brokerage sold · " + Y, "brok", g.units, g.volume) + `<div class="card" style="padding:8px 12px"><div class="trow thd"${gs}>${hb("name", "Agent")}${hb("u", "Units")}${hb("v", "Volume")}</div>${rows || `<div class="s" style="padding:10px 0">No closed sales yet this year.</div>`}<div class="trow ttot"${gs}><b>Total</b><span>${n1(g.units || 0)}</span><span>${moneyS(g.volume || 0)}</span></div></div><div class="pdisc">Not real-time data.${at ? ` Last updated: ${at}` : ""}<br>Closed sales only, ${Y}.</div>`;
}
function teamProdView() {
  const g = SAMPLE.agentsG;
  if (!g) { loadAgentGoals(); return loadCard("the team"); }
  if (g.err) return errCard("the team");
  const list = g.list.filter(a => (a.u || 0) > 0 || (a.v || 0) > 0 || (a.ce || 0) > 0).slice().sort((a, b) => teamSort.k === "name" ? teamSort.dir * String(a.name).localeCompare(String(b.name)) : teamSort.dir * ((a[teamSort.k] || 0) - (b[teamSort.k] || 0)));
  const arr = k => teamSort.k === k ? (teamSort.dir > 0 ? " ▲" : " ▼") : "";
  const hb = (k, l) => `<button class="shd ${teamSort.k === k ? "on" : ""}" onclick="setTeamSort('${k}')">${l}${arr(k)}</button>`;
  const n1 = x => String(Math.round(x * 10) / 10);
  const ce = g.list.some(a => a.ce !== undefined), gs = ce ? "" : ' style="grid-template-columns:1.6fr .6fr 1fr"';
  const rows = list.map(a => `<div class="trow"${gs}>${agentName(a.name)}<span>${n1(a.u || 0)}</span><span>${moneyS(a.v || 0)}</span>${ce ? `<span>${moneyS(a.ce || 0)}</span>` : ""}</div>`).join("");
  const T = SAMPLE.team, soldU = T ? (T.units || 0) : list.reduce((t, a) => t + (a.u || 0), 0), soldV = T ? (T.volume || 0) : list.reduce((t, a) => t + (a.v || 0), 0);
  const gU = T && T.goalU, gV = T && T.goalV, pc = (x, y) => y ? Math.round(x / y * 100) + "%" : "";
  const ring = (x, y) => { const p = y ? Math.round(x / y * 100) : 0; return `<div class="pring" style="background:conic-gradient(var(--teal) ${Math.min(100, p) * 3.6}deg,#d6e4e3 0)"><b>${p}%</b></div>`; };
  const kos = `<div class="card pcard" onclick="showTeamList('uc')"><div class="gh2">Team under contract</div><div class="pk"><div class="pbox"><div class="pl">Units</div><div class="pv1">${n1(T.ucUnits || 0)}</div></div><div class="pbox"><div class="pl">Volume</div><div class="pv1">${moneyS(T.ucVolume || 0)}</div></div></div><div class="ptap">Tap to see details ›</div></div>`;
  const sold = `<div class="card pcard" onclick="showTeamList('sold')"><div class="gh2">Team sold · ${g.year || new Date().getFullYear()}${gU || gV ? `<span class="pgoal">Goal ${gV ? moneyS(gV) : ""}${gU && gV ? " | " : ""}${gU ? gU + " units" : ""}</span>` : ""}</div><div class="pk"><div class="pbox">${gU ? ring(soldU, gU) : ""}<div><div class="pl">Units</div><div class="pv1">${n1(soldU)}</div>${gU ? `<div class="s">of ${gU} units</div>` : ""}</div></div><div class="pbox">${gV ? ring(soldV, gV) : ""}<div><div class="pl">Volume</div><div class="pv1">${moneyS(soldV)}</div>${gV ? (soldV >= gV ? `<span class="pbdg">★ Goal reached</span>` : `<div class="s">of ${moneyS(gV)}</div>`) : ""}</div></div></div><div class="ptap">Tap to see details ›</div></div>`;
  return (T ? kos : "") + sold + `<div class="card" style="padding:8px 12px"><div class="trow thd"${gs}>${hb("name", "Agent")}${hb("u", "Units")}${hb("v", "Volume")}${ce ? hb("ce", "Commission") : ""}</div>${rows || `<div class="s" style="padding:10px 0">No closed sales yet this year.</div>`}${list.length ? `<div class="trow ttot"${gs}><b>Total</b><span>${n1(list.reduce((t, a) => t + (a.u || 0), 0))}</span><span>${moneyS(list.reduce((t, a) => t + (a.v || 0), 0))}</span>${ce ? `<span>${moneyS(list.reduce((t, a) => t + (a.ce || 0), 0))}</span>` : ""}</div>` : ""}</div><div class="s" style="padding:8px 0">Closed sales only, this year. Tap a heading to sort; tap again to reverse.</div>`;
}
function agentsView() {
  const g = SAMPLE.agentsG;
  if (!g) { loadAgentGoals(); return loadCard("agents"); }
  if (g.err) return errCard("the agents");
  const col = (v, x) => v >= x ? "#2e9e5b" : "#c9645a", txt = (v, x) => v >= x ? "#1d7a44" : "#b0453b";
  const bar = (v, x) => `<div class="gbar" style="margin:3px 0"><i style="width:${Math.min(100, v / x * 100)}%;background:${col(v, x)}"></i></div>`;
  const cell = (v, x, fmt) => x ? `<div><div class="s" style="color:${txt(v, x)}">${fmt(v)} of ${fmt(x)}</div>${bar(v, x)}</div>` : `<div><div class="s" style="color:#444">${fmt(v)}</div><div class="s" style="font-size:10px;color:#999">No goal set</div></div>`;
  const n1 = x => String(Math.round(x * 10) / 10);
  const com = a => a.goalC ? cell(a.ce || 0, a.goalC, moneyS) : `<div><div class="s" style="color:#444">${moneyS(a.ce || 0)}</div><div class="s" style="font-size:10px;color:#999">No goal set</div></div>`;
  const rows = g.list.map((a, i) => `<div class="arow" ${g.edit ? `onclick="editAgentGoal(${i})"` : ""}><b>${esc(a.name)}</b>${cell(a.u, a.goalU, n1)}${cell(a.v, a.goalV, moneyS)}${com(a)}</div>`).join("");
  return `<div class="card" style="padding:8px 12px"><div class="arow ahd"><span>Agent</span><span>Units</span><span>Volume</span><span>Commission</span></div>${rows}</div><div class="s" style="padding:8px 0">${g.edit ? "Tap an agent to set or change the goal. " : ""}Closed sales only, this year.</div>`;
}
const goalKey = () => "goal:" + (AUTH.viewAs || AUTH.name || SAMPLE.agent.full || "x");
function getGoal() { const g = SAMPLE.goal; return g && g.u > 0 && g.v > 0 ? g : null; }
/* 12/22: goals are linked with the KOS dashboard. From October the goal being set is next year's (goalYear), same as KOS. */
function takeGoal(j) { SAMPLE.goal = j.goal || null; SAMPLE.goalNext = j.next || null; SAMPLE.goalYear = j.goalYear || null; }
const setYear = () => SAMPLE.goalYear || (SAMPLE.prod || {}).year || new Date().getFullYear();
const nextOn = () => !!SAMPLE.goalYear && SAMPLE.goalYear > ((SAMPLE.prod || {}).year || new Date().getFullYear());
const goalBtns = y => `<button class="btn" onclick="editGoal()">Change my ${y} goals</button><button class="btn" style="margin-top:8px;color:#b0453b" onclick="removeGoal()">Remove my ${y} goals</button>`;
function nextGoalCard() {
  const n = SAMPLE.goalNext; if (!n) return "";
  const r = (a, b) => `<div class="hist"><span>${a}</span><b>${b}</b></div>`;
  return `<div class="card"><div class="gh2">My ${n.y} goal</div>${n.u ? r("Units", n.u) : ""}${n.v ? r("Volume", money0(n.v)) : ""}${n.c ? r("Commission", money0(n.c)) : ""}<div class="s" style="margin-top:6px">Same as your goal in the KOS dashboard.</div></div>`;
}
async function saveGoal() { const u = parseFloat($("#gU").value), v = parseFloat($("#gV").value), c = parseFloat($("#gC").value) || 0; if (!(u > 0) || !(v > 0)) { toast("Please enter your units and volume goals."); return; } if (c < 0) { toast("Please check your commission goal."); return; } toast("Saving…"); try { const j = await call({ action: "setGoal", u, v, c, y: SAMPLE.goalYear || undefined }); if (j && j.ok) { takeGoal(j); window.GOAL_EDIT = false; saveSnap(); } else { toast("Could not save. Try again."); return; } } catch (e) { toast("Could not save. Check your connection."); return; } render(); }
function editGoal() { window.GOAL_EDIT = true; render(); window.scrollTo(0, 0); }
async function removeGoal() { if (!confirm(`Remove your ${setYear()} goals? They will also be removed in the KOS dashboard.`)) return; try { const j = await call({ action: "clearGoal", y: SAMPLE.goalYear || undefined }); if (j && j.ok) { takeGoal(j); saveSnap(); render(); } else toast("Could not remove. Try again."); } catch (e) { toast("Could not remove. Check your connection."); } }
const yearFrac = () => { const n = new Date(), a = new Date(n.getFullYear(), 0, 1), b = new Date(n.getFullYear() + 1, 0, 1); return Math.min(1, Math.max(0.01, (n - a) / (b - a))); };
const money0 = n => "$" + Math.round(n).toLocaleString("en-US");
const moneyS = n => n >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M" : n >= 1000 ? "$" + Math.round(n / 1000) + "K" : money0(n);
function myStats(g) {
  const p = SAMPLE.prod, cl = p.closed || [], uc = p.ucList || [];
  const du = cl.reduce((a, c) => a + (c.gu !== undefined ? c.gu : c.units), 0), dv = cl.reduce((a, c) => a + (c.gv !== undefined ? c.gv : c.vol), 0);
  const num = x => parseFloat(String(x || "").replace(/[^0-9.]/g, "")) || 0;
  const ucU = uc.reduce((a, c) => a + (c.units !== undefined ? c.units : 1), 0), ucV = uc.reduce((a, c) => a + (c.vol !== undefined ? c.vol : num(c.price)), 0); // units = Sides, volume = Volume column
  const ly = (p.ylist || []).find(y => y.y === p.year - 1), today = new Date(); today.setHours(0, 0, 0, 0);
  const soon = uc.filter(c => { const m = String(c.date || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return false; const d = new Date(+m[3], +m[1] - 1, +m[2]), k = (d - today) / 864e5; return k >= 0 && k <= 30; }).length;
  return { gu: g.u, gv: g.v, gc: p.net ? g.c || 0 : 0, c: num((p.net || [])[0]), u: du, v: dv, ucU, ucV, act: (p.actList || []).length, ly: ly ? { u: ly.u, v: ly.v } : null, soon };
}
function teamStats() { const t = SAMPLE.team; return { gu: t.goalU, gv: t.goalV, u: t.units, v: t.volume, ucU: t.ucUnits || 0, ucV: t.ucVolume || 0, act: t.active || 0, ly: t.lastYear || null }; }
function goalSummary() {
  const p = SAMPLE.prod; if (!p || !p.closed) return SAMPLE.team ? "Team goal" : "Tap to open";
  const g = getGoal(), nx = SAMPLE.goalNext; if (!g) return nx ? nx.y + ": " + [nx.u ? nx.u + " units" : "", nx.v ? moneyS(nx.v) : ""].filter(Boolean).join(" · ") : "Set your " + setYear() + " goal";
  const s = myStats(g), pace = g.u * yearFrac(), d = s.u - pace;
  const hit = s.u >= g.u && s.v >= g.v;
  return (hit ? "⭐ " : "") + fU1(s.u) + " of " + g.u + " · " + (hit ? "goal reached" : d >= 0 ? "ahead of pace" : "behind pace");
}
const fU1 = n => (Math.round(n * 10) / 10) + (n === 1 ? " unit" : " units");
function goalBody(s, team) {
  const t = yearFrac(), paceU = s.gu * t, dU = s.u - paceU;
  const pctU = Math.round(Math.min(100, s.u / s.gu * 100)), pctV = Math.round(Math.min(100, s.v / s.gv * 100)), should = Math.round(t * 100);
  const needU = Math.max(0, s.gu - s.u), needV = Math.max(0, s.gv - s.v);
  const toFindU = Math.max(0, needU - s.ucU), toFindV = Math.max(0, needV - s.ucV);
  const dl = n => (Math.round(n * 10) / 10) + (Math.round(n * 10) / 10 === 1 ? " deal" : " deals");
  const n = new Date(), md = String(n.getMonth() + 1).padStart(2, "0") + "/" + String(n.getDate()).padStart(2, "0");
  const status = dU >= 0.5 ? ["Ahead of pace", "ok", `${dl(dU)} ahead as of ${md}`] : dU > -0.5 ? ["On pace", "ok", `Right on pace as of ${md}`] : dU > -1.5 ? ["Almost on pace", "warn", `${dl(-dU)} behind as of ${md}`] : ["Behind pace", "bad", `${dl(-dU)} behind as of ${md}`];
  const dial = `<svg class="gic64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${s.u >= s.gu && s.v >= s.gv ? "#dff3e6" : "#f8dcd8"}"/><circle cx="32" cy="32" r="20" fill="none" stroke="#d9a233" stroke-width="4"/><circle cx="32" cy="32" r="11" fill="none" stroke="#d9a233" stroke-width="4"/><circle cx="32" cy="32" r="3.5" fill="#d9a233"/><path d="M32 32L50 14" stroke="#26343a" stroke-width="3" stroke-linecap="round"/></svg>`;
  const bar = (pct, col) => `<div class="gbar"><i style="width:${pct}%;background:${col}"></i><u style="left:${should}%"></u></div>`;
  const sIc = (bg, body) => `<svg class="gic" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="${bg}"/>${body}</svg>`;
  const ico = {
    doc: sIc("#dfe9f6", '<path d="M10 8h9l4 4v12H10z" fill="none" stroke="#2f5d9e" stroke-width="2.2" stroke-linejoin="round"/><path d="M13 17h7M13 21h5" stroke="#2f5d9e" stroke-width="2" stroke-linecap="round"/>'),
    cal: sIc("#dff3e6", '<rect x="8" y="9" width="16" height="15" rx="2" fill="none" stroke="#1d6b3c" stroke-width="2.2"/><path d="M8 14h16M12 6v5M20 6v5" stroke="#1d6b3c" stroke-width="2.2" stroke-linecap="round"/>'),
    usd: sIc("#dff3e6", '<path d="M16 7v18M20 11h-6a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6h-7" fill="none" stroke="#1d6b3c" stroke-width="2.2" stroke-linecap="round"/>'),
    clk: sIc("#fdf0d8", '<circle cx="16" cy="16" r="9" fill="none" stroke="#b9791a" stroke-width="2.2"/><path d="M16 11v5l3 2" fill="none" stroke="#b9791a" stroke-width="2.4" stroke-linecap="round"/>')
  };
  const row = (a, b) => `<div class="hist"><span>${a}</span><b>${b}</b></div>`;
  const rec = (i, html) => `<div class="rec">${ico[i]}<div>${html}</div></div>`;
  const avgNow = s.u ? s.v / s.u : (s.ly && s.ly.u ? s.ly.v / s.ly.u : 0), avgNeed = needU ? needV / needU : 0;
  const hist = [];
  if (s.ly && s.ly.u) { hist.push(row("Last year you closed", dl(s.ly.u))); hist.push(row("Last year's volume", moneyS(s.ly.v))); hist.push(row("Your average sale", moneyS(s.ly.v / s.ly.u))); }
  else if (s.u) hist.push(row("Your average sale this year", moneyS(avgNow)));
  const recs = [];
  if (needU) recs.push(rec("doc", toFindU ? `Get <b>${dl(toFindU)} more under contract</b> soon. Deals that go under contract late in the year may close in January.` : `All the deals you still need are already under contract. <b>Keep them on track to close.</b>`));
  else recs.push(rec("doc", `You reached your deal goal. <b>Keep going</b>.`));
  if (needV && needU) recs.push(rec("usd", `To reach ${moneyS(s.gv)}, aim for deals near <b>${moneyS(avgNeed)}</b>.${avgNow ? ` Your average is ${moneyS(avgNow)}${avgNow < avgNeed ? ", so look at higher-priced listings." : ", so you are on track."}` : ""}`));
  else if (needV) recs.push(rec("usd", `You still need <b>${moneyS(needV)}</b> in volume to reach ${moneyS(s.gv)}.`));
  else recs.push(rec("usd", `You reached your volume goal.`));
  if (s.act) recs.push(rec("cal", `You have <b>${s.act} active listing${s.act === 1 ? "" : "s"}</b>. Each one that goes under contract moves you closer.`));
  if (s.soon !== undefined) recs.push(rec("clk", s.soon ? `You have <b>${s.soon} closing${s.soon === 1 ? "" : "s"} in the next 30 days</b>. Keep ${s.soon === 1 ? "it" : "them"} on time. Check My deals.` : `<b>No closings in the next 30 days.</b> Look at what is under contract and help it move.`));
  const both = s.u >= s.gu && s.v >= s.gv;
  const star = `<svg class="gstar" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#f6d77a" stroke="#d9a233" stroke-width="2"/><path d="M16 6l3 6.3 6.9.9-5 4.8 1.3 6.8L16 21.5 9.8 24.8l1.3-6.8-5-4.8 6.9-.9z" fill="#fff8e1" stroke="#b9791a" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  const medal = `<svg class="gmedal" viewBox="0 0 48 64"><path d="M10 2h10l6 18H16zM38 2H28l-6 18h10z" fill="#2e9e5b"/><circle cx="24" cy="42" r="17" fill="#f6d77a" stroke="#d9a233" stroke-width="3"/><circle cx="24" cy="42" r="11.5" fill="none" stroke="#d9a233" stroke-width="1.5"/><path d="M24 33l2.6 5.5 6 .8-4.4 4.2 1.1 6L24 46.5 18.7 49.5l1.1-6-4.4-4.2 6-.8z" fill="#fff8e1" stroke="#b9791a" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
  return `<div class="card gcard" style="border-color:${both ? "#2e9e5b" : "#e3b3ad"};background:${both ? "#eef8f1" : "#fdf3f1"}">${both ? medal : dial}<div class="gt" style="color:${both ? "#1d7a44" : "#b0453b"}">${both ? "Goal reached" : status[0]}</div><div class="s">${status[2]}</div></div>
    <div class="two"><div class="card gc2" style="border-color:${s.u >= s.gu ? "#2e9e5b" : "#e3b3ad"}">${s.u >= s.gu ? star : ""}<div class="s">${team ? "Team units goal" : "Units goal"}</div><div class="gbig" style="color:${s.u >= s.gu ? "#1d7a44" : "#b0453b"}">${Math.round(s.u * 10) / 10} <span class="s">of ${s.gu}</span></div>${bar(pctU, s.u >= s.gu ? "#2e9e5b" : "#c9645a")}<div class="s">${pctU}% · should be ${should}%</div></div>
    <div class="card gc2" style="border-color:${s.v >= s.gv ? "#2e9e5b" : "#e3b3ad"}">${s.v >= s.gv ? star : ""}<div class="s">${team ? "Team volume goal" : "Volume goal"}</div><div class="gbig" style="color:${s.v >= s.gv ? "#1d7a44" : "#b0453b"}">${moneyS(s.v)} <span class="s">of ${moneyS(s.gv)}</span></div>${bar(pctV, s.v >= s.gv ? "#2e9e5b" : "#c9645a")}<div class="s">${pctV}% · should be ${should}%</div></div></div>
    ${s.gc ? `<div class="card gc2" style="border-color:${s.c >= s.gc ? "#2e9e5b" : "#e3b3ad"}">${s.c >= s.gc ? star : ""}<div class="s">Commission goal</div><div class="gbig" style="color:${s.c >= s.gc ? "#1d7a44" : "#b0453b"}">${moneyS(s.c)} <span class="s">of ${moneyS(s.gc)}</span></div>${bar(Math.min(100, s.c / s.gc * 100), s.c >= s.gc ? "#2e9e5b" : "#c9645a")}<div class="s">${Math.round(Math.min(100, s.c / s.gc * 100))}% · should be ${should}%</div></div>` : ""}
    <div class="s" style="margin:4px 0 8px">Gold line = where you should be today</div>
    <div class="card"><div class="gh2">What is left to reach your goal</div>${row("Still to close", dl(needU) + " · " + moneyS(needV))}${row("Already under contract", dl(s.ucU) + " · " + moneyS(s.ucV))}${row("Still to find", dl(toFindU) + " · " + moneyS(toFindV))}</div>
    ${hist.length ? `<div class="card"><div class="gh2">${team ? "History" : "Your history says"}</div>${hist.join("")}</div>` : ""}
    <div class="card"><div class="gh2">How to catch up</div>${recs.join("")}</div>
    ${needU || needV ? `<div class="s" style="margin-bottom:8px">Reach both goals and you earn the trophy 🏆</div>` : `<div class="card gcard">${medal}<div class="gt" style="color:#1d7a44">🏆 You reached both goals!</div></div>`}
    ${team ? "" : nextOn() && !SAMPLE.goalNext ? `<button class="btn" onclick="editGoal()">Set my ${setYear()} goals</button>` : goalBtns(setYear())}
    <div class="s" style="padding:10px 0">Closed deals only, from KOS All Closed.</div>`;
}

function go(h) { // immediate "Opening…" feedback so a tap always feels registered
  const o = document.createElement("div"); o.className = "opening"; o.textContent = "Opening…"; ($('#phone')||document.body).appendChild(o);
  setTimeout(() => { try { history.pushState({ k: ((history.state && history.state.k) || 0) + 1 }, "", location.pathname + location.search + h); render(); } catch (e) { location.hash = h; } o.remove(); window.scrollTo(0, 0); }, 150);
}

function header(title) {
  return `<div class="hdr"><div class="bar"><button aria-label="Back" onclick="goBack()"><i>‹</i><u>Back</u></button><span>${title}</span><span class="rgrp">${AUTH.canViewAs ? SO_BTN : ""}</span></div>${asOfBar(true)}</div>`;
}

const asOfTxt = () => { if (!SAMPLE.asOf) return ""; const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(new Date(SAMPLE.asOf)).forEach(x => p[x.type] = x.value); return `Data updated ${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod} ET`; };
const asOfBar = (inner) => (asOfTxt() || inner) ? `<div class="asof${inner ? " withstf" : ""}"><span>${asOfTxt()}</span>${inner ? RF_BTN + staffBar() : ""}</div>` : "";
const RF_BTN = `<button class="rfh" aria-label="Refresh" onclick="refreshNow()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/></svg></button>`;
const SO_BTN = `<button class="sob" onclick="signOut()">Sign out</button>`;
const topBtns = () => RF_BTN + (AUTH.canViewAs ? `<button class="sob" onclick="signOut()">Sign out</button>` : "");
const attnLabel = e => e.kind === "birthday" ? "Birthday" : e.years + "-year work anniversary";
const attnIcon = e => e.kind === "birthday" ? "🎂" : e.milestone ? "🏆" : "🎉";
const gKey = e => [e.name, e.kind, e.on].join("|");
const GSENT = (() => { try { return JSON.parse(localStorage.getItem("gsent") || "{}"); } catch (x) { return {}; } })();
const gSent = e => e.sent || GSENT[gKey(e) + "|" + new Date().getFullYear()];
const GREET_ON = true; /* flip to true after the server can send email */
const gBtn = e => !GREET_ON || !AUTH.canViewAs ? "" : gSent(e)
  ? `<button class="amail sent" aria-label="Email sent" onclick="event.stopPropagation();openGreet('${esc(gKey(e)).replace(/'/g, "&#39;")}')"><span>&#9993;<i>&#10003;</i></span></button>`
  : `<button class="amail" aria-label="Send email" onclick="event.stopPropagation();openGreet('${esc(gKey(e)).replace(/'/g, "&#39;")}')"><span>&#9993;</span></button>`;
const attnRow = e => `<div class="arow"><span class="ae ${e.kind === "birthday" ? "b" : e.milestone ? "m" : "a"}">${attnIcon(e)}</span><span class="at"><b>${esc(e.name)}</b><small>${attnLabel(e)}${e.milestone ? " · milestone" : ""}${gSent(e) ? ` · <span class="gsent">Email sent</span>` : ""}</small></span>${gBtn(e)}<span class="aw ${e.days === 0 ? "td" : ""}">${e.days === 0 ? "TODAY" : e.days === -1 ? "YESTERDAY" : e.dow + " " + e.on}</span></div>`;
const gFind = k => { const a = SAMPLE.attn || {}; return [].concat(a.today || [], a.upcoming || [], a.past || []).find(e => gKey(e) === k); };
function openGreet(k) {
  const e = gFind(k); if (!e) return;
  const first = String(e.name).split(" ")[0], subj = e.kind === "birthday" ? `Happy Birthday, ${first}!` : `Happy Work Anniversary, ${first}!`;
  const old = document.getElementById("greetsheet"); if (old) old.remove();
  const d = document.createElement("div"); d.id = "greetsheet"; d.className = "ssheet";
  d.innerHTML = `<div class="sp gp"><div class="gtop"><b>Email ${esc(first)}</b><button class="gx" aria-label="Close">&#10005;</button></div>
    ${gSent(e) ? `<div class="gnote">An email was already sent to ${esc(first)}. You can send another.</div>` : ""}
    <label class="gl">Subject</label><input class="gin" id="gsub" value="${esc(subj)}">
    <label class="gl">Your message</label><textarea class="gin gta" id="gmsg" placeholder="Type your personal message here"></textarea>
    <label class="gl">Preview</label><div class="gprev" id="gprev"></div>
    <div class="gerr" id="gerr"></div>
    <div class="gbtns"><button class="gb" id="gcan">Cancel</button><button class="gb p" id="gsend">Send</button></div></div>`;
  document.body.appendChild(d);
  const sub = d.querySelector("#gsub"), msg = d.querySelector("#gmsg"), pv = d.querySelector("#gprev"), err = d.querySelector("#gerr"), snd = d.querySelector("#gsend");
  const upd = () => { pv.innerHTML = `<b>To: ${esc(e.name)}</b><br><b>${esc(sub.value)}</b><br><br>Hi ${esc(first)},<br><br>${msg.value.trim() ? esc(msg.value).replace(/\n/g, "<br>") : `<span class="gph">Your message will show here</span>`}`; };
  const close = () => d.remove();
  sub.oninput = msg.oninput = upd; upd();
  d.onclick = ev => { if (ev.target === d) close(); };
  d.querySelector(".gx").onclick = d.querySelector("#gcan").onclick = close;
  snd.onclick = async () => {
    err.textContent = ""; if (!msg.value.trim()) { err.textContent = "Please type your message first."; return; }
    snd.disabled = true; snd.textContent = "Sending…";
    try {
      const r = await call({ action: "greet", name: e.name, kind: e.kind, on: e.on, subject: sub.value.trim(), message: msg.value.trim() });
      if (r && r.ok) { e.sent = r.sentAt || new Date().toISOString(); GSENT[gKey(e) + "|" + new Date().getFullYear()] = e.sent; try { localStorage.setItem("gsent", JSON.stringify(GSENT)); } catch (x) {} close(); render(); }
      else { err.textContent = r && r.error === "NO_EMAIL" ? "No email address on file for " + first + "." : r && r.error === "NO_ACCESS" ? "You don't have access to send this." : "Could not send. Please try again."; snd.disabled = false; snd.textContent = "Send"; }
    } catch (x) { err.textContent = "Could not send. Please try again."; snd.disabled = false; snd.textContent = "Send"; }
  };
}
const attnUp = () => (SAMPLE.attn ? SAMPLE.attn.upcoming : []);
/* ---- Needs attention: one line on Home; tap = Deals & Requests (+ Birthdays & Anniversaries for admin). ----
   Sale / Lease forms come from the app server (only forms still waiting for THIS agent). The answer goes to the
   same Approve page service as the email buttons, so both routes update the same record and KOS is notified. */
const SF_API = "https://script.google.com/macros/s/AKfycbyQba2hLlGrhPQ6Qy6dVhRjPjFbiuQLHTqQr6wYGmfx8IGJ6YvFrkwblQF-yL7Gb6h1/exec";
/* My requests: tabs and dates (Jen, 12/16, mock-up A). Dates come from the request history; "-" when KOS has none. */
const reqGroup = x => x.status === "done" ? "done" : "pend";
const reqAt = (x, re) => { const h = (x.hist || []).filter(e => re.test(e[1])); return h.length ? h[h.length - 1][0] : 0; };
function reqDates(x, long) {
  const f = ms => !ms ? "&mdash;" : long ? fmtET(ms) : new Date(ms).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", year: "numeric" });
  const rows = [["Handled by", x.va ? esc(x.va) : "&mdash;"], ["Sent", f(x.at)], ["Assigned", f(reqAt(x, / picked it up$/))], ["Completed", f(x.status === "done" ? reqAt(x, / marked it Done$/) : 0)]];
  if (!long) return `<div class="rqline">${rows.map((r, i) => `<span><i>${["By", "Sent", "Assigned", "Done"][i]}</i>${r[1].replace(/\/\d{4}$/, "")}</span>`).join("")}</div>`;
  return `<dl class="rqd">${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join("")}</dl>`;
}
const sfForms = () => SAMPLE.forms || [];
const sfWaiting = () => (SAMPLE.requests || []).filter(r => r.status === "wait");
const bdayOn = () => isAdminHome() && !!SAMPLE.attn;
const bdayCount = () => bdayOn() ? SAMPLE.attn.today.length : 0; /* only today counts; upcoming ones stay in the list (Jen, 12/22) */
/* 12/22 (Jen): an agent with no goal yet (none in KOS either) sees a reminder here; it goes away once the goal is set. Not for staff or Alan. */
const goalAsk = () => !!SAMPLE.goalYear && !SAMPLE.team && !staffLook() && (AUTH.role === "agent" || !!AUTH.viewAs) && !(nextOn() ? SAMPLE.goalNext : getGoal());
const goalAskCard = () => `<button class="card warn" onclick="go('#/goal')"><div class="t">Set your ${SAMPLE.goalYear} goal</div><div class="s">You have not set your goal yet. Tap here to set it.</div></button>`;
/* ListTrac is set up (Jen, 12/23/2026): shows for 7 days or until the agent taps Got it on this phone. */
const ltSeen = () => { try { return JSON.parse(ls("ltSeen") || "[]"); } catch (e) { return []; } };
const ltList = () => { const s = ltSeen(); return (SAMPLE.lt || []).filter(x => !s.includes(x.id)); };
function ltOk(i) { const x = ltList()[i]; if (x) ls("ltSeen", JSON.stringify([x.id].concat(ltSeen()).slice(0, 60))); render(); }
const ltCard = (x, i) => `<div class="card"><div class="t">ListTrac is set up</div><div class="s">${esc(x.addr)}</div><div class="s">${[x.price, x.stage, x.seller].filter(Boolean).map(esc).join(" · ")}</div><div class="s" style="margin-top:10px"><b>What ListTrac does</b></div><ul class="s" style="margin:4px 0 8px;padding-left:18px"><li>Sends your seller an automatic email report every week.</li><li>Shows how the listing is doing online, such as views and inquiries.</li><li>You will be CC'd, so you see the same report.</li></ul><div class="s">${new Date(x.at).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" })}</div><button class="btn" onclick="ltOk(${i})">Got it</button></div>`;
/* Client type: the agent confirms the buyer type when a deal goes Under Contract (Jen, 12/23/2026, approved mock-up: cards). */
const CT_TYPES = [["First-time home buyer", "Buying a first home"], ["Investor", "To rent out or resell"], ["Vacation / second home", "Not the main home"], ["Relocation", "Moving from another area"], ["Change of home", "Moving to a bigger or smaller home"], ["Other", "Add a short note"]];
const CTD = {}; /* what is picked but not saved yet, per deal */
const ctAll = () => SAMPLE.ct || [];
const ctList = () => ctAll().filter(x => !x.type);
function ctPick(i, n) { const x = ctAll()[i]; if (!x) return; const d = CTD[x.id] = CTD[x.id] || { note: "" }; d.p = n; render(); }
function ctNote(i, v) { const x = ctAll()[i]; if (x && CTD[x.id]) CTD[x.id].note = v; }
function ctEdit(i) { const x = ctAll()[i]; if (!x) return; CTD[x.id] = { p: CT_TYPES.findIndex(t => t[0] === x.type), note: x.note || "" }; render(); }
async function ctSave(i) {
  const x = ctAll()[i], d = x && CTD[x.id]; if (!d || !CT_TYPES[d.p] || d.busy) return;
  const type = CT_TYPES[d.p][0], note = type === "Other" ? d.note.trim() : "";
  if (type === "Other" && !note) { toast("Please add a short note."); return; }
  d.busy = true; render();
  let r = null; try { r = await call({ action: "clientType", id: x.id, type, note }); } catch (e) {}
  d.busy = false;
  if (r && r.ok) { delete CTD[x.id]; SAMPLE.ct = r.ct || []; toast("Client type saved"); }
  else toast(r && r.error === "VIEW_ONLY" ? "View only. The agent must answer." : "Could not save. Please try again.");
  render();
}
function ctCard(x, i) {
  const d = CTD[x.id], top = `<span class="ctpill">Under Contract</span><div class="t">${esc(x.addr)}</div>${x.town ? `<div class="s">${esc(x.town)}</div>` : ""}${x.buyer ? `<div class="s">Buyer: ${esc(x.buyer)}</div>` : ""}`;
  if (x.type && !d) return `<div class="card ctdone">${top}<div class="ctq">Client type saved</div><div>${esc(x.type)}${x.note ? `: ${esc(x.note)}` : ""}</div><button class="ctchg" onclick="ctEdit(${i})">Change answer</button></div>`;
  const p = d ? d.p : -1;
  return `<div class="card warn">${top}<div class="ctq">Confirm your client type</div><div class="s">What type of buyer is your client?</div><div class="cttiles">${CT_TYPES.map((t, n) => `<button class="${p === n ? "on" : ""}" aria-pressed="${p === n}" onclick="ctPick(${i},${n})">${t[0]}<small>${t[1]}</small></button>`).join("")}</div>${p === 5 ? `<input class="ctnote" aria-label="Short note" placeholder="Short note" maxlength="200" value="${esc(d.note)}" oninput="ctNote(${i},this.value)">` : ""}<button class="btn pri" onclick="ctSave(${i})"${p < 0 || d.busy ? " disabled" : ""}>${d && d.busy ? "Saving…" : "Confirm"}</button></div>`;
}
const dealCount = () => ctList().length + sfForms().length + ltList().length + sfWaiting().length + (goalAsk() ? 1 : 0);
async function loadForms() {
  const who = AUTH.viewAs || "";
  if (SAMPLE.formsFor !== who) { SAMPLE.forms = []; SAMPLE.past = []; SAMPLE.lt = []; SAMPLE.ct = []; SAMPLE.formsFor = who; }
  loadForms.at = Date.now();
  try {
    const r = await call({ action: "saleForms" });
    if (who !== (AUTH.viewAs || "") || !r || !r.ok || !Array.isArray(r.forms)) return;
    if (JSON.stringify([r.forms, r.past || [], r.lt || [], r.ct || []]) === JSON.stringify([sfForms(), SAMPLE.past || [], SAMPLE.lt || [], SAMPLE.ct || []])) return; /* no change: do not redraw over what is being typed */
    SAMPLE.forms = r.forms; SAMPLE.past = r.past || []; SAMPLE.lt = r.lt || []; SAMPLE.ct = r.ct || [];
    if (/^#?\/?$/.test(location.hash) || /^#?\/(attention|saleform|deals?)\b/.test(location.hash)) render();
  } catch (e) {}
}
/* The list must not go stale: a form can be answered by email, or sent again, while the app stays open. */
function freshForms() { if (AUTH.session && SAMPLE.live && !AUTH.busy && Date.now() - (loadForms.at || 0) > 15000) loadForms(); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) freshForms(); });
const BELL = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.5 20a1.8 1.8 0 0 0 3 0"/></svg>`;
function attnLine() {
  const n = dealCount() + bdayCount();
  const hot = dealCount() > 0 || (bdayOn() && SAMPLE.attn.today.length > 0); /* light red only when something is waiting now */
  return `<button class="attnline${hot ? " hot" : ""}" onclick="go('#/attention')">${BELL}<b>Needs attention</b>${n ? `<span class="an">${n}</span>` : ""}<span class="chev">›</span></button>`;
}
/* "Since yesterday" reminder: only forms still waiting for the agent are ever listed, so it stops by itself. */
const sfDay = t => new Date(t).toLocaleDateString("en-US", { timeZone: "America/New_York" });
function sfNote(f) {
  if (!f.sentAt || sfDay(f.sentAt) === sfDay(Date.now())) return "Waiting for your review";
  const y = sfDay(f.sentAt) === sfDay(Date.now() - 864e5);
  return `<span class="sfrem">Reminder · waiting for your review since ${y ? "yesterday" : esc(sfDay(f.sentAt))}</span>`;
}
const sfCard = f => `<div class="card sfc" role="button" tabindex="0" onclick="go('#/saleform/${encodeURIComponent(f.id)}')"><div class="t">Sale / Lease Form</div><div class="s">${esc(f.address)}</div><div class="s">${sfNote(f)}</div><span class="sfbtn">Review ›</span></div>`;
/* Deals & Requests: only what needs the person's answer, no tabs (Jen, 12/17, mock-up). Status is checked in My deals. */
function sfDeals() {
  const reqRow = x => `<button class="card warn" onclick="go('#/request/${x.id}')"><div class="t">${esc(x.title)}</div><div class="s">${esc(x.addr)}</div><div class="s">A VA is waiting for your answer</div></button>`;
  const list = ctAll().map(ctCard).concat(sfForms().map(sfCard), sfWaiting().map(reqRow), ltList().map(ltCard), goalAsk() ? [goalAskCard()] : []);
  return list.join("") || `<div class="card" style="cursor:default"><div class="t">You're all caught up &#10003;</div><div class="s">Nothing needs your attention right now.</div></div>`;
}
/* Answered Sale / Lease form of a deal: status in the My deals list and inside the deal (Jen, 12/22/2026, mock-up C). */
const sfPast = () => SAMPLE.past || [];
const sfOf = x => x && x.k ? sfPast().find(f => f.k === x.k) : null;
const sfStat = f => f.status === "Approved" ? "Approved" : "Changes requested";
const sfWhen = f => f.at ? new Date(f.at).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", year: "numeric" }) : "";
const sfWhenT = f => f.at ? sfWhen(f) + ", " + new Date(f.at).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) + " ET" : ""; /* with the time (Jen, 12/22/2026) */
const sfLine = f => f ? `<div class="sfst${f.status === "Approved" ? "" : " ch"}">Sale / Lease Form: ${sfStat(f)} <span style="white-space:nowrap">${sfWhenT(f)}</span></div>` : "";
const sfGrp = f => f ? `<div class="grp"><div class="gh">Sale / Lease Form</div><div class="kv"><span>Status</span><b><span class="sfst${f.status === "Approved" ? "" : " ch"}">${sfStat(f)}</span></b></div><div class="kv"><span>Date and time</span><b>${sfWhenT(f)}</b></div><div class="kv"><span>${f.status === "Approved" ? "Approved by" : "Requested by"}</span><b>${esc(f.by)}</b></div>${f.note ? `<div class="kv"><span>Changes</span><b>${esc(f.note)}</b></div>` : ""}<button class="sfview" onclick="go('#/saleform/${encodeURIComponent(f.id)}')">View the form ›</button></div>` : "";
/* A TEST form has no real property, so it gets its own TEST deal card. The server sends TEST forms only to Jen. */
function sfAllDeals() {
  const d = SAMPLE.deals || [];
  return d.concat(sfPast().filter(f => /^TEST\b/i.test(f.address) && !d.some(x => x.k === f.k)).map(f => {
    const row = n => { let v = ""; (f.sections || []).forEach(s => (s.rows || []).forEach(r => { if (r[0] === n) v = r[1]; })); return v; };
    return { k: f.k, addr: f.address, st: "uc", side: (f.sections || []).some(s => s.title === "KEY side: Buy") ? "Buy" : "List", price: row("Sale price"), ucd: "", dl: "Closing", date: row("Closing"), agent: "TEST", va: "", stage: "Under Contract", groups: [], tasks: [], act: [] };
  }));
}
/* Where to look after answering: requests with no property in My deals are only in My requests. */
const statusPlace = r => r && (SAMPLE.deals || []).some(d => d.addr === r.addr) ? "My Deals" : "My Requests";
let sfBusy = false;
/* Same look as the page the email buttons open (sale-review), inside the app instead of the browser popup. */
function sfPop(kind, id) {
  sfPopClose(); if (!kind) return;
  const body = kind === "confirm" ? `<h2>Approve this form?</h2><p class="sfwarn">Not approved yet. Please choose below.</p><button class="sfgo sfact" onclick="sfAnswer('${esc(String(id))}','approve',true)">Yes, approve</button><button class="sfgo sfno sfact" onclick="sfPopClose();sfAskChanges()">No, I need changes</button><button class="sfback" onclick="sfPopClose()">&#8249; Back to the form</button>`
    : `<div class="sfbig${kind === "sent" ? " ch" : ""}">&#10003;</div><h2>${kind === "sent" ? "Changes sent" : "Approved"}</h2><p>${kind === "sent" ? "Your VA will fix the form and submit it. You will get a notice." : "Your approval was received."}</p><p>Check the status in My Deals.</p><button class="sfgo" onclick="sfPopClose()">Done</button>`;
  const d = document.createElement("div"); d.id = "sfpop"; d.innerHTML = `<div class="sfpc"><h1>Team KEY &middot; Sale / Lease Form</h1>${body}</div>`;
  ($("#phone") || document.body).appendChild(d);
}
function sfPopClose() { const d = document.getElementById("sfpop"); if (d) d.remove(); }
async function sfAnswer(id, action, ok) {
  const f = sfForms().find(x => String(x.id) === String(id)); if (!f || sfBusy || AUTH.viewAs) return;
  const box = document.getElementById("sfnote"), note = box ? box.value.trim() : "";
  if (action === "changes" && note.length < 2) { toast("Please type what needs to change."); box.focus(); return; }
  if (action === "approve" && !ok) { sfPop("confirm", id); return; }
  sfBusy = true; const btns = document.querySelectorAll(".sfact"); btns.forEach(b => b.disabled = true);
  try {
    const r = await (await fetch(SF_API, { method: "POST", credentials: "omit", body: JSON.stringify({ code: f.code, action, note }) })).json();
    if (!r.ok) { sfPopClose(); toast(r.error || "Could not send. Please try again."); loadForms(); }
    else { SAMPLE.forms = sfForms().filter(x => x !== f); go("#/attention"); sfPop(action === "approve" ? "done" : "sent"); loadForms(); }
  } catch (e) { toast("Could not send. Please try again."); }
  sfBusy = false; btns.forEach(b => b.disabled = false);
}
function sfAskChanges(back) { $("#sfchange").hidden = !!back; $("#sfmain").hidden = !back; if (!back) $("#sfnote").focus(); }

const PLP = { mode: "year", q: Math.floor(new Date().getMonth() / 3) + 1, m: new Date().getMonth() };
const PLMN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function plIdx() { return PLP.mode === "month" ? [PLP.m] : PLP.mode === "quarter" ? [0, 1, 2].map(i => (PLP.q - 1) * 3 + i) : [0,1,2,3,4,5,6,7,8,9,10,11]; }
function plLabel(yr) { return PLP.mode === "month" ? PLMN[PLP.m] + " " + yr : PLP.mode === "quarter" ? "Q" + PLP.q + " " + yr : String(yr); }
function plTotals(d) { const sum = a => plIdx().reduce((x, i) => x + (a[i] || 0), 0), inn = sum(d.inMonths), out = sum(d.outMonths); return { inn, out, net: inn - out, bn: sum(d.bnMonths) }; }
function setPLP(mode, v) { PLP.mode = mode; if (mode === "quarter" && v) PLP.q = v; if (mode === "month" && v !== undefined) PLP.m = v; render(); }
const plSum = a => plIdx().reduce((x, i) => x + ((a || [])[i] || 0), 0);
/* Money in breakdown: floats over the screen so the P&L layout does not move (Jen 12/17). */
function openMoneyIn() {
  const p = SAMPLE.pl; if (!p) return; const yr = plYear(), d = p.byYear[yr]; if (!d || !d.parts) return;
  const rows = [["AY (team net)", d.ayMonths], ["Alan's lead agent net", d.parts.alan], ["Zillow referral com", d.parts.zillow], ["Ylopo referral com", d.parts.ylopo], ["Vulcan referral com", d.parts.vulcan]].map(r => [r[0], plSum(r[1])]);
  const line = (l, v, x) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;${x}"><span>${l}</span><b style="white-space:nowrap">${money0(v)}</b></div>`;
  const o = document.createElement("div"); o.id = "minpop";
  o.style.cssText = "position:fixed;inset:0;z-index:999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:24px";
  o.innerHTML = `<div role="dialog" aria-label="Money in breakdown" style="background:#fff;color:#2b3535;border-radius:16px;width:100%;max-width:340px;padding:14px 16px;font-size:14px;box-shadow:0 12px 32px rgba(0,0,0,.3)"><div style="display:flex;justify-content:space-between;align-items:center"><b>Money in · ${plLabel(yr)}</b><button type="button" aria-label="Close" style="border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:#6b7777">×</button></div>${rows.map(r => line(r[0], r[1], "border-bottom:1px solid #eef1f1")).join("")}${line("<b>Total</b>", plTotals(d).inn, "")}</div>`;
  o.onclick = e => { if (e.target === o || e.target.tagName === "BUTTON") o.remove(); };
  addEventListener("hashchange", () => o.remove(), { once: true });
  document.body.appendChild(o);
}
function openPLAdd() {
  const t = new Date(), iso = new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), G = (SAMPLE.pl && SAMPLE.pl.groupNames) || ["Uncategorized"];
  $("#sheet").innerHTML = `<div class="panel"><h2>Add money out</h2>
    <div class="s">What was it for?</div><textarea id="plv" class="gin" rows="2" placeholder="e.g. Zillow ads, VA payroll"></textarea>
    <button class="btn" id="plmic" onclick="plMic()" style="width:100%;margin-bottom:10px">🎙 Talk</button>
    <div class="s">Amount ($)</div><input id="pla" class="gin" type="number" inputmode="decimal" min="0" step="0.01" placeholder="e.g. 250.00">
    <div class="s">Date</div><input id="pld" class="gin" type="date" value="${iso}">
    <div class="s">Group</div><select id="plg" class="gin">${G.map(g => `<option${g === "Uncategorized" ? " selected" : ""}>${esc(g)}</option>`).join("")}</select>
    <button class="btn pri" id="plsave" onclick="savePLAdd()">Save money out</button><p class="note">Saved to KOS Finance (Fin Expenses). Pick a group if you know it; otherwise it goes to Review.</p></div>`;
  const s = $("#sheet"); s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); };
}
function plMic() {
  if (rec) return stopMic();
  if (!SR) { toast("Voice is not available on this phone or browser yet. Please type instead."); return; }
  rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.continuous = true;
  const base = $("#plv").value ? $("#plv").value + " " : "";
  rec.onresult = e => { let t = ""; for (const r of e.results) t += r[0].transcript; $("#plv").value = base + t; const m = t.match(/\$?\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(?:dollars?)?/i); if (m && !$("#pla").value) $("#pla").value = m[1].replace(/,/g, ""); };
  rec.onerror = () => { toast("Unable to use the microphone. Please type instead."); stopMic(); };
  rec.onend = () => stopMic();
  rec.start(); const b = $("#plmic"); b.textContent = "⏹ Stop"; b.classList.add("rec");
}
async function savePLAdd() {
  const vendor = $("#plv").value.trim(), amount = parseFloat($("#pla").value), date = $("#pld").value, group = $("#plg").value;
  if (!vendor) { toast("Please type or say what it was for."); return; }
  if (!(amount > 0)) { toast("Please enter the amount."); return; }
  if (!date) { toast("Please pick the date."); return; }
  stopMic(); const b = $("#plsave"); b.disabled = true; b.textContent = "Saving…";
  let ok = false; try { const j = await call({ action: "plAdd", vendor, amount, date, group }, 1); ok = !!(j && j.ok); } catch (e) {}
  if (!ok) { toast("Could not save. Please try again."); b.disabled = false; b.textContent = "Save money out"; return; }
  closeSheet(); toast("Money out saved");
  try { const j = await call({ action: "pl" }); if (j && j.ok) SAMPLE.pl = j.pl; } catch (e) {}
  render();
}
let PLY = null;
const moneyN = n => (n < 0 ? "-" : "") + money0(Math.abs(n));
function plYear() { const p = SAMPLE.pl; if (!p) return null; return (PLY && p.byYear[PLY]) ? PLY : p.year; }
function plPill() {
  const p = SAMPLE.pl, y = p.byYear[p.year] || { net: 0 };
  return `<button class="gpill pill-pl" onclick="go('#/pl')"><span class="ib">$</span><span class="pt">P&amp;L<small>Net ${p.year}: ${moneyN(y.net)}</small></span></button>`;
}
function setPLY(y) { PLY = +y; render(); }
const staffLook = () => !!SAMPLE.prodAll || ["jennifer.teamkey@gmail.com", "keldasmith.teamkey@gmail.com"].indexOf(String(AUTH.viewAs || "").toLowerCase()) >= 0;
const isAdminHome = () => !!SAMPLE.team || (!AUTH.viewAs && AUTH.role === "admin");
const plHome = () => isAdminHome() || (!AUTH.viewAs && !!SAMPLE.pl);
function mailMsgs(x) {
  const first = SAMPLE.agent.name || "there", subj = x.title || "Request";
  const real = (x.mails || []).map(e => ({ real: 1, at: e.at, from: e.from, to: e.to, subject: e.subject, body: e.body, label: (String(e.body || "").replace(/\s+/g, " ").replace(/^hi [^,]*,\s*/i, "").slice(0, 70) || e.subject) }));
  const hasAssigned = real.some(e => /assigned to/i.test(e.body)), hasDone = real.some(e => /\b(done|complete|completed|marked)\b/i.test(e.body));
  const list = (x.hist || []).slice().sort((a, b) => a[0] - b[0]).filter(h => !(hasAssigned && /picked it up/i.test(h[1])) && !(hasDone && /marked it/i.test(h[1]))).map(h => {
    const t = String(h[1] || ""); let m;
    if (/^You sent the request/i.test(t)) return { me: 1, at: h[0], label: "You sent the request", subject: subj, body: esc(x.info || subj).replace(/\n/g, "<br>") };
    if ((m = /^You replied:\s*([\s\S]*)$/i.exec(t)) || (m = /^You:\s*([\s\S]*)$/.exec(t))) return { me: 1, at: h[0], label: "You replied: " + m[1].slice(0, 60), subject: "Re: " + subj, body: esc(m[1]).replace(/\n/g, "<br>") };
    if ((m = /^(\S+) picked it up/i.exec(t))) return { sys: 1, va: m[1], at: h[0], label: t, text: `${esc(m[1])} picked up your request.` };
    if ((m = /^(\S+) marked it (.+)$/i.exec(t))) return { sys: 1, va: m[1], at: h[0], label: t, text: `${esc(m[1])} marked your request <b>${esc(m[2])}</b>.` };
    if ((m = /^([^\s:]{1,30}):\s*([\s\S]*)$/.exec(t))) return { va: m[1], at: h[0], label: m[1] + ": " + m[2].slice(0, 60), subject: "Re: " + subj, body: `Hi ${esc(first)},<br><br>` + esc(m[2]).replace(/\n/g, "<br>") };
    return { va: x.va || "Team KEY", at: h[0], label: t, subject: "Re: " + subj, body: esc(t) };
  });
  return list.concat(real).sort((a, b) => b.at - a.at); /* Jen 12/17: latest update on top */
}
function mailHTML(g) {
  if (g.real) return `<div class="mail"><div class="mhead"><div class="mfrom">${av(String(g.from).split(" ")[0] || "Team", "sm")}<div><b>${esc(g.from)}</b><small>${fmtET(g.at)}</small></div></div>
    <div class="mrow"><span>To</span>${esc(g.to)}</div><div class="mrow"><span>Subject</span><b>${esc(g.subject)}</b></div></div>
    <div class="mbody">${String(g.body || "").trim().split(/\n{2,}/).map(p => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("")}</div></div>`;
  if (g.sys) return `<div class="mail"><div class="mhead"><div class="mfrom">${av(g.va, "sm")}<div><b>Status update</b><small>${fmtET(g.at)}</small></div></div></div><div class="mbody">${g.text}</div><div class="msig"><span>Automatic update from the KEY Phone App. This was not sent as an email.</span></div></div>`;
  const me = SAMPLE.agent.full || "You", from = g.me ? me : g.va, to = g.me ? "Team KEY Support" : me;
  const sig = g.me ? `<div class="msig">${esc(me)}<br><span>Sent from the KEY Phone App</span></div>` : `<div class="msig">${esc(g.va)}<br><span>Team KEY Support</span></div>`;
  return `<div class="mail"><div class="mhead"><div class="mfrom">${g.me ? "" : av(g.va, "sm")}<div><b>${esc(from)}</b><small>${fmtET(g.at)}</small></div></div>
    <div class="mrow"><span>To</span>${esc(to)}</div><div class="mrow"><span>Subject</span><b>${esc(g.subject)}</b></div></div>
    <div class="mbody">${g.body}</div>${sig}</div>`;
}
function reqMail(x) {
  const me = SAMPLE.agent.full || "You";
  const t = String(x.info || "").replace(/\r/g, "").trim();
  const m = t.split(/\n\s*(?:--+|__+)\s*\n/);
  const main = m[0].trim(), sig = m.slice(1).join("\n").trim();
  const paras = main.split(/\n{2,}/).map(p => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
  return `<div class="mail" style="margin:10px 0"><div class="mhead"><div class="mfrom"><div><b>${esc(me)}</b><small>${fmtET(x.at)}</small></div></div>
    <div class="mrow"><span>To</span>Team KEY Support</div><div class="mrow"><span>Subject</span><b>${esc(x.title)}</b></div></div>
    <div class="mbody">${paras || "<p></p>"}</div>${sig ? `<div class="msig">${esc(sig).replace(/\n/g, "<br>")}</div>` : `<div class="msig">${esc(me)}<br><span>Sent from the KEY Phone App</span></div>`}</div>`;
}
function openOrig(id) {
  const x = SAMPLE.requests.find(r => String(r.id) === String(id)); if (!x || !x.info) return;
  const o = document.createElement("div"); o.className = "msheet";
  o.innerHTML = `<div class="mtop"><button class="mclose" aria-label="Close">‹ Back</button><span>Original email</span></div><div class="mwrap">${reqMail(x)}</div>`;
  document.body.appendChild(o);
  o.querySelector(".mclose").onclick = () => o.remove();
}
function histList(x) {
  return mailMsgs(x).map((g, i) => `<button class="task" onclick="openMail('${esc(String(x.id))}',${i})"><span class="dotl"></span><div style="flex:1"><div class="tt">${esc(g.label)}</div><div class="s">${fmtET(g.at)}</div></div><span class="chev">›</span></button>`).join("");
}
function openMail(id, i) {
  const x = SAMPLE.requests.find(r => String(r.id) === String(id)); if (!x) return;
  const g = mailMsgs(x)[i]; if (!g) return;
  const o = document.createElement("div"); o.className = "msheet";
  o.innerHTML = `<div class="mtop"><button class="mclose" aria-label="Close">‹ Back</button><span>Email</span></div><div class="mwrap">${mailHTML(g)}</div>`;
  o.querySelector(".mclose").onclick = () => o.remove();
  document.body.appendChild(o);
}
/* ---- Daily Update from KOS: the VA presses Send to Alan; bar on Home, then the #/daily screen (Jen, 12/17). ---- */
async function loadDaily() {
  const who = AUTH.viewAs || "";
  try {
    const r = await call({ action: "dailyUpdate" });
    if (who !== (AUTH.viewAs || "")) return;
    const next = r && r.ok ? (r.du || { none: true }) : r && r.error === "NO_ACCESS" ? null : SAMPLE.du;
    if (JSON.stringify(next) === JSON.stringify(SAMPLE.du)) return;
    SAMPLE.du = next; saveSnap(); if (/^#?\/?$/.test(location.hash) || /^#?\/daily/.test(location.hash)) render();
  } catch (e) {}
}
const duToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const duMd = iso => iso ? iso.slice(5, 7) + "/" + iso.slice(8, 10) : "—";
const duSide = s => s === "Buy" ? "Buyer" : s === "List" ? "Listing" : s;
const duMoney = n => n ? "$" + Math.round(n).toLocaleString("en-US") : "—";
const duSub = d => [duSide(d.s), d.ag, d.src].filter(Boolean).map(esc).join(" · ");
const duDates = (d, kind) => kind === "closing" ? `<span class="dudt red">Closing ${duMd(d.cl)}</span>`
  : `<span class="dudt${d.uc && d.en && d.uc < d.en ? " late" : ""}">Under Contract ${duMd(d.uc)} · Entered ${duMd(d.en)}</span>`;
const duRow = (d, kind, i) => `<button class="durow" onclick="duPop('${kind}',${i})"><b>${esc(d.a)}</b><span class="dupr">${duMoney(d.p)}</span><small>${duSub(d)}</small>${duDates(d, kind)}</button>`;
const duSec = (title, kind, list, empty) => `<div class="dusec ${kind}"><div class="duh"><span>${title}</span><span>${list.length}</span></div>${list.length ? list.map((d, i) => duRow(d, kind, i)).join("") : `<div class="duempty">${empty}</div>`}</div>`;
function duLine() {
  const u = SAMPLE.du; if (!u) return "";
  const sub = u.none ? "Not sent yet" : u.day === duToday() ? `${u.uc.length} Under Contract · ${u.closing.length} closing today` : `Last sent ${duMd(u.day)}`;
  return `<button class="duline" onclick="go('#/daily')"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/></svg><b>Daily update</b><small>${sub}</small><span class="chev">›</span></button>`;
}
const DU_LABEL = { uc: "Under Contract", week: "New, last 7 days", yest: "New, yesterday", closing: "Closing today" };
/* History (Jen 12/17, option A): a button opens the past days; picking one shows that day's update. */
let DU_PAST = null;
const duCur = () => DU_PAST || SAMPLE.du;
const duLabel = k => DU_PAST ? { closing: "Closing that day", yest: "New, day before" }[k] || DU_LABEL[k] : DU_LABEL[k];
const duDayName = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "2-digit", day: "2-digit" });
addEventListener("hashchange", () => { if (!/^#?\/daily/.test(location.hash)) DU_PAST = null; });
function duOverlay(body) {
  const o = document.createElement("div"); o.id = "dupop";
  o.innerHTML = `<div class="dupc"><button class="dux" aria-label="Close">✕</button>${body}</div>`;
  o.onclick = e => { if (e.target === o || e.target.closest(".dux")) o.remove(); };
  addEventListener("hashchange", () => o.remove(), { once: true });
  document.body.appendChild(o);
  return o;
}
async function duHistory() {
  const o = duOverlay(`<b class="duptitle">History</b><div class="duhist"><div class="duempty">Loading…</div></div>`), box = o.querySelector(".duhist");
  const fail = () => { box.innerHTML = `<div class="duempty">Couldn't load history. Try again.</div>`; };
  try {
    const r = await call({ action: "dailyUpdate", hist: true });
    if (!r || !r.ok || !r.days) return fail();
    const latest = SAMPLE.du && SAMPLE.du.day;
    box.innerHTML = r.days.map(x => `<button class="durow" data-day="${esc(x.day)}"><b>${duDayName(x.day)}${x.day === latest ? " · latest" : ""}</b><small>Under Contract ${x.uc} · Closing ${x.closing}</small></button>`).join("") || `<div class="duempty">No history yet.</div>`;
    box.querySelectorAll("[data-day]").forEach(b => b.onclick = async () => {
      const day = b.dataset.day;
      if (day === latest) { DU_PAST = null; o.remove(); return render(); }
      b.disabled = true;
      try {
        const x = await call({ action: "dailyUpdate", day });
        if (!x || !x.ok || !x.du) return fail();
        DU_PAST = x.du; o.remove(); render();
      } catch (e) { fail(); }
    });
  } catch (e) { fail(); }
}
/* Jen 12/17: on Fridays Alan sees who is on this weekend when he opens the app, once that day. */
let wkBusy = false;
async function weekendPop() {
  const now = new Date(), tz = { timeZone: "America/New_York" };
  if (wkBusy || !AUTH.token && !AUTH.session || now.toLocaleDateString("en-US", Object.assign({ weekday: "short" }, tz)) !== "Fri") return;
  if (!/^alan\b/i.test(String(SAMPLE.agent.full || ""))) return;
  const key = "wk:" + now.toLocaleDateString("en-CA", tz) + (AUTH.viewAs ? ":va" : "");
  if (ls(key)) return;
  wkBusy = true;
  try {
    const r = await call({ action: "weekend" });
    const days = r && r.ok && r.weekend && r.weekend.days;
    if (days && days.every(x => x.found) && !document.getElementById("dupop")) {
      duOverlay(`<b class="duptitle">Weekend VA Schedule</b>` + days.map(x => `<div class="wkday"><small>${esc(x.d)}</small>${x.list.map(p => `<div class="wkrow">${av(p.n, "lg")}<div><b>${esc(p.n)}</b><span>${esc(p.time)}</span></div></div>`).join("") || `<div class="duempty">No one scheduled.</div>`}</div>`).join("") + `<button class="btn pri" onclick="document.getElementById('dupop').remove();go('#/va')">View VA schedule</button>`);
      ls(key, "1");
    }
  } catch (e) {}
  wkBusy = false;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) weekendPop(); });
function duLatest() { DU_PAST = null; render(); }
const duFlat = (x, kind) => `<div class="durow flat"><b>${esc(x.a)}</b><span class="dupr">${duMoney(x.p)}</span><small>${duSub(x)}</small>${duDates(x, kind === "closing" ? "closing" : "uc")}</div>`;
/* Jen 12/17: new deals newest first; Under Contract grouped per agent (most deals first). */
const duNewest = (a, b) => (b.en || "").localeCompare(a.en || "") || (b.uc || "").localeCompare(a.uc || "");
function duList(kind, list) {
  if (kind === "week") return [...list].sort(duNewest).map(x => duFlat(x, kind)).join("");
  if (kind !== "uc") return list.map(x => duFlat(x, kind)).join("");
  const by = {};
  list.forEach(x => (by[x.ag || "No agent"] = by[x.ag || "No agent"] || []).push(x));
  return Object.keys(by).sort((a, b) => by[b].length - by[a].length || a.localeCompare(b))
    .map(n => `<div class="duag"><span>${esc(n)}</span><span>${by[n].length}</span></div>${by[n].sort(duNewest).map(x => duFlat(x, kind)).join("")}`).join("");
}
function duPop(kind, i) {
  const u = duCur(); if (!u || !u[kind]) return;
  const d = i === undefined ? null : u[kind][i];
  const body = d ? `<b class="duptitle">${esc(d.a)}</b><div class="dupsm">${duSub(d)} · ${duMoney(d.p)}<br>Under Contract ${duMd(d.uc)} · Entered ${duMd(d.en)}<br>Closing ${duMd(d.cl)}</div>`
    : `<b class="duptitle">${duLabel(kind)} (${u[kind].length})</b>${duList(kind, u[kind]) || `<div class="duempty">No deals.</div>`}`;
  duOverlay(body);
}
const views = {
  daily() {
    const u = duCur();
    const top = `<div class="hdr home duhdr"><img class="logow" src="logo-white.png" alt="KEY Real Estate"><span class="gbtn2">${topBtns()}</span><div class="hbot"><span class="upd">${asOfTxt()}</span></div></div>`;
    const sent = u && !u.none ? new Date(u.sentAt).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit" }) : "";
    const head = `<div class="dubar"><button class="duback" onclick="goBack()">‹ Back</button>${u && !u.none ? `<button class="duhbtn" onclick="duHistory()">History</button>` : ""}</div><h2 class="dutitle">Daily update</h2>`;
    if (!u || u.none) return top + `<div class="body">${head}<div class="card" style="cursor:default"><div class="s">${u ? "No daily update has been sent yet." : "Loading…"}</div></div></div>`;
    const num = (k, gold) => `<button class="dunum${gold ? " gold" : ""}" onclick="duPop('${k}')"><b>${u[k].length}</b><span>${duLabel(k)}</span></button>`;
    return top + `<div class="body">${head}<div class="dusent">Sent by ${esc(u.by)} · ${sent}</div>${DU_PAST ? `<button class="dupast" onclick="duLatest()">Past update: ${duDayName(u.day)} · Show latest</button>` : ""}
      <div class="dugrid">${num("uc")}${num("week")}${num("yest")}${num("closing", true)}</div>
      ${duSec(duLabel("closing"), "closing", u.closing, "No closings.")}${duSec(DU_PAST ? "New the day before" : "New yesterday", "yest", u.yest, "No new deals.")}</div>`;
  },
  home() {
    const d = SAMPLE, waiting = d.requests.filter(r => r.status === "wait").length;
    const inst = standalone() ? "" : `<div class="install"><b>Install this app</b><div class="s">Put the KEY Phone App on your phone like a normal app.</div>
      ${deferredInstall ? `<button class="btn pri" onclick="doInstall()">Install KEY Phone App</button>`
        : `<div class="s" style="margin-top:6px">iPhone: tap the Share button, then "Add to Home Screen".<br>Android: open the browser menu, then "Install app".</div>`}</div>`;
    return `    <div class="hdr home"><img class="logow" src="logo-white.png" alt="KEY Real Estate">
      <div class="greet">${av(d.agent.full || d.agent.name, "")}<span class="gtx"><small>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"},</small><b>${esc(d.agent.name)}</b></span><span class="gbtn2">${topBtns()}</span></div>
      <div class="hbot"><span class="upd">${asOfTxt()}</span><span class="hbtn">${staffBar()}</span></div></div>
    <div class="body${SAMPLE.du ? " hasdu" : ""}">
      ${attnLine()}
      ${notifCard()}
      ${duLine()}
      ${staffLook() ? `<div class="splitrow"><button class="sbtn s-req" onclick="openNew()"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14 21 3"/><path d="M21 3l-6.5 18a.55.55 0 0 1-1 0L10 14l-7-3.5a.55.55 0 0 1 0-1z"/></svg><b>${/^alan\b/i.test(String(AUTH.name||"")) ? "New request" : "Send request to KOS"}</b><small>${/^alan\b/i.test(String(AUTH.name||"")) ? "Voice, type, or attach" : "Talk, type, or attach"}</small></button><button class="sbtn s-brain" onclick="openBrain()"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/></svg><b>Brain Dump/Projects</b><small>Add an idea or project</small></button></div>` : `<button class="newbtn" onclick="openNew()"><span class="mic">🎙</span><span><b>New request</b><span>Talk, type, or attach</span></span></button>`}
      <div class="grid">
        <button class="tile t-req" onclick="go('${staffLook() ? "#/todos" : "#/requests"}')">${waiting && !staffLook() ? `<span class="dot">${waiting}</span>` : ""}<span class="ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h11M7 12h11M7 17h7"/><circle cx="3.5" cy="7" r=".6"/><circle cx="3.5" cy="12" r=".6"/><circle cx="3.5" cy="17" r=".6"/></svg></span>${staffLook() ? "My to-do list" : "My requests"}</button>
        <button class="tile t-deal" onclick="go('#/deals')"><span class="ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/></svg></span>${staffLook() ? "Agent deals" : "My deals"}</button>
        <button class="tile t-prod" onclick="go('#/production')"><span class="ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg></span>${SAMPLE.team || SAMPLE.brokOn || staffLook() ? "Production" : "My production"}</button>
        <button class="tile t-va" onclick="go('#/va')"><span class="ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg></span>VA schedule</button>
      </div>
      ${isaSee() ? isaRow() : staffLook() ? "" : prospBtn()}
      <div class="pills"><button class="gpill pill-goal${plHome() ? "" : " wide"}" onclick="go('#/goal')"><span class="ib"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg></span><span class="pt">${staffLook() ? "Agent's goal" : "My goal"}<small>${goalSummary()}</small></span></button>${plHome() && SAMPLE.pl ? plPill() : ""}</div>
      ${latest ? `<div class="latest"><small>Latest update</small>${esc(latest)}</div>` : ""}
      ${SAMPLE.live ? "" : `<button class="demobtn" onclick="previewPush()">▶ Demo: a VA sends you a question (notification preview)</button>`}
      ${inst}
    </div>`;
  },
  todos() {
    const t = SAMPLE.todos;
    if (!SAMPLE.prodAll && staffLook()) return header("My To-Do List") + `<div class="body"><div class="card" style="cursor:default"><div class="t">Private to each person</div><div class="s">The to-do list shows on their own sign-in, not in View as.</div></div></div>`;
    if (!SAMPLE.prodAll) return views.home();
    if (!t) { loadTodos(); return header("My To-Do List") + `<div class="body">${loadCard("your to-dos")}</div>`; }
    if (!Array.isArray(t)) return header("My To-Do List") + `<div class="body">${errCard("your to-dos")}</div>`;
    const tabsH = `<div class="gtabs"><button class="${todoTab === "todo" ? "on" : ""}" onclick="setTodoTab('todo')">My To-Do List</button><button class="${todoTab === "brain" ? "on" : ""}" onclick="setTodoTab('brain')">Brain Dump/Projects</button></div>`;
    if (todoTab === "brain") return header("Brain Dump/Projects") + `<div class="body tdv">${tabsH}<button class="btn pri" onclick="openBrain()">＋ Add to Brain Dump/Projects</button>${brainList()}</div>`;
    const dnum = d => { const m = String(d || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? +m[3] * 10000 + +m[1] * 100 + +m[2] : 99999999; };
    const stc = st => { st = String(st || "").toLowerCase(); return /progress/.test(st) ? "st-prog" : /hold/.test(st) ? "st-hold" : /issue|wait/.test(st) ? "st-iss" : /complete|done/.test(st) ? "st-done" : "st-todo"; };
    const addd = x => { const m = String(x.created || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[2] + "/" + m[3] : ""; };
    const tdn = (() => { const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()), g = k => +p.find(q => q.type === k).value; return g("year") * 10000 + g("month") * 100 + g("day"); })();
    const sortK = ls("todosort") === "due" ? "due" : "created";
    const ord = t.map((x, i) => ({ x, i })).sort((a, b) => sortK === "due" ? (dnum(a.x.due) - dnum(b.x.due)) || String(b.x.cat || b.x.created || "").localeCompare(String(a.x.cat || a.x.created || "")) : String(b.x.cat || b.x.created || "").localeCompare(String(a.x.cat || a.x.created || "")) || (dnum(a.x.due) - dnum(b.x.due)));
    const sortH = `<div class="tsort">Sort by <button class="${sortK === "created" ? "on" : ""}" onclick="setTodoSort('created')">Created date</button><button class="${sortK === "due" ? "on" : ""}" onclick="setTodoSort('due')">Due date</button></div>`;
    return header("My To-Do List") + `<div class="body tdv">${tabsH}<button class="btn pri" onclick="openNewTodo()">＋ New To-Do</button>${sortH}<div class="sub">${t.length} open KOS tasks assigned to you · ${sortK === "due" ? "soonest due first" : "newest first"}</div>` + (t.length ? ord.map(({ x, i }) => { const dn = dnum(x.due), dc = x.over ? "d-over" : dn === tdn ? "d-today" : "d-n"; return `<button class="card todo ${stc(x.status).replace("st-", "c-")} ${x.over ? "warn" : ""}" onclick="go('#/todo/${i}')"><div class="row"><div><div class="t">${esc(x.name)}</div>${x.prop ? `<div class="s">${esc(x.prop)}</div>` : ""}${x.phase ? `<div class="s">${esc(x.phase)}</div>` : ""}</div><span class="pill ${stc(x.status)}">${esc(x.status || "To Do")}</span></div><div class="tdm">${x.due ? `<span class="dchip ${dc}">${x.over ? "Overdue · " : dn === tdn ? "Due today · " : "Due "}${esc(x.due.slice(0, 5))}</span>` : ""}${addd(x) ? `<span class="s">Added ${addd(x)}</span>` : ""}</div></button>`; }).join("") : `<div class="card" style="cursor:default"><div class="t">You are all caught up</div><div class="s">No open tasks are assigned to you in KOS.</div></div>`) + `</div>`;
  },
  todo(i) {
    const t = Array.isArray(SAMPLE.todos) ? SAMPLE.todos[Number(i)] : null;
    if (!t) return views.todos();
    const row = (k, v) => v ? `<div class="row" style="padding:7px 0;border-top:1px solid #eef1f1"><div class="s">${k}</div><div style="text-align:right;font-size:13px">${esc(v)}</div></div>` : "";
    const notes = (t.notes || []).map(n => `<div style="padding:8px 0;border-top:1px solid #eef1f1"><div class="s">${esc(n.by)}${n.at ? " · " + esc(n.at.slice(0, 10)) : ""}</div><div style="font-size:14px;margin-top:2px">${esc(n.text)}</div></div>`).join("");
    return header("My To-Do List") + `<div class="body"><div class="card" style="cursor:default"><div class="t">${esc(t.name)}</div><div style="margin:8px 0"><span class="pill ${t.over ? "p-wait" : "p-prog"}">${t.over ? "Overdue" : esc(t.status)}</span></div>${row("Due", t.due)}${row("Status", t.status)}${row("Property", t.prop)}${row("Type", t.type)}${row("Phase", t.phase)}${row("Created", t.created)}${row("Created by", t.by)}</div>${notes ? `<div class="card" style="cursor:default"><div class="t">Latest comments</div>${notes}</div>` : ""}<button class="btn" onclick="go('#/todos')">Back to my to-dos</button></div>`;
  },
  requests() {
    const all = SAMPLE.requests, k = window.REQF || "all", r = k === "all" ? all : all.filter(x => reqGroup(x) === k);
    const tb = (key, label) => `<button class="rqtab${k === key ? " on" : ""}" onclick="window.REQF='${key}';render()">${label}<span>${key === "all" ? all.length : all.filter(x => reqGroup(x) === key).length}</span></button>`;
    return header("My requests") + `<div class="body rqlist"><div class="rqtabs">${tb("all", "All")}${tb("pend", "Pending")}${tb("done", "Done")}</div>` +
      r.map(x => `<button class="card ${x.status === "wait" ? "warn" : ""}" onclick="go('#/request/${x.id}')">
        <div class="row"><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.addr)}</div></div>
        <span class="pill ${pill[x.status][0]}">${pill[x.status][1]}</span></div>
        ${reqDates(x)}
        ${x.meta ? `<div class="s" style="margin-top:8px">${esc(x.meta)}</div>` : ""}${x.waitSince ? `<div class="waitline ${waitHrs(x.waitSince) >= 2 ? "hot" : ""}">⏱ ${esc(x.va)} has waited ${ago(x.waitSince)} for your answer</div>` : ""}${x.ask ? `<div class="ask">${esc(x.ask)}</div>` : ""}</button>`).join("") + (r.length ? "" : `<div class="s">Nothing here.</div>`) + `</div>`;
  },
  pl() {
    const p = SAMPLE.pl; if (!plHome() || !p) return views.home();
    const yr = plYear(), d = p.byYear[yr], t = plTotals(d), idx = plIdx(), mn = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const mx = Math.max(1, ...d.inMonths, ...d.outMonths), gl = d.groups.map(g => ({ group: g.group, amount: idx.reduce((x, i) => x + (g.months[i] || 0), 0) })).filter(g => g.amount).sort((x, y) => y.amount - x.amount), gmx = Math.max(1, ...gl.map(g => g.amount));
    const chip = (on, fn, lbl) => `<button class="${on ? "on" : ""}" onclick="${fn}">${lbl}</button>`;
    const sub = PLP.mode === "quarter" ? `<div class="plyears">${[1,2,3,4].map(q => chip(PLP.q === q, `setPLP('quarter',${q})`, "Q" + q)).join("")}</div>` : PLP.mode === "month" ? `<div class="plmonths">${mn.map((m, i) => chip(PLP.m === i, `setPLP('month',${i})`, m)).join("")}</div>` : "";
    const rows = mn.map((m, i) => (d.inMonths[i] || d.outMonths[i]) ? `<button class="plrow${idx.includes(i) ? "" : " dim"}" onclick="setPLP('month',${i})"><b>${m}</b><span class="plbar"><i class="in" style="width:${Math.round(d.inMonths[i] / mx * 100)}%"></i><i class="out" style="width:${Math.round(d.outMonths[i] / mx * 100)}%"></i></span><span class="plnet ${d.inMonths[i] - d.outMonths[i] < 0 ? "neg" : ""}">${moneyN(d.inMonths[i] - d.outMonths[i])}</span></button>` : "").join("");
    return header("P&L") + `<div class="body">
      <button class="newbtn pladd" onclick="openPLAdd()"><span class="mic">＋</span><span><b>Add money out</b><span>Type or talk</span></span></button>
      <div class="plyears">${p.years.map(y => chip(y === yr, `setPLY(${y})`, y)).join("")}</div>
      <div class="plyears pltabs">${chip(PLP.mode === "month", "setPLP('month')", "Month")}${chip(PLP.mode === "quarter", "setPLP('quarter')", "Quarter")}${chip(PLP.mode === "year", "setPLP('year')", "Year " + yr)}</div>${sub}
      <div class="card plnetc"><div class="s">Net · ${plLabel(yr)}</div><div class="plbig ${t.net < 0 ? "neg" : ""}">${moneyN(t.net)}</div><div class="s">Money in minus money out</div></div>
      <div class="two"><div class="card gc2" style="cursor:pointer" onclick="openMoneyIn()"><div class="s">Money in ›</div><div class="gbig">${money0(t.inn)}</div>${PLP.mode === "year" ? `<div class="s">${d.deals} closed deals</div>` : ""}</div>
      <div class="card gc2"><div class="s">Money out</div><div class="gbig">${money0(t.out)}</div></div>
      <div class="card gc2"><div class="s">Team payout</div><div class="gbig">${money0(plSum(d.ayMonths || d.inMonths))}</div></div>
      <div class="card gc2"><div class="s">Brokerage net</div><div class="gbig">${money0(t.bn)}</div></div></div>
      <div class="asec">${yr} by month</div><div class="acard">${rows || `<div class="s" style="padding:10px 0">Nothing yet for ${yr}.</div>`}</div><div class="s plkey"><i class="in"></i> Money in <i class="out"></i> Money out</div>
      <div class="asec">Money out by group · ${plLabel(yr)}</div><div class="acard">${gl.length ? gl.map(g => `<div class="plrow"><b class="plg">${esc(g.group)}</b><span class="plbar"><i class="out" style="width:${Math.round(g.amount / gmx * 100)}%"></i></span><span class="plnet">${money0(g.amount)}</span></div>`).join("") : `<div class="s" style="padding:10px 0">No charges in this period.</div>`}</div>
      ${d.reviewN ? `<p class="note">${d.reviewN} charges (${money0(d.reviewAmt)}) in ${yr} still need review in KOS Finance.</p>` : ""}
      <p class="note">Money in = Team Net of closed deals, plus Alan's lead agent net and Zillow, Ylopo and Vulcan referral com. Team payout = Team Net only. Money out leaves out Personal and Property charges (${money0(d.leftOut)} in ${yr}). Same rules as KOS Finance.</p></div>`;
  },
  attention() {
    const a = SAMPLE.attn;
    if (!bdayOn()) return header("Needs attention") + `<div class="body">${sfDeals()}</div>`;
    const big = window.ATTN_BIG || "deals", bt = (k, t, n) => `<button class="abig${big === k ? " on" : ""}" onclick="window.ATTN_BIG='${k}';render()">${t}${n ? `<span class="an">${n}</span>` : ""}</button>`;
    const tabs = `<div class="abigs">${bt("deals", "Deals &amp;<br>Requests", dealCount())}${bt("bday", "Birthdays &amp;<br>Anniversaries", bdayCount())}</div>`;
    if (big === "deals") return header("Needs attention") + `<div class="body">${tabs}${sfDeals()}</div>`;
    const upc = attnUp(), past = a.past || null, tab = window.ATTN_TAB || (a.today.length ? "today" : "up");
    const lists = { today: [a.today, "Today"], up: [upc, "Coming up (next 30 days)"], p7: [past ? past.filter(e => e.days >= -7) : null, "Past 7 days"], p30: [past, "Past 30 days"] };
    const cur = lists[tab] || lists.today, items = cur[0];
    const tb = (k, t) => `<button class="atab${tab === k ? " on" : ""}" onclick="setAttnTab('${k}')">${t}</button>`;
    const empty = items === null ? "Past days are not loaded yet. Tap Refresh at the top." : tab === "today" ? "Nothing today." : tab === "up" ? "Nothing coming up." : "Nothing in this period.";
    return header("Needs attention") + `<div class="body">${tabs}<div class="atabs">${tb("today", "Today")}${tb("up", "Next 30 days")}${tb("p7", "Past 7 days")}${tb("p30", "Past 30 days")}</div>
      <div class="asec">${cur[1]}</div><div class="acard">${items && items.length ? items.map(attnRow).join("") : `<div class="s" style="padding:10px 0">${empty}</div>`}</div></div>`;
  },
  saleform(id) {
    const same = x => String(x.id) === decodeURIComponent(String(id || "")), f = sfForms().find(same) || sfPast().find(same), past = f && !!f.status;
    if (!f) return views.attention();
    /* Same look as the review email, design C: answer buttons on top, one column (Jen, 12/22/2026) */
    const rowsH = rows => (rows || []).map(r => `<div class="sfr"><span>${esc(r[0])}:</span><div>${esc(r[1])}</div></div>`).join("");
    const sec = (f.sections || []).filter(s => s && s.rows && s.rows.length).map(s => `<div class="sfx"><div class="sfxh">${esc(s.title)}</div>${rowsH(s.rows)}</div>`).join("")
      + (f.total ? `<div class="sftot"><span>Commission total</span><b>${esc(f.total)}</b></div>` : "");
    if (past) return header("Sale / Lease Form") + `<div class="body sfv"><div class="sfst big${f.status === "Approved" ? "" : " ch"}">${sfStat(f)} ${sfWhenT(f)}${f.by ? " by " + esc(f.by) : ""}${f.note ? `<br>Changes: ${esc(f.note)}` : ""}</div>${sec}</div>`;
    const act = AUTH.viewAs ? `<p class="note">Only the agent can answer this form. You are in View as.</p>`
      : `<div id="sfmain" class="sftwo"><button class="btn sfyes sfact" onclick="sfAnswer('${esc(String(f.id))}','approve')">✓ Approve</button><button class="btn sfchg sfact" onclick="sfAskChanges()">Request changes</button></div>
      <div id="sfchange" class="card" style="cursor:default" hidden><div class="t">What needs to change?</div><textarea id="sfnote" class="gin" rows="4" maxlength="500" aria-label="What needs to change?"></textarea><button class="btn pri sfact" onclick="sfAnswer('${esc(String(f.id))}','changes')">Send changes</button><button class="sfback" onclick="sfAskChanges(true)">&#8249; Back</button></div>`;
    const late = f.sentAt && sfDay(f.sentAt) !== sfDay(Date.now()) ? `<div class="s" style="margin-bottom:8px">${sfNote(f)}</div>` : "";
    return header("Sale / Lease Form") + `<div class="body sfv">${late}<p class="sfhi">Hi ${esc(String(SAMPLE.agent.name || "").split(" ")[0] || "there")}, please review the details below. Is everything correct?</p>${act}${sec}</div>`;
  },
  waiting() {
    const r = SAMPLE.requests.filter(x => x.status === "wait"), all = SAMPLE.requests.length;
    return header("Waiting on you") + `<div class="body"><div class="sub">${r.length} of your ${all} requests need your answer</div>` +
      (r.length ? r.map(x => `<button class="card warn" onclick="go('#/request/${x.id}')">
        <div class="row"><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.addr)}</div></div></div>
        ${x.waitSince ? `<div class="waitline ${waitHrs(x.waitSince) >= 2 ? "hot" : ""}">⏱ ${esc(x.va)} has waited ${ago(x.waitSince)} for your answer</div>` : ""}${x.ask ? `<div class="ask">${esc(x.ask)}</div>` : ""}</button>`).join("") : `<div class="s">You're all caught up. Nothing is waiting on you.</div>`) +
      `<button class="btn" style="margin-top:8px" onclick="go('#/requests')">See all ${all} requests</button></div>`;
  },
  request(id) {
    const x = SAMPLE.requests.find(r => r.id == id); if (!x) return views.requests();
    return header("Request") + `<div class="body"><div class="card" style="cursor:pointer" onclick="openOrig('${esc(String(x.id))}')"><div class="row"><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.addr)}</div></div>
      <span class="pill ${pill[x.status][0]}">${pill[x.status][1]}</span></div>
      ${x.no ? `<div class="s" style="margin-top:8px"><span class="tkno">${esc(x.no)}</span> Sent ${fmtET(x.at)}</div>` : ""}
      <div class="by">${x.va ? av(x.va, "sm") + `<span>Handled by ${esc(x.va)}${(x.hist || []).find(h => /picked it up/.test(h[1])) ? " · picked up " + fmtET((x.hist.find(h => /picked it up/.test(h[1])))[0]) : ""}</span>` : `<span>Waiting for a VA to pick it up</span>`}</div>
      ${x.meta ? `<div class="s" style="margin-top:8px">${esc(x.meta)}</div>` : ""}${x.upd ? `<p>${esc(x.upd)}</p>` : ""}${x.waitSince ? `<div class="waitline ${waitHrs(x.waitSince) >= 2 ? "hot" : ""}">⏱ ${esc(x.va)} has waited ${ago(x.waitSince)} for your answer</div>` : ""}${x.ask ? `<div class="ask">${esc(x.ask)}</div>` : ""}${x.info ? `<div class="s" style="margin-top:10px;color:var(--teal);font-weight:600">Tap to open your original email ›</div>` : ""}</div>
      <div class="card" style="cursor:default">${reqDates(x, true)}</div>${x.info ? `<div class="card" style="cursor:default"><div class="t">Details</div><div class="s rqinfo">${esc(x.info)}</div></div>` : ""}
      ${x.status === "wait" ? `<button class="btn pri" onclick="openReply()">Reply to ${esc(x.va || "the team")}</button>` : ""}
      ${x.note ? `<div style="background:#FDF1DC;color:#6B4A0B;border-radius:12px;padding:12px 14px;margin:0 0 12px;line-height:1.5"><b>Sorry for the delay</b><br>${esc(x.note)}</div>` : ""}
      ${x.hist && x.hist.length ? `<div class="grp"><div class="gh">History <span style="font-weight:400;font-size:12px;opacity:.85">· tap to open the email</span></div>${histList(x)}</div>` : ""}
      <p class="note">Replies will go to the request card in KOS and an email copy to the team inbox (when connected).</p></div>`;
  },
  deals() {
    const d = sfAllDeals();
    if (SAMPLE.live && !d.length) return header("My deals") + `<div class="body"><div class="card" style="cursor:default"><div class="t">${SAMPLE.dealsErr ? "Could not load your deals" : "No active deals right now"}</div><div class="s">${SAMPLE.dealsErr ? "Please close the app and open it again." : "When you have an active listing or a deal under contract, it will show here."}</div></div></div>`;
    const pd = s => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || ""); return m ? +(m[3] + m[1] + m[2]) : 99999999; };
    const open = d.map((x, i) => ({ x, i })).filter(o => o.x.st !== "closed" && !/^closed$/i.test(o.x.stage || ""));
    const isUC = o => o.x.st === "uc" || o.x.st === "soon";
    const tab = window.DEAL_TAB === "list" ? "list" : "uc";
    const q = String(window.DEAL_Q || ""), find = dqWords(q).length > 0;
    const L = open.filter(o => find ? dealHit(o.x, q) : tab === "uc" ? isUC(o) : !isUC(o));
    const card = o => { const x = o.x, i = o.i;
      const w = SAMPLE.requests.find(r => r.addr === x.addr && r.waitSince);
      return `<button class="card" onclick="go('#/deal/${i}')">
      <div class="row"><div class="t">${esc(x.addr)}</div><span class="pill ${pill[x.st][0]}">${pill[x.st][1]}</span></div>
      <div class="meta"><span>${x.side} · ${x.price}</span><span class="dts">${x.dl} ${x.date}${x.ucd ? `<span class="ucd">UC Date ${esc(x.ucd)}</span>` : ""}</span></div>
      ${w ? `<div class="waitline ${waitHrs(w.waitSince) >= 2 ? "hot" : ""}">⏱ ${esc(w.va)} has waited ${ago(w.waitSince)} for your answer</div>` : ""}${sfLine(sfOf(x))}</button>`; };
    const byAgent = {}; L.forEach(o => { const a = String(o.x.agent || "").trim() || "No agent"; (byAgent[a] = byAgent[a] || []).push(o); });
    const names = Object.keys(byAgent).sort((a, b) => (b === "TEST") - (a === "TEST") || a.localeCompare(b));
    const groups = names.map(n => `<div class="gh ${find ? "" : tab === "list" ? "gl" : "gu"}" style="border-radius:8px;margin:14px 0 8px">${esc(n)}<span class="cnt">${byAgent[n].length}</span></div>` + byAgent[n].sort((a, b) => pd(a.x.date) - pd(b.x.date)).map(card).join("")).join("");
    const nUC = open.filter(isUC).length, nL = open.length - nUC;
    const tb = (k, t, n) => `<button class="atab${tab === k && !find ? " on" : ""}" onclick="setDealTab('${k}')">${t} (${n})</button>`;
    return header("My deals") + `<div class="body"><div class="dsearch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="dealq" type="text" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Search address, client, or agent" aria-label="Search deals" value="${esc(q)}" oninput="dealSearch(this.value)" onkeydown="if(event.key==='Enter')this.blur()"><button id="dealx" aria-label="Clear search" onclick="dealClear()"${q ? "" : " hidden"}>&#10005;</button></div><div class="atabs" id="dtabs">${tb("uc", "Under contract", nUC)}${tb("list", "Listings", nL)}</div><div id="dlist"><div class="sub">${find ? `${L.length} ${L.length === 1 ? "deal" : "deals"} found · under contract and listings` : `${L.length} ${tab === "uc" ? "under contract" : "listings"} · by agent A to Z · closest closing first · tap one for everything`}</div>` + (groups || `<div class="s" style="padding:12px 0">${find ? "No deal found. Check the spelling or type less." : "Nothing here yet."}</div>`) + `</div></div>`;
  },
  deal(i) {
    const x = sfAllDeals()[i]; if (!x) return views.deals();
    const reqs = SAMPLE.requests.filter(r => r.addr === x.addr), w = reqs.find(r => r.waitSince);
    return header("Deal") + `<div class="body">
      <div class="card" style="cursor:default"><div class="row"><div class="t">${esc(x.addr)}</div><span class="pill ${pill[x.st][0]}">${pill[x.st][1]}</span></div>
        <div class="two2"><div>${av(x.agent, "sm")}<span><small>Agent</small>${esc(x.agent)}</span></div><div>${av(x.va, "sm")}<span><small>VA</small>${esc(x.va)}</span></div></div>
        <div class="kv"><span>Side</span><b>${x.side}</b></div><div class="kv"><span>Property stage</span><b>${esc(x.stage)}</b></div></div>
      ${w ? `<div class="card warn" style="cursor:default"><div class="waitline ${waitHrs(w.waitSince) >= 2 ? "hot" : ""}" style="margin:0 0 6px">⏱ ${esc(w.va)} has waited ${ago(w.waitSince)} for your answer</div>
        <div class="t">${esc(w.title)}</div><div class="ask">${esc(w.ask)}</div><button class="btn pri" style="margin-top:10px" onclick="openReply('${w.id}')">Reply to ${esc(w.va)}</button></div>` : ""}
      ${sfGrp(sfOf(x))}
      ${x.groups.map(g => { const rows = g[1].filter(r => r[1]); return rows.length ? `<div class="grp"><div class="gh">${g[0]}</div>${rows.map(r => `<div class="kv"><span>${r[0]}</span><b>${esc(r[1])}</b></div>`).join("")}</div>` : ""; }).join("")}
      <div class="grp"><div class="gh">Pending tasks <span class="cnt">${x.tasks.length}</span></div>
        ${x.tasks.map(t => { const od = new Date(t[1]) < new Date(new Date().toDateString()); return `<div class="task"><span class="bx"></span><div><div class="tt">${esc(t[0])}</div><div class="s">Due ${t[1]}${od ? ' · <b style="color:var(--red)">Overdue</b>' : ""} · ${av(t[2], "xs")} ${esc(t[2])}</div></div></div>`; }).join("")}</div>
      <div class="grp"><div class="gh">Requests for this property <span class="cnt">${reqs.length}</span></div>
        ${reqs.length ? reqs.map(r => `<button class="task rq" onclick="go('#/request/${r.id}')"><div style="flex:1"><div class="tt">${esc(r.title)}</div><div class="s">${esc(r.va ? "Handled by " + r.va : "Waiting for a VA")}</div></div><span class="pill ${pill[r.status][0]}">${pill[r.status][1]}</span></button>`).join("") : `<div class="s" style="padding:8px 0">No requests yet.</div>`}</div>
      <div class="grp"><div class="gh">Updates</div>
        ${x.act.map(a => `<div class="task"><span class="dotl"></span><div><div class="tt">${esc(a[2])}</div><div class="s">${a[0]} · ${esc(a[1])}</div></div></div>`).join("")}</div></div>`;
  },
  production() {
    const mine = () => views.productionMine();
    if (!SAMPLE.team && !SAMPLE.brokOn && !SAMPLE.prodAll) return mine();
    if (staffLook() && prodTab === "me") prodTab = "team";
    const IC = { me: '<path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c0-4 4-6 8-6s8 2 8 6"/>', team: '<path d="M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 010 6.5M18 14.8c2.5.6 4 2.2 4 5.2"/>', brok: '<path d="M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2"/>' };
    const tl = (staffLook() ? [] : [["me", "My production"]]).concat(SAMPLE.team || staffLook() ? [["team", "Team production"]] : [], SAMPLE.brokOn ? [["brok", "Brokerage production"]] : []);
    const tabs = `<div class="ptabs">${tl.map(x => `<button class="ptab ${x[0]} ${prodTab === x[0] ? "on" : ""}" onclick="setProdTab('${x[0]}')"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[x[0]]}</svg><span>${x[1]}</span></button>`).join("")}</div>`;
    if (prodTab === "brok" && SAMPLE.brokOn) return header("Production") + `<div class="body pv">${tabs}${brokProdView()}</div>`;
    if (prodTab === "team" && (SAMPLE.team || staffLook())) return header("Production") + `<div class="body pv">${tabs}${teamProdView()}</div>`;
    return mine().replace('<div class="body">', '<div class="body">' + tabs);
  },
  agentprod() {
    if (!window.PEEK) return views.production();
    return views.productionMine().replace(/(<span>)My production(<\/span>)/, "$1" + esc(SAMPLE.agent.full) + " · Production$2");
  },
  productionMine() {
    const p = SAMPLE.prod;
    if (SAMPLE.live && (!p || p.all)) return header("My production") + `<div class="body"><div class="card" style="cursor:default"><div class="t">${SAMPLE.prodErr || !p ? "Could not load production" : "Pick an agent"}</div><div class="s">${SAMPLE.prodErr || !p ? "Please close the app and open it again." : 'Use the "View as" bar at the top to choose an agent and see their production.'}</div></div></div>`;
    const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const bars = (arr, fmt, kind, col, ly) => { const mx = Math.max(...arr, ...(ly || []), 1); return `<div class="bars">${arr.map((v, i) => `<div class="bc" ${v && p.closed ? `onclick="showDetail('${kind}',${i})" style="cursor:pointer"` : ""}><span class="bv">${v ? fmt(v) : ""}</span>${ly ? `<div class="pair"><i class="lyb" style="height:${Math.round((ly[i] || 0) / mx * 100)}%"></i><i style="height:${Math.round(v / mx * 100)}%;background:${col || "#4f7ab5"}"></i></div>` : `<i style="height:${Math.round(v / mx * 100)}%;background:${col || "#4f7ab5"}"></i>`}<span class="bm">${M[i]}</span></div>`).join("")}</div>`; };
    const lyV = p.lyVolByMonth && p.lyVolByMonth.some(x => x > 0) ? p.lyVolByMonth : null;
    const lyU = p.lyUnitsByMonth && p.lyUnitsByMonth.some(x => x > 0) ? p.lyUnitsByMonth : null;
    const lyNote = (() => { if (!lyU) return ""; const mo = new Date().getMonth(), r = n => Math.round(n * 10) / 10, now = r(p.unitsByMonth.slice(0, mo + 1).reduce((a, b) => a + b, 0)), was = r(lyU.slice(0, mo + 1).reduce((a, b) => a + b, 0)), d = r(now - was); const msg = d > 0 ? `<b>Ahead of last year:</b> ${now} units so far vs ${was} through ${M[mo]} in ${p.year - 1} (up ${d}).` : d < 0 ? `<b>Behind last year:</b> ${now} units so far vs ${was} through ${M[mo]} in ${p.year - 1} (down ${-d}).` : `<b>Even with last year:</b> ${now} units, same as ${p.year - 1} through ${M[mo]}.`; return `<div class="lynote">${msg}</div><div class="s" style="margin-top:6px"><span class="lykey gr" style="margin-left:0"></span>${p.year - 1} <span class="lykey tl"></span>${p.year}</div>`; })();
    const mo0 = new Date().getMonth(), sumTo = a => a ? a.slice(0, mo0 + 1).reduce((x, y) => x + y, 0) : 0;
    const cmp = (now, was, fmt) => { if (!(was > 0)) return ""; const d = now - was, up = d > 0, eq = Math.abs(d) < 1e-9; return `<div class="cmp ${eq ? "eq" : up ? "up" : "dn"}"><span>${eq ? "▬" : up ? "▲" : "▼"}</span> ${eq ? "Same as" : (up ? "Up " : "Down ") + fmt(Math.abs(d)) + " vs"} ${p.year - 1}</div>`; };
    const netNum = p.net ? Number(String(p.net[0]).replace(/[^0-9.-]/g, "")) : 0;
    const cmpK = i => i === 0 ? cmp(sumTo(p.unitsByMonth), sumTo(p.lyUnitsByMonth), x => Math.round(x * 10) / 10 + " units") : i === 1 ? cmp(sumTo(p.volByMonth), sumTo(p.lyVolByMonth), x => "$" + (Math.round(x * 10) / 10) + "M") : "";
    const hb = (rows, cols) => { const mx = Math.max(...rows.map(r => r[1]), 1); return rows.map((r, i) => `<div class="hb"><span>${esc(r[0])}</span><div class="meter"><i style="width:${Math.round(r[1] / mx * 100)}%;background:${cols ? cols[i % cols.length] : "#1a8d8f"}"></i></div><b>${r[1]}</b></div>`).join(""); };
    return header("My production") + `<div class="body">${SAMPLE.live ? "" : `<div class="demo2">Sample numbers</div>`}
      <div class="stat prof">${av(SAMPLE.agent.full || SAMPLE.agent.name, "lg")}<div><div class="t">${esc(SAMPLE.agent.name)}</div>${p.level || p.split ? `<div class="s">${p.level ? `<span class="pchip lvl">${esc(p.level)}</span>` : ""}${p.split ? ` <span class="pchip ${splitCls(p.split)}">${esc(p.split)} split</span>` : ""}</div>` : ""}${p.since ? `<div class="s">With KEY since ${p.since}${p.yrs ? ` · ${p.yrs} yrs` : ""}</div>` : ""}</div></div>
      ${ssCard()}
      ${p.net ? `<div class="kgrid"><div class="stat k" onclick="showDetail('net')" style="cursor:pointer"><div class="s">My net commission</div><div class="big sm">${p.net[0]}</div><div class="s">${p.year} · this year</div>${cmp(netNum, sumTo(p.lyNetByMonth), x => "$" + Math.round(x).toLocaleString("en-US"))}<div class="s tap">Tap to see the deals</div></div><div class="stat k" onclick="showDetail('netall')" style="cursor:pointer"><div class="s">My net commission</div><div class="big sm">${p.net[1]}</div><div class="s">all years</div><div class="s tap">Tap to see each year</div></div></div>` : ""}
      <div class="sec">${p.year} · this year</div>
      <div class="kgrid">${p.kpi.map((k, i) => `<div class="stat k" ${p.closed ? `onclick="showDetail('${["cu", "cv", "uc", "ac"][i]}')" style="cursor:pointer"` : ""}><div class="s">${k[0]}</div><div class="big sm">${k[1]}</div><div class="s">${k[2]}</div>${cmpK(i)}</div>`).join("")}</div>
      <div class="stat"><div class="t">Closed units by month</div>${bars(p.unitsByMonth, v => v, "mu", null, lyU)}${lyNote}<div class="s tap">Tap a month to see the deals</div></div>
      <div class="stat"><div class="t">Closed volume by month</div>${bars(p.volByMonth, v => "$" + v + "M", "mv", "#c9645a", lyV)}${lyV ? `<div class="s" style="margin-top:6px"><span class="lykey gr" style="margin-left:0"></span>${p.year - 1} <span class="lykey" style="background:#c9645a"></span>${p.year}</div>` : ""}<div class="s tap">Tap a month to see the deals</div></div>
      ${p.ucStage && p.ucStage.length ? `<div class="stat" ${p.ucList ? `onclick="showDetail('uc')" style="cursor:pointer"` : ""}><div class="t">Under contract by stage</div>${hb(p.ucStage, ["#1a8d8f", "#54acb1", "#2f5d9e", "#c0392b"])}</div>` : ""}
      ${p.listStage ? `<div class="stat"><div class="t">Listings by stage</div>${hb(p.listStage, ["#333333", "#666666", "#c0392b"])}</div>` : ""}
      ${p.mix ? `<div class="stat" ${p.closed ? `onclick="showDetail('cu')" style="cursor:pointer"` : ""}><div class="t">Closed deals: buy vs list</div>${hb(p.mix, ["#1a8d8f", "#2f5d9e"])}</div>` : ""}
      ${p.area ? `<div class="stat"><div class="t">Coverage area</div>${hb(p.area, ["#1a8d8f", "#54acb1", "#2f5d9e"])}</div>` : ""}
      ${p.deadlines ? `<div class="stat"><div class="row"><div class="t">Upcoming deadlines</div><span class="s">30 days</span></div>${p.deadlines.map(d => `<div class="s" style="margin-top:6px"><b>${d[0]}</b> ${esc(d[1])}</div>`).join("")}</div>` : ""}
      ${p.years ? `<div class="sec dark">Overall · all years</div><div class="stat" style="overflow-x:auto"><table class="yt"><tr><th>Year</th><th>Closed</th><th>Volume</th><th>Buy</th><th>List</th><th>Ref</th><th>Net</th></tr>${p.years.map(y => `<tr>${y.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>` : ""}</div>`;
  },
  goal() {
    const p = SAMPLE.prod;
    if ((!p || !p.closed) && SAMPLE.team) return header("My goal") + `<div class="body">${goalTabs(goalTab === "agents" ? "agents" : "team")}${goalTab === "agents" ? agentsView() : goalBody(teamStats(), true)}</div>`;
    if (!p || !p.closed) return header("My goal") + `<div class="body">${loadCard("your numbers", "refreshNow()")}</div>`;
    const tabs = SAMPLE.team ? goalTabs(goalTab) : "";
    if (goalTab === "agents" && SAMPLE.team) return header("My goal") + `<div class="body">${tabs}${agentsView()}</div>`;
    if (goalTab === "team" && SAMPLE.team) return header("My goal") + `<div class="body">${tabs}${goalBody(teamStats(), true)}</div>`;
    const g = getGoal(), nx = SAMPLE.goalNext, ed = window.GOAL_EDIT || (!g && !nx), was = nextOn() ? nx : g;
    if (!ed && !g) return header("My goal") + `<div class="body">${tabs}${nextGoalCard()}${goalBtns(nx.y)}</div>`;
    if (ed) return header("Set your goals") + `<div class="body">${tabs}<div class="card gcard"><svg class="gic64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fdf0d8"/><circle cx="32" cy="32" r="20" fill="none" stroke="#d9a233" stroke-width="4"/><circle cx="32" cy="32" r="11" fill="none" stroke="#d9a233" stroke-width="4"/><circle cx="32" cy="32" r="3.5" fill="#d9a233"/><path d="M32 32L50 14" stroke="#26343a" stroke-width="3" stroke-linecap="round"/></svg><div class="gt">Welcome, ${esc(SAMPLE.agent.name)}</div><div class="s">Set your goals for ${setYear()}. You can change them later.</div></div>
      <div class="card"><div class="gh2">Units goal</div><div class="s">How many deals do you want to close?</div><input id="gU" type="number" inputmode="decimal" min="1" placeholder="e.g. 24" class="gin" value="${was && was.u ? was.u : ""}">
      <div class="gh2">Volume goal</div><div class="s">How much sales volume do you want to close?</div><input id="gV" type="number" inputmode="numeric" min="1" placeholder="e.g. 9000000" class="gin" value="${was && was.v ? was.v : ""}">
      <div class="gh2">Commission goal</div><div class="s">How much commission do you want to earn?</div><input id="gC" type="number" inputmode="numeric" min="0" placeholder="e.g. 150000" class="gin" value="${was && was.c ? was.c : ""}">
      ${(() => { const ly = (p.ylist || []).find(y => y.y === p.year - 1); return ly ? `<div class="s">Last year: ${Math.round(ly.u * 10) / 10} deals, ${moneyS(ly.v)}. This helps us show your progress.</div>` : ""; })()}</div>
      <button class="btn pri" onclick="saveGoal()">Save my goals</button>${g || nx ? `<button class="btn" style="margin-top:8px" onclick="GOAL_EDIT=false;render()">Cancel</button>` : ""}</div>`;
    return header("My goal") + `<div class="body">${tabs}${nextGoalCard()}${goalBody(myStats(g), false)}</div>`;
  },
  va() {
    const v = SAMPLE.va, L = v.list || [], brk = L.filter(x => x.state === "break" || x.onBreak).length, on = L.filter(x => x.state === "on" || (x.on && !x.onBreak && !x.state)).length;
    const live = SAMPLE.vaLive;
    const tag = { on: "On shift", late: "Not timed in yet", wait: "Starts later", done: "Done for today" };
    if (live && !L.length) return header("VA schedule") + `<div class="body"><div class="card" style="cursor:default"><div class="t">No schedule for today</div><div class="s">${esc(v.date || "")}</div></div></div>`;
    return header("VA schedule") + `<div class="body">${live ? "" : `<div class="demo2">Sample schedule</div>`}<div class="sub">${esc(v.date)}${/eastern/i.test(v.date || "") ? "" : " · Eastern time"} · ${on} on shift${brk ? " · " + brk + " on break" : ""}</div><div class="vagrid">` +
      [...L].sort((a, b) => (vaLine(a) - vaLine(b)) || vaRank(a.n) - vaRank(b.n)).map(x => ["wait", "late"].includes(x.state) ? `<div class="va off"><div class="nm">${av(x.n, "sm")}${esc(x.n)}</div><span class="s">${x.state === "wait" ? "Starts later" : "Not timed in yet"} · ${esc(x.time)}</span></div>` : x.state === "done" ? `<div class="va off"><div class="nm">${av(x.n, "sm")}${esc(x.n)}</div><span class="s">Shift ended · ${esc(x.time)}</span></div>` : (x.state === "break" || x.onBreak) ? `<div class="va brk"><div class="nm">${av(x.n, "lg")}${esc(x.n)}</div><span class="tag bt">☕ ON BREAK</span>
        <div class="backbox"><small>Back at</small>${esc(x.back)}</div><div class="s" style="margin-top:6px">${esc(x.brk || "")}</div><div class="s">Shift ${esc(x.time)}</div></div>`
      : (x.state ? x.state !== "off" : x.on) ? `<div class="va ${x.state === "done" ? "dn" : ""}${x.state && x.state !== "on" ? " gry" : ""}"><div class="nm">${av(x.n, "lg")}${esc(x.n)}</div><span class="tag">${esc(tag[x.state] || "On shift")}</span>
        <div><b>${esc(x.time)}</b></div>${x.state === "on" && x.pct !== undefined ? `<div class="meter"><i style="width:${x.pct}%"></i></div>` : ""}<div class="s">${esc(x.note || "")}</div>${x.brk ? `<div class="s">${esc(x.brk)}</div>` : ""}</div>`
        : `<div class="va off"><div class="nm">${av(x.n, "sm")}${esc(x.n)}</div><span class="s">${esc(x.label || "Day off")}</span></div>`).join("") + `</div></div>`;
  }
};

/* ---- ISA Scorecard preview (12/17): Jen, Kelda and Alan only. SAMPLE numbers until KOS tracks buyer reps and ZHL. ---- */
/* 12/22: in View as, follow the person being viewed, so an agent's view never shows ISA. */
const isaSee = () => /^(alan|kelda|jen|jennifer)\b/i.test(String((AUTH.viewAs ? SAMPLE.agent.full : AUTH.name) || "").trim());
const prospBtn = () => `<button class="prospbtn" onclick="prospectShift()"><span class="pico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 15l2.5 2.5L16 13"/></svg></span><span class="ptx"><b>Sign up for Prospecting shift</b><small>Pick your shift on the team portal</small></span><span class="chev">›</span></button>`;
const ISA_CAL = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 15l2.5 2.5L16 13"/></svg>`;
const ISA_PPL = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.600 3-5.500 6.500-5.500s5.900 1.900 6.500 5.500"/><path d="M16 5.500a3.200 3.200 0 0 1 0 5.800M18 14.800c2 .8 3.200 2.500 3.600 5.200"/></svg>`;
const prospToo = () => !staffLook() || /^(jen|jennifer)\b/i.test(String(AUTH.name || "").trim()); /* Jen 12/17: she gets the Prospecting tile too */
const isaRow = () => `<div class="grid isarow"><button class="tile t-isa${prospToo() ? "" : " solo"}" onclick="go('#/isa')"><span class="ico">${ISA_PPL}</span>ISA<small>Not live yet</small></button>${!prospToo() ? "" : `<button class="tile t-pros" onclick="prospectShift()"><span class="ico">${ISA_CAL}</span>Prospecting shift</button>`}</div>`;
const ISA_SAMPLE = { m: ["This month", [4, 3, 12, 5, 3, 1, 0]], l: ["Last month", [3, 2, 10, 4, 2, 1, 1]], y: ["This year", [21, 17, 74, 31, 18, 7, 4]] };
let isaPer = "m";
function isaPick(k) { isaPer = k; render(); }
function isaView() {
  if (!isaSee()) return `<div class="body"><button class="btn" onclick="go('#/')">Back to home</button></div>`;
  const v = ISA_SAMPLE[isaPer][1], L = ["Buyer reps signed", "Sent to Zillow Home Loans", "Appts set", "Met with agent", "Touring homes", "Offers submitted", "Under contract"];
  const stalled = [["Sample lead 1", "Appt set · Agent A", 18], ["Sample lead 2", "Met with · Agent B", 15]];
  return `<div class="hdr"><div class="bar"><button aria-label="Back" onclick="goBack()"><i>‹</i><u>Back</u></button><span>ISA</span><span class="rgrp"></span></div></div><div class="body">
    <div class="isanote"><b>Not live yet</b>Sample numbers for layout only. Only Jen, Kelda and Alan see this.</div>
    <div class="isachips">${Object.keys(ISA_SAMPLE).map(k => `<button class="${k === isaPer ? "on" : ""}" aria-pressed="${k === isaPer}" onclick="isaPick('${k}')">${ISA_SAMPLE[k][0]}</button>`).join("")}</div>
    <div class="isagrid">${L.map((n, i) => `<div class="isacard"><b>${v[i]}</b><span>${n}</span></div>`).join("")}</div>
    <div class="isah">Stalled after handoff</div>
    <div class="card" style="cursor:default">${stalled.map(x => `<div class="isarowx"><div><div class="t">${x[0]}</div><div class="s">${x[1]}</div></div><b>${x[2]} days</b></div>`).join("")}</div></div>`;
}
function render() {
  if (!AUTH.token && !AUTH.session) { $("#app").innerHTML = loginView(); mountGoogle(); return; }
  if (AUTH.busy) {
    $("#app").innerHTML = `<div class="login"><img class="logo" src="logo-line.png" alt="KEY Real Estate"><img class="kos" src="kos-title2.png" alt="KOS Key Operating System"><div class="lbot"><div class="ld"><div class="spin"></div></div><h2>Loading…</h2><p class="s" id="ldmsg">Signing you in…</p><div class="pbar"><i id="ldbar"></i></div><p class="s" id="ldsec"></p><div class="wi"><b>What you will see inside</b><div class="wic" id="wic"></div></div></div></div>`;
    const IC = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    const WI = [[IC('<path d="M12 5v14M5 12h14"/>'), "New request", "Send a request to the VAs by voice, typing, or attaching a file.", "#d97706"], [IC('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'), "My requests", "See who is working on it and when the VA needs you.", "#2563eb"], [IC('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'), "My deals", "Your own deals, in one place.", "#16a34a"], [IC('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'), "My production", "Your closed units and volume. Tap any card to see the deals.", "#7c3aed"], [IC('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), "VA schedule", "Who is working today.", "#db2777"]];
    let wi = 0; const showWi = () => { const e = $("#wic"); if (!e) return; const w = WI[wi++ % WI.length]; e.style.opacity = 0; setTimeout(() => { if (!$("#wic")) return; e.innerHTML = `<span class="wiic" style="color:${w[3]};background:${w[3]}1f">${w[0]}</span><span><b>${w[1]}</b>${w[2]}</span>`; e.style.opacity = 1; }, 250); };
    showWi(); clearInterval(window._wi); window._wi = setInterval(() => { if (!$("#wic") || !AUTH.busy) { clearInterval(window._wi); return; } showWi(); }, 3500);
    clearInterval(window._ld); const t0 = Date.now(), M = ["Signing you in…", "Checking your access…", "Getting your deals…", "Getting your production numbers…", "Getting today's VA schedule…", "Almost there…", "Still working, thank you for waiting…"];
    window._ld = setInterval(() => { const m = $("#ldmsg"); if (!m || !AUTH.busy) { clearInterval(window._ld); return; } const sec = Math.floor((Date.now() - t0) / 1000); m.textContent = M[Math.min(M.length - 1, Math.floor(sec / 4))]; $("#ldbar").style.width = Math.min(95, 100 * (1 - Math.exp(-sec / 18))) + "%"; $("#ldsec").textContent = sec < 8 ? "This can take up to a minute the first time." : "Working… " + sec + " seconds. Please keep this screen open."; }, 500);
    return;
  }
  if (window.PEEK && !/^#?\/agentprod/.test(location.hash)) unPeek();
  const h = location.hash.replace(/^#\/?/, ""), [name, arg] = h.split("/");
  const v = name === "isa" ? isaView : views[name || "home"] || views.home;
  const keepY = (render.last === location.hash) ? window.scrollY : 0; render.last = location.hash;
  if (name !== "goal") window.GOAL_EDIT = false;
  if (!name) window.DEAL_Q = ""; /* a new visit to My deals starts with an empty search */
  const typed = document.activeElement && document.activeElement.id === "dealq" && name === "deals" ? document.activeElement.selectionStart : null;
  $("#app").innerHTML = v(arg);
  if (typed !== null && $("#dealq")) { $("#dealq").focus(); $("#dealq").setSelectionRange(typed, typed); }
  if (!name || name === "attention") freshForms();
  if (name === "daily" && SAMPLE.live && Date.now() - (render.duAt || 0) > 15000) { render.duAt = Date.now(); loadDaily(); }
  if (keepY) window.scrollTo(0, keepY);
}
window.addEventListener("hashchange", render);
/* Phone back button: step back through the app, and never exit from Home. */
(function () {
  try {
    const h0 = location.hash, base = location.pathname + location.search;
    history.replaceState({ k: -1 }, "", base);
    history.pushState({ k: 0 }, "", base + "#/");
    if (h0 && h0 !== "#" && h0 !== "#/") history.pushState({ k: 1 }, "", base + h0);
    window.addEventListener("popstate", e => { if (e.state && e.state.k === -1) history.go(1); });
  } catch (e) {}
})();
function goBack() { if (history.state && history.state.k >= 1) history.back(); else go("#/"); }
/* Phone back button closes an open pop-up first and stays on the same page (Jen, 12/22/2026).
   An open pop-up adds one history step (ov). If the pop-up was closed by tapping, the next Back skips that left-over step. */
(function () {
  const SEL = "#staffsheet,#greetsheet,#sfpop,#minpop,#dupop,.msheet";
  const isOpen = () => !$("#sheet").hidden || !!document.querySelector(SEL);
  const push = history.pushState.bind(history);
  let cur = history.state;
  history.pushState = (s, t, u) => { push(s, t, u); cur = s; };
  const mark = () => { if (isOpen() && cur && !cur.ov) history.pushState({ k: Math.max(cur.k, 0) + 1, ov: 1 }, "", location.href); };
  window.addEventListener("popstate", e => {
    const was = cur; cur = e.state; if (!cur || !was || cur.k >= was.k) return;
    if (isOpen()) {
      if (sfBusy && document.getElementById("sfpop")) { mark(); return; }
      if (!$("#sheet").hidden) closeSheet();
      document.querySelectorAll(SEL).forEach(x => x.remove());
    } else if (was.ov && cur.k >= 1) history.back();
  });
  const mo = new MutationObserver(mark);
  mo.observe(document.body, { childList: true }); mo.observe($("#phone"), { childList: true }); mo.observe($("#sheet"), { attributes: true, attributeFilter: ["hidden"] });
})();

const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fU = n => n + (n > 1 ? " units" : " unit"), fM = n => "$" + Math.round(n).toLocaleString("en-US");
/* Sales sheet PDF for a listing or buyer presentation (Jen, 12/23/2026). KOS makes the file; the ticket from our server says for which agent. */
const SS_GATE = "https://script.google.com/macros/s/AKfycbyq8qQuinBhAoWyk4-YGMlcCZk0J9PoUL7ScSWsJGAFmAY744cD6k0ei_pu8va91MAL/exec";
let SS_FILE = null;
function ssCard() {
  if (/cappucci/i.test(SAMPLE.agent.full || "")) return ""; // Team agents only
  return `<button class="stat sscard" onclick="ssOpen()"><span class="ssic"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5"/></svg></span><span><b>Sales sheet PDF</b><small>For a listing or buyer presentation</small></span></button>`;
}
function ssPanel(html) { const s = $("#sheet"); s.innerHTML = `<div class="panel sspanel" role="dialog" aria-modal="true" aria-label="Sales sheet">${html}</div>`; s.hidden = false; s.onclick = e => { if (e.target === s) ssClose(); }; }
function ssClose() { const s = $("#sheet"); s.hidden = true; s.innerHTML = ""; s.onclick = null; SS_FILE = null; }
function ssOpen(err, was) {
  const y = (SAMPLE.prod && SAMPLE.prod.year) || new Date().getFullYear(), w = was || {}, sel = (a, b) => a === b ? " selected" : "";
  ssPanel(`<h2>Sales sheet</h2><div class="s" style="margin:-6px 0 14px">${esc(SAMPLE.agent.full || SAMPLE.agent.name)}</div>
    <label class="ssl">Which sales<select id="ssPer"><option value="year">${y}</option><option value="12m"${sel(w.period, "12m")}>Last 12 months</option><option value="all"${sel(w.period, "all")}>All sales</option></select></label>
    <label class="ssl">Use for<select id="ssUse"><option value="listing">Listing presentation</option><option value="buyer"${sel(w.use, "buyer")}>Buyer presentation</option></select></label>
    ${err ? `<div class="sserr" role="alert">${esc(err)}</div>` : ""}<button class="btn pri" onclick="ssMake()">Make PDF</button><button class="link sslink" onclick="ssClose()">Close</button>`);
}
async function ssMake() {
  const o = { period: $("#ssPer").value, use: $("#ssUse").value }, box = {};
  if (!SAMPLE.live) return ssOpen("Please sign in first.", o);
  ssPanel(`<div style="text-align:center;padding:26px 0"><div class="spin" style="margin:0 auto 14px"></div><b>Making the PDF…</b><div class="s" style="margin-top:6px">Getting the sales and photos. This can take a few seconds.</div></div>`);
  const mine = $("#sheet").firstElementChild, gone = () => $("#sheet").firstElementChild !== mine; // closed while waiting
  let file = null, homes = 0, err = "";
  try {
    const t = await call(Object.assign({ action: "salesTicket" }, o, window.PEEK && window.PEEK.email ? { viewAs: window.PEEK.email } : {}));
    if (!t || !t.ok) err = t && t.error === "PICK_AGENT" ? "Pick an agent first, using View as." : "Could not make the PDF. Please try again.";
    else {
      const j = await (await fetch(SS_GATE, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ action: "salesSheet", ticket: t.ticket }) })).json();
      if (!j || !j.ok) err = (j && j.error && j.error.message) || "Could not make the PDF. Please try again.";
      else { const b = atob(j.data.base64), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); file = new File([a], j.data.name, { type: "application/pdf" }); homes = j.data.homes; }
    }
  } catch (e) { err = "Check your connection and try again."; }
  if (gone()) return;
  if (!file) return ssOpen(err, o);
  SS_FILE = file;
  const can = navigator.canShare && navigator.canShare({ files: [file] });
  ssPanel(`<h2>Your PDF is ready</h2><div class="s" style="margin:-6px 0 14px;overflow-wrap:anywhere">${esc(file.name)} · ${homes} ${homes === 1 ? "home" : "homes"}</div>
    ${can ? `<button class="btn pri" onclick="ssShare()">Share or attach</button>` : ""}<button class="btn${can ? "" : " pri"} ssdl" onclick="ssSave()">Download</button><button class="link sslink" onclick="ssClose()">Close</button>`);
}
async function ssShare() { try { await navigator.share({ files: [SS_FILE], title: SS_FILE.name }); } catch (e) { if (e && e.name !== "AbortError") toast("Could not share. Use Download."); } }
function ssSave() { const u = URL.createObjectURL(SS_FILE), a = document.createElement("a"); a.href = u; a.download = SS_FILE.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
function showDetail(kind, i) {
  const p = SAMPLE.prod; if (!p || !p.closed) return;
  let title, sub, rows;
  const dts = c => { const m = String(c.date || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? +m[3] * 372 + +m[1] * 31 + +m[2] : 0; }, newest = list => list.slice().sort((a, b) => dts(b) - dts(a));
  const cl = list => newest(list).map(c => `<div class="dr"><div><div class="tt">${esc(c.addr)}</div>${c.date ? `<div class="cdl">Closed ${esc(c.date)}</div>` : ""}<div class="s">${c.side} side${c.client ? " · " + esc(c.client) : ""}</div></div><b>${kind === "cv" || kind === "mv" ? fM(c.vol) : fU(c.units)}</b></div>`).join("");
  const fD = x => "$" + Math.round(x || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const nl = list => newest(list).map(c => `<div class="dr"><div><div class="tt">${esc(c.addr)}</div>${c.date ? `<div class="cdl">Closed ${esc(c.date)}</div>` : ""}<div class="s">${c.side} side${c.client ? " · " + esc(c.client) : ""}</div></div><b>${fD(c.net)}</b></div>`).join("");
  const SRC = "Source: KOS · All Closed · Lead Agent Net, by closing date";
  if (kind === "net") { const L = p.closed.filter(c => c.net !== undefined); title = "Net commission " + p.year; sub = p.net[0] + " · " + L.length + " closings"; rows = L.length ? nl(L) + `<div class="s" style="padding:10px 0">${SRC}</div>` : `<div class="s" style="padding:12px 0">The deal list is still loading. Close the app, open it again and try in a minute.</div>`; }
  else if (kind === "netall") { const Y = p.ylist || []; title = "Net commission · all years"; sub = p.net[1]; rows = Y.length ? Y.slice().reverse().map(y => `<div class="dr" onclick="showDetail('yr',${y.y})" style="cursor:pointer"><div><div class="tt">${y.y}</div><div class="s">${fU(y.u)} closed · ${fM(y.v)} · ${y.b} buy / ${y.l} list</div></div><b>${fD(y.net)} ›</b></div>`).join("") + `<div class="s" style="padding:10px 0">Tap a year to see its deals. ${SRC}</div>` : `<div class="s" style="padding:12px 0">The yearly numbers are still loading. Close the app, open it again and try in a minute.</div>`; }
  else if (kind === "yr") { const L = (p.ydeals && p.ydeals[i]) || [], Y = (p.ylist || []).find(y => y.y === i); title = "Net commission " + i; sub = (Y ? fD(Y.net) + " · " : "") + L.length + " closings"; rows = nl(L) + `<div class="s" style="padding:10px 0">${SRC}</div><button class="btn" onclick="showDetail('netall')">‹ All years</button>`; }
  else if (kind === "cu" || kind === "cv") { const L = p.closed, vol = kind === "cv"; title = vol ? "Closed volume" : "Closed units"; sub = vol ? fM(L.reduce((a, c) => a + c.vol, 0)) + " · " + L.length + " closings in " + p.year : fU(L.reduce((a, c) => a + c.units, 0)) + " in " + p.year; rows = L.length ? cl(L) : ""; }
  else if (kind === "mu" || kind === "mv") { const L = p.closed.filter(c => c.m === i), vol = kind === "mv"; title = MN[i] + " " + p.year; sub = vol ? fM(L.reduce((a, c) => a + c.vol, 0)) : fU(L.reduce((a, c) => a + c.units, 0)); rows = cl(L); }
  else if (kind === "uc") { title = "Under contract"; sub = p.ucList.length + " deals"; rows = p.ucList.map(c => `<div class="dr"><div><div class="tt">${esc(c.addr)}</div>${c.date ? `<div class="cdl">Closing ${esc(c.date)}</div>` : ""}${c.ucd ? `<div class="ucd">UC Date ${esc(c.ucd)}</div>` : ""}<div class="s">${esc(c.stage)} · ${c.side} side</div></div><b>${esc(c.price)}</b></div>`).join(""); }
  else { title = "Active listings"; sub = p.actList.length + " listings"; rows = p.actList.map(c => `<div class="dr"><div><div class="tt">${esc(c.addr)}</div><div class="s">${esc(c.stage || "Active")} · ${c.side} side</div></div><b>${esc(c.price)}</b></div>`).join(""); }
  const s = $("#sheet"); s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); };
  s.innerHTML = `<div class="panel dpanel"><h2>${esc(title)}</h2><div class="s" style="margin:-6px 0 10px">${esc(sub)}</div><div class="dlist">${rows || `<div class="s" style="padding:12px 0">Nothing here yet.</div>`}</div><button class="btn pri" style="margin-top:12px" onclick="closeSheet()">Close</button></div>`;
}
/* ---- Team under contract / Team sold lists (read-only). Units = Sides, Volume = Volume column (never Sales Price). ---- */
function showTeamList(kind) {
  const T = SAMPLE.team || {}, p = SAMPLE.prod || {}, uc = kind === "uc" || kind === "brokuc", bk = kind === "brok" || kind === "brokuc";
  // Use a team-wide list from the server if it sends one; otherwise fall back to the deal lists the app already has.
  let L = bk ? ((SAMPLE.brokG || {})[uc ? "ucList" : "soldList"] || null) : uc ? (T.ucList || (p.all ? null : p.ucList) || (SAMPLE.deals || []).filter(x => x.st === "uc" || x.st === "soon")) : (T.soldList || (p.all ? null : p.closed));
  const s = $("#sheet"); s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); };
  const wrap = (title, sub, body) => { s.innerHTML = `<div class="panel dpanel"><h2>${esc(title)}</h2><div class="s" style="margin:-6px 0 10px">${esc(sub)}</div><div class="dlist">${body}</div><button class="btn pri" style="margin-top:12px" onclick="closeSheet()">Close</button></div>`; };
  if (!L) { wrap(uc ? (bk ? "Brokerage under contract" : "Team under contract") : bk ? "Brokerage sold" : "Team sold", "", `<div class="s" style="padding:12px 0">The deal list is not available yet. The totals on the card are correct.</div>`); return; }
  const num = x => parseFloat(String(x || "").replace(/[^0-9.]/g, "")) || 0, n1 = x => String(Math.round(x * 10) / 10);
  const U = c => c.units !== undefined ? c.units : (c.gu !== undefined ? c.gu : 1), V = c => c.vol !== undefined ? c.vol : (c.gv !== undefined ? c.gv : num(c.price));
  const now = new Date(), Y = now.getFullYear(), M = now.getMonth();
  const pd = c => { const m = String(c.date || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(+m[3], +m[1] - 1, +m[2]) : null; };
  const eom = k => { const e = new Date(Y, M + k + 1, 0); return "Closing by end of " + MN[e.getMonth()] + " · " + String(e.getMonth() + 1).padStart(2, "0") + "/" + String(e.getDate()).padStart(2, "0") + "/" + e.getFullYear(); };
  const G = uc ? [[eom(0), []], [eom(1), []], ["Closing later", []], ["No closing date yet", []]] : [];
  L.forEach(c => {
    const d = pd(c);
    if (uc) G[!d ? 3 : (d.getFullYear() - Y) * 12 + d.getMonth() - M <= 0 ? 0 : (d.getFullYear() - Y) * 12 + d.getMonth() - M === 1 ? 1 : 2][1].push(c);
    else { const k = d ? d.getFullYear() * 12 + d.getMonth() : -1; let g = G.find(z => z.k === k); if (!g) { g = [d ? "Closed in " + MN[d.getMonth()] + " " + d.getFullYear() + (k === Y * 12 + M ? " · this month" : "") : "No closing date", []]; g.k = k; G.push(g); } g[1].push(c); }
  });
  if (!uc) G.sort((x, y) => y.k - x.k);
  G.forEach(g => g[1].sort((x, y) => uc ? ((pd(x) || 9e15) - (pd(y) || 9e15)) : ((pd(y) || 0) - (pd(x) || 0))));
  const row = c => `<div class="dr"><div><div class="tt">${esc(c.addr)}</div>${c.date ? `<div class="cdl">${uc ? "Closing " : "Closed "}${esc(c.date)}</div>` : ""}${uc && c.ucd ? `<div class="ucd">UC Date ${esc(c.ucd)}</div>` : ""}<div class="s">${[c.agent ? esc(c.agent) : "", c.stage && uc ? esc(c.stage) : "", c.side + " side"].filter(Boolean).join(" · ")}</div></div><b>${n1(U(c))} ${U(c) === 1 ? "side" : "sides"}<br><span class="s">${fM(V(c))}</span></b></div>`;
  const body = G.filter((g, i) => g[1].length || (uc && i === 0)).map(g => `<div class="gh" style="border-radius:8px;margin:12px 0 4px">${g[0]}<span class="cnt">${n1(g[1].reduce((a, c) => a + U(c), 0))} ${g[1].reduce((a, c) => a + U(c), 0) === 1 ? "side" : "sides"} · ${moneyS(g[1].reduce((a, c) => a + V(c), 0))}</span></div>` + (g[1].length ? g[1].map(row).join("") : `<div class="s" style="padding:8px 0">No deals closing this month.</div>`)).join("");
  wrap(uc ? (bk ? "Brokerage under contract" : "Team under contract") : (bk ? "Brokerage sold " : "Team sold ") + Y, n1(L.reduce((a, c) => a + U(c), 0)) + " sides · " + fM(L.reduce((a, c) => a + V(c), 0)), body || `<div class="s" style="padding:12px 0">Nothing here yet.</div>`);
}
async function doInstall() { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); }

/* ---- New request / reply sheet (Option A: chips on one screen) ---- */
let files = [], rec = null, sel = { type: "Deal", urg: "By end of day", when: "today", date: "", prop: "" }, replyId = null, urgAsk = false;
const TYPES = ["Deal", "Listing", "Marketing", "Client / Lead", "Other"];
const URG = [["Urgent", "within 1 hour"], ["By end of day", "today"], ["Tomorrow", "tomorrow"], ["Next week", "next week"]];
const chip = (label, on, fn, cls = "") => `<button class="chip ${cls} ${on ? "on" : ""}" onclick="${fn}">${label}</button>`;
function sheetHTML() {
  const reply = replyId !== null;
  const T = (ico, name, sub, u, w, on, cls = "") => `<button class="tile2 ${cls} ${on ? "on" : ""}" onclick="pickUrg('${u}','${w}')"><span>${ico}</span>${name}${sub ? `<small>${sub}</small>` : ""}</button>`;
  return `<div class="panel"><h2>${reply ? "Reply" : "New request"}</h2>
    <textarea id="msg" placeholder="${reply ? "Type your answer…" : "Tell us what you need…"}">${esc(sheetText)}</textarea>
    <div class="acts"><button class="btn" id="micb" onclick="toggleMic()">🎙 Talk</button>
      <label class="btn" style="text-align:center;display:flex;align-items:center;justify-content:center">📎 Attach<input type="file" id="fi" multiple hidden onchange="addFiles(this)"></label></div>
    <div class="files" id="fl">${files.map(f => "📎 " + esc(f.name)).join("  ")}</div>
    ${reply ? "" : `<div class="lbl">When do you need it?</div>
    <div class="sq2">${T("🕔", "By end of day", "", "By end of day", "today", sel.urg === "By end of day" && !sel.date)}
      ${T("🌅", "Tomorrow", "", "Tomorrow", "tomorrow", sel.urg === "Tomorrow" && !sel.date)}
      ${T("🗓", "Next week", "", "Next week", "next week", sel.urg === "Next week" && !sel.date)}
      ${T("📅", "Pick a date", "", "__date", "", !!sel.date)}</div>
    ${sel.urg === "Urgent" ? `<div class="tile2 wide on urg" style="margin-top:8px"><span>⚡</span>Urgent · within 1 hour<small><a href="#" onclick="pickUrg('By end of day','today');return false">Change</a></small></div>` : urgAsk ? `<div class="urgask"><b>Urgent means within 1 hour.</b>Your VA drops everything else for this. Is it really that urgent?<div class="r"><button onclick="urgAsk=false;paint()">No, end of day</button><button class="y" onclick="urgAsk=false;pickUrg('Urgent','within 1 hour')">Yes, urgent</button></div></div>` : `<button class="link urgpill" onclick="urgAsk=true;paint()">Need it sooner? Mark urgent</button>`}
    ${sel.date ? `<input type="datetime-local" id="dt" class="dtin" value="${sel.date}" onchange="sel.date=this.value">` : ""}`}
    <button class="btn pri" style="margin-top:14px" onclick="send()">${reply ? "Send reply" : "Send request"}</button>
    <button class="link" style="width:100%;background:none;border:0" onclick="closeSheet()">Cancel</button>
    <div class="note" id="vn"></div></div>`;
}
let sheetText = "";
function paint() { const m = $("#msg"); if (m) sheetText = m.value; $("#sheet").innerHTML = sheetHTML(); }
function openSheet() { files = []; sheetText = ""; $("#sheet").innerHTML = ""; paint(); const s = $("#sheet"); s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); }; }
function openNew() { replyId = null; urgAsk = false; sel = { type: "Deal", urg: "By end of day", when: "today", date: "", prop: "" }; openSheet(); }
let todoTab = "todo";
function setTodoSort(k) { ls("todosort", k); render(); }
function setTodoTab(t) { todoTab = t; if (t === "brain" && !SAMPLE.brain) loadBrainList(); render(); }
async function loadBrainList() { try { const r = await call({ action: "brainList" }); SAMPLE.brain = r && r.ok ? r.ideas : { err: true }; } catch (e) { SAMPLE.brain = { err: true }; } if (location.hash === "#/todos") render(); }
function brainList() {
  const b = SAMPLE.brain;
  if (!b) { loadBrainList(); return loadCard("Brain Dump/Projects"); }
  if (!Array.isArray(b)) return errCard("Brain Dump/Projects");
  const dnum = d => { const m = String(d || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? +m[3] * 10000 + +m[1] * 100 + +m[2] : 99999999; };
  const tdn = (() => { const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()), g = k => +p.find(q => q.type === k).value; return g("year") * 10000 + g("month") * 100 + g("day"); })();
  const sortK = ls("todosort") === "due" ? "due" : "created";
  const cr = x => String(x.cat || x.created || "");
  const ord = b.slice().sort((x, y) => sortK === "due" ? (dnum(x.due) - dnum(y.due)) || cr(y).localeCompare(cr(x)) : cr(y).localeCompare(cr(x)) || (dnum(x.due) - dnum(y.due)));
  const sortH = `<div class="tsort">Sort by <button class="${sortK === "created" ? "on" : ""}" onclick="setTodoSort('created')">Created date</button><button class="${sortK === "due" ? "on" : ""}" onclick="setTodoSort('due')">Due date</button></div>`;
  const addd = x => { const m = String(x.created || "").match(/^\d{4}-(\d{2})-(\d{2})/); return m ? m[1] + "/" + m[2] : ""; };
  return sortH + `<div class="sub">${b.length} open ideas · ${sortK === "due" ? "soonest due first" : "newest first"}</div>` + (b.length ? ord.map(x => { const dn = dnum(x.due), dc = x.over ? "d-over" : dn === tdn ? "d-today" : "d-n"; return `<div class="card todo c-prog ${x.over ? "warn" : ""}" style="cursor:default"><div class="row"><div><div class="t">${esc(x.name)}</div></div><span class="pill st-prog">${esc(x.status || "New")}</span></div><div class="tdm">${x.due ? `<span class="dchip ${dc}">${x.over ? "Overdue · " : dn === tdn ? "Due today · " : "Due "}${esc(x.due.slice(0, 5))}</span>` : `<span></span>`}${addd(x) ? `<span class="s">Added ${addd(x)}</span>` : ""}</div></div>`; }).join("") : `<div class="card" style="cursor:default"><div class="t">Nothing here yet</div></div>`);
}
function openNewTodo() {
  const s = $("#sheet"); stopMic();
  s.innerHTML = `<div class="panel"><h2>New To-Do</h2><textarea id="tdname" placeholder="What do you need to do?"></textarea>
    <label class="s" style="display:block;margin:10px 0 4px">Due date (optional)</label><input id="tddue" type="date" style="width:100%;padding:12px;font-size:16px;border:1px solid var(--line);border-radius:10px">
    <button class="btn pri" style="margin-top:14px" onclick="saveNewTodo()">Save to my To-Do List</button>
    <button class="link" style="width:100%;background:none;border:0" onclick="closeSheet()">Cancel</button><div class="note" id="tdn"></div></div>`;
  s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); };
}
async function saveNewTodo() {
  const name = ($("#tdname").value || "").trim(), due = $("#tddue").value || ""; if (!name) { $("#tdn").textContent = "Type the to-do first."; return; }
  try { const r = await call({ action: "newTodo", name, due }); if (r && r.ok) { closeSheet(); const dd = due ? due.slice(5, 7) + "/" + due.slice(8, 10) + "/" + due.slice(0, 4) : ""; const it = { id: "new" + Date.now(), name, prop: "", phase: "", status: "To Do", due: dd, over: false, type: "", created: new Date().toISOString().slice(0, 10), cat: new Date().toISOString(), by: "You", notes: [] }; SAMPLE.todos = Array.isArray(SAMPLE.todos) ? [it].concat(SAMPLE.todos) : [it]; toast("Added to your To-Do List"); render(); setTimeout(loadTodos, 9000); return; } } catch (e) { }
  $("#tdn").textContent = "Saving new to-dos is not turned on yet. Nothing was saved. Your text is still here.";
}
function openBrain() {
  const s = $("#sheet"); stopMic(); files = []; sheetText = "";
  s.innerHTML = `<div class="panel"><h2>Brain Dump/Projects</h2><textarea id="msg" placeholder="Type or talk. One thought or many."></textarea>
    <label class="s" style="display:block;margin:10px 0 4px">Due date (optional)</label><input id="bddue" type="date" style="width:100%;padding:12px;font-size:16px;border:1px solid var(--line);border-radius:10px">
    <div class="acts"><button class="btn" id="micb" onclick="toggleMic()">🎙 Talk</button></div>
    <button class="btn pri" style="margin-top:14px" onclick="saveBrain()">Add to my list</button>
    <button class="link" style="width:100%;background:none;border:0" onclick="closeSheet()">Cancel</button><div class="note" id="vn"></div></div>`;
  s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); };
}
async function saveBrain() {
  const t = ($("#msg").value || "").trim(); if (!t) { $("#vn").textContent = "Type or say something first."; return; }
  try { const r = await call({ action: "addTodo", text: t, due: ($("#bddue") || {}).value || "" }); if (r && r.ok) { closeSheet(); const du = ($("#bddue") || {}).value || "", dd = du ? du.slice(5, 7) + "/" + du.slice(8, 10) + "/" + du.slice(0, 4) : ""; const it = { id: "new" + Date.now(), name: t, status: "New", due: dd, over: false, created: new Date().toISOString().slice(0, 10), cat: new Date().toISOString() }; SAMPLE.brain = Array.isArray(SAMPLE.brain) ? [it].concat(SAMPLE.brain) : [it]; toast("Added to Brain Dump/Projects"); render(); setTimeout(loadBrainList, 9000); return; } } catch (e) { }
  $("#vn").textContent = "Unable to save right now. Your text is still here. Please try again.";
}
function openReply(id) { replyId = id !== undefined ? id : decodeURIComponent(location.hash.split("/")[2] || ""); openSheet(); }
function pickType(t) { sel.type = t; paint(); }
function pickUrg(u, w) { if (u === "__date") return pickDate(); sel.urg = u; sel.when = w; sel.date = ""; paint(); }
function pickDate() { const d = new Date(Date.now() + 36e5); d.setMinutes(0); sel.date = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); sel.urg = "Date"; paint(); }
function closeSheet() { stopMic(); $("#sheet").hidden = true; }
function addFiles(i) { files = files.concat([...i.files]); $("#fl").textContent = files.map(f => "📎 " + f.name).join("  "); }

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function toggleMic() {
  if (rec) return stopMic();
  if (!SR) { $("#vn").textContent = "Voice is not available on this phone or browser yet. Please type instead."; return; }
  rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.continuous = true;
  const base = $("#msg").value ? $("#msg").value + " " : "";
  rec.onresult = e => { let t = ""; for (const r of e.results) t += r[0].transcript; $("#msg").value = base + t; };
  rec.onerror = () => { $("#vn").textContent = "Unable to use the microphone. Please type instead."; stopMic(); };
  rec.onend = () => stopMic();
  rec.start(); $("#micb").textContent = "⏹ Stop"; $("#micb").classList.add("rec");
}
function stopMic() { if (rec) { try { rec.stop(); } catch (e) { } rec = null; } const b = $("#micb"); if (b) { b.textContent = "🎙 Talk"; b.classList.remove("rec"); } }
const fmtET = v => { const d = new Date(v), p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {}); return `${p.month}/${p.day}/${p.year} · ${p.hour}:${p.minute} ${p.dayPeriod} ET`; };
const fmtDT = v => { const d = new Date(v); return d.toLocaleString("en-US", { weekday: "short", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }); };

/* Jen 12/17: photos are made smaller on the phone before sending, so big pictures always go through. Other files are sent as they are. */
async function shrinkImage(f) {
  if (!/^image\/(jpe?g|png|webp|heic|heif)$/i.test(f.type) || f.size < 6e5) return f;
  try {
    const url = URL.createObjectURL(f), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.82));
    return b && b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch (e) { return f; }
}

async function send() {
  const text = $("#msg").value.trim();
  if (!text && !files.length) { toast("Please type or talk first."); return; }
  stopMic();
  if (replyId !== null) { // reply to a VA question (real: the server posts it to the Conversation of the card in KOS)
    const r = SAMPLE.requests.find(x => String(x.id) === String(replyId));
    if (SAMPLE.live) {
      const btn = document.querySelector("#sheet .btn.pri"); if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
      let ok = false; try { const res = await call({ action: "reply", id: replyId, text }, 1); ok = !!(res && res.ok); } catch (e) {}
      if (!ok) { toast("Could not send your reply. Please try again."); if (btn) { btn.disabled = false; btn.textContent = "Send reply"; } return; }
    }
    if (r) { r.ask = ""; r.waitSince = null; r.status = "prog"; r.upd = "You replied: " + text.slice(0, 60); (r.hist = r.hist || []).push([Date.now(), "You replied: " + text.slice(0, 80)]); latest = "Your reply was sent to " + r.va; }
    closeSheet(); toast("✓ Sent! Check the status in " + statusPlace(r) + "."); render(); return;
  }
  const when = sel.date ? "Needed by " + fmtDT(sel.date) : sel.urg === "Urgent" ? "Urgent · within 1 hour" : "Needed " + sel.urg.toLowerCase();
  const id = Date.now();
  if (SAMPLE.live) { // REAL: the server sends it to KOS New Requests
    const btn = document.querySelector("#sheet .btn.pri"); if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
    try {
      const small = await Promise.all(files.map(shrinkImage));
      const total = small.reduce((s, f) => s + f.size, 0);
      if (total > 5.5e6) { toast("Files are too big. Please attach less than 5 MB in total."); if (btn) { btn.disabled = false; btn.textContent = "Send request"; } return; }
      const atts = await Promise.all(small.map(f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ name: f.name, type: f.type, data: String(r.result).split(",")[1] || "" }); r.onerror = no; r.readAsDataURL(f); })));
      const res = await call({ action: "sendRequest", message: text, when, attachments: atts }, 1);
      if (!res || !res.ok) { toast(res && res.error === "TOO_MANY" ? "Too many requests this hour. Please try again later." : "Could not send. Please try again."); if (btn) { btn.disabled = false; btn.textContent = "Send request"; } return; }
    } catch (e) { toast("Could not send. Please check your signal and try again."); if (btn) { btn.disabled = false; btn.textContent = "Send request"; } return; }
    SAMPLE.requests.unshift({ id, title: text.length > 42 ? text.slice(0, 40) + "…" : (text || "Attachment"), addr: "New request", status: "new", va: "", meta: when, upd: "Sent to the team", hist: [[Date.now(), "You sent the request"]] });
    latest = "Your request was sent to the team"; closeSheet(); toast("Request sent. A VA will pick it up."); go("#/requests"); return;
  }
  SAMPLE.requests.unshift({ id, title: text.length > 42 ? text.slice(0, 40) + "…" : (text || "Attachment"), addr: "New request", status: "new", va: "", meta: when, upd: "", hist: [[Date.now(), "You sent the request"]] });
  latest = "Your request was sent to the team"; closeSheet(); toast("Request sent. A VA will pick it up."); go("#/requests");
  const delay = sel.urg === "Urgent" ? 4000 : 7000;
  setTimeout(() => { // DEMO only: simulate a VA picking it up
    const r = SAMPLE.requests.find(x => x.id === id); if (!r) return;
    r.status = "prog"; r.va = "Jordan"; r.upd = "Jordan picked this up"; (r.hist = r.hist || []).push([Date.now(), "Jordan picked it up"]); latest = "Jordan is working on your request";
    toast("Jordan picked up your request"); render();
  }, delay);
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
/* ---- Phone notifications (Jen, 12/22/2026). The server sends them when a VA has a question or a Sale / Lease Form needs a review.
   Always for the person who is signed in, never while in View as. On an iPhone they work only after "Add to Home Screen". ---- */
const pushCan = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function notifCard() {
  if (!SAMPLE.live || !AUTH.session || AUTH.viewAs || AUTH.role === "va" || !pushCan() || (Notification.permission === "granted" && ls("pushAt"))) return ""; /* allowed but not saved on the server yet: keep the box, so alerts are never off without anyone knowing */
  const no = Notification.permission === "denied";
  return `<div class="install" id="notifcard" style="margin:0 0 14px"><b>Turn on notifications</b><div class="s">${no ? "Notifications are blocked for this app. Open your phone Settings, find KEY Phone App, and allow notifications." : "Get an alert on your phone when something needs your attention."}</div>${no ? "" : `<button class="btn pri" onclick="pushAsk(this)">Allow notifications</button>`}</div>`;
}
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function pushAsk(b) {
  let p; try { p = await Notification.requestPermission(); } catch (e) { p = "default"; }
  if (p !== "granted") { render(); return; }
  if (b) { b.disabled = true; b.textContent = "Turning on…"; }
  const ok = await pushSync(true); toast(ok ? "Notifications are on" : "Could not turn on notifications. Please close the app and open it again."); render();
}
/* Runs after "Allow", and once a day when the app opens, so a phone that changed its address is not lost. */
async function pushSync(now) {
  if (!pushCan() || Notification.permission !== "granted" || !AUTH.session || AUTH.viewAs || AUTH.role === "va") return false;
  if (!now && Date.now() - Number(ls("pushAt") || 0) < 864e5) return true;
  try {
    const reg = await navigator.serviceWorker.ready, k = await call({ action: "pushKey" }); if (!k.ok) return false;
    let s = await reg.pushManager.getSubscription();
    if (s && s.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") !== k.key) { await s.unsubscribe(); s = null; }
    if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k.key) });
    const j = await call({ action: "pushOn", sub: s.toJSON() }); if (j.ok) ls("pushAt", String(Date.now())); return !!j.ok;
  } catch (e) { return false; }
}
/* After sign in and when the app opens: turn alerts back on by itself if this phone already allowed them. */
/* Tells the server this person opened the app, and if it is installed (for Admin > Agent Activity in KOS). Runs in the background. */
let openSentAt = 0;
function sendOpen(inst) {
  if (!AUTH.session || (!inst && Date.now() - openSentAt < 1800000)) return; openSentAt = Date.now();
  call({ action: "appOpen", viewAs: undefined, inst: !!(inst || standalone()) }).then(r => { if (!r || !r.ok) openSentAt = 0; }).catch(() => { openSentAt = 0; });
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) sendOpen(); });
async function pushBack() { sendOpen(); if (await pushSync() && document.getElementById("notifcard")) render(); }
function pushStop() { /* sign out = no more alerts on this phone */
  const sess = AUTH.session; ls("pushAt", null); if (!pushCan() || !sess) return;
  navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(s => { if (s) { call({ action: "pushOff", session: sess, viewAs: undefined, endpoint: s.endpoint }).catch(() => { }); s.unsubscribe(); } }).catch(() => { });
}
const badge0 = () => { try { navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) { } };
document.addEventListener("visibilitychange", () => { if (!document.hidden) badge0(); }); badge0();
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", async e => { /* a notification was tapped */
  if (!e.data || !e.data.open) return; go("#/attention"); if (AUTH.session && !refreshing) { REFRESH_ID = String(Date.now()); try { await enter(null, AUTH.session, true); } catch (x) { } REFRESH_ID = null; }
});
{ const sess = ls("sess"); if (sess && loadSnap()) { AUTH.session = sess; AUTH.busy = false; render(); enter(null, sess, true).then(() => { render(); pushBack(); }); } else if (sess) enter(null, sess).then(pushBack); else render(); }


// ---- Demo preview of a push notification + red badge (real app: sent by the server as a web push) ----
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.setValueAtTime(.15, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .5); o.start(); o.stop(c.currentTime + .5); setTimeout(() => { const o2 = c.createOscillator(), g2 = c.createGain(); o2.connect(g2); g2.connect(c.destination); o2.frequency.value = 1175; g2.gain.setValueAtTime(.15, c.currentTime); g2.gain.exponentialRampToValueAtTime(.001, c.currentTime + .5); o2.start(); o2.stop(c.currentTime + .5); }, 180); } catch (e) {} }
function previewPush() {
  const r = SAMPLE.requests.find(x => x.id === 1); if (!r) return;
  r.status = "wait"; r.waitSince = r.waitSince || Date.now() - (3 * 60 + 12) * 6e4; r.ask = "Janette asked: Which email should I send it to?";
  try { navigator.setAppBadge && navigator.setAppBadge(1); } catch (e) {}
  let n = document.getElementById("notif"); if (n) n.remove();
  n = document.createElement("div"); n.id = "notif"; n.className = "notif";
  n.innerHTML = `<div class="nic">KEY</div><div class="ntx"><div class="nh"><b>KEY Phone App</b><span>now</span></div><div class="nt">Janette is waiting for your answer</div><div class="ns">22 Pine Rd · waiting 3 hours · "Which email should I send it to?"</div></div><span class="nbadge">1</span>`;
  n.onclick = () => { n.remove(); try { navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) {} go("#/request/1"); };
  document.getElementById("phone").appendChild(n); beep();
  setTimeout(() => { if (n.parentNode) n.classList.add("out"); }, 9000); setTimeout(() => n.remove(), 9500);
  render();
}

// Pull down (or tap the round button) to get the latest numbers straight from KOS, skipping the server's saved copy.
function showRfBanner(on) {
  let b = document.getElementById("rfbanner");
  if (!b) { b = document.createElement("div"); b.id = "rfbanner"; b.innerHTML = '<div class="rfcard"><div class="rfspin"></div><b>Updating data…</b><small>Getting the latest deals, production and team numbers straight from KOS.<br>This can take up to 20 seconds. Please keep the app open.</small><div class="rfbar"><i></i></div></div>'; (document.getElementById("phone") || document.body).appendChild(b); }
  b.hidden = !on;
}
async function refreshNow() {
  if (refreshing || !(AUTH.session || AUTH.token)) return;
  refreshing = true; REFRESH_ID = String(Date.now()); document.querySelectorAll(".rfh").forEach(x => x.classList.add("rfbusy"));
  showRfBanner(true);
  try { await enter(AUTH.token, AUTH.session, true); toast("Updated. " + asOfTxt().replace("Data updated ", "")); } catch (e) { toast("Could not update. Try again."); }
  showRfBanner(false); REFRESH_ID = null; refreshing = false; document.querySelectorAll(".rfh").forEach(x => x.classList.remove("rfbusy")); render();
}
(function pullToRefresh() {
  const ph = document.getElementById("phone") || document.body, ap = document.getElementById("app");
  const hint = document.createElement("div"); hint.id = "pullhint"; hint.textContent = "Release to update"; hint.hidden = true; ph.appendChild(hint);
  let y0 = null, dy = 0;
  const atTop = () => (!ap || ap.scrollTop <= 0) && (window.scrollY || 0) <= 0 && !document.querySelector(".sheet");
  document.addEventListener("touchstart", e => { y0 = (e.touches.length === 1 && atTop()) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  document.addEventListener("touchmove", e => { if (y0 === null) return; dy = e.touches[0].clientY - y0; hint.hidden = dy < 70; }, { passive: true });
  document.addEventListener("touchend", () => { hint.hidden = true; if (y0 !== null && dy > 90) refreshNow(); y0 = null; dy = 0; });
})();

// Auto-update: when the app comes back to the front, load the newest version by itself (no need to close the app).
(function autoUpdate() {
  const cur = ((document.querySelector('script[src*="app.js"]') || {}).src || "").match(/[?&]v=(\d+)/);
  if (!cur) return;
  let busy = false;
  async function check() {
    if (busy || document.hidden) return; busy = true;
    try {
      const t = await (await fetch("sw.js?t=" + Date.now(), { cache: "no-store" })).text(), m = t.match(/key-request-v(\d+)/);
      const typing = document.querySelector(".sheet") || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
      if (m && m[1] !== cur[1] && !typing && !refreshing) { const last = Number(sessionStorage.getItem("auReload") || 0); if (Date.now() - last > 120000) { sessionStorage.setItem("auReload", String(Date.now())); location.reload(); } }
    } catch (e) {}
    busy = false;
  }
  document.addEventListener("visibilitychange", check);
  setInterval(check, 5 * 60 * 1000);
  setTimeout(check, 4000);
})();
