/* KEY Request: front-end only. SAMPLE DATA. Not connected to KOS, Zapier or any server yet.
   Privacy rule for the real version: the SERVER decides what each agent sees (verified Google sign-in token
   matched to the KOS Agents tab). This file never holds other agents' data. */
const API = null; // later: URL of the new, separate Apps Script server

const SAMPLE = {
  agent: { name: "James" },
  requests: [
    { id: 1, title: "Send seller disclosure", addr: "22 Pine Rd, Warwick RI", status: "wait", va: "Janette", ask: "Janette asked: Which email should I send it to?", upd: "" },
    { id: 2, title: "Order smoke inspection", addr: "14 Elm St, Cranston RI", status: "prog", va: "Jordan", upd: "Scheduled for Fri 12/04, 10 AM" },
    { id: 3, title: "Update listing price", addr: "9 Oak Ave, Providence RI", status: "done", va: "Stephen", upd: "Completed Mon 12/01 · Price now $389,900" }
  ],
  deals: [
    { addr: "14 Elm St, Cranston RI", st: "uc", side: "Buy", price: "$342,000", dl: "Closing", date: "12/18/2026" },
    { addr: "22 Pine Rd, Warwick RI", st: "uc", side: "List", price: "$415,000", dl: "Closing", date: "12/22/2026" },
    { addr: "9 Oak Ave, Providence RI", st: "act", side: "List", price: "$389,900", dl: "Listed", date: "11/05/2026" },
    { addr: "71 Bay St, Narragansett RI", st: "soon", side: "Buy", price: "$528,000", dl: "Closing", date: "12/04/2026" }
  ],
  prod: { closed: 14, goal: 20, vol: "$5.6M", uc: 5, buy: 8, list: 6, pending: 2 },
  va: { date: "Today, Tue 12/01 · Eastern time", list: [
    { n: "Jennifer", on: true, time: "2 PM - 10 PM", note: "Ends in 6h 30m", brk: "Break 6 PM - 6:30 PM", pct: 20 },
    { n: "Jordan", on: true, time: "9 AM - 5 PM", note: "Ends in 1h 30m", brk: "Break 2:30 PM - 3 PM", pct: 80 },
    { n: "Cherry", on: true, time: "11 AM - 7 PM", note: "Ends in 3h 30m", brk: "", pct: 50 },
    { n: "Stephen", on: true, time: "10 AM - 6 PM", note: "Ends in 2h 30m", brk: "Break 2 PM - 2:30 PM", pct: 70 },
    { n: "Janette", on: false }
  ] }
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ini = n => n.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const av = (n, c = "") => `<div class="av ${c}">${esc(ini(n))}</div>`;
const pill = { wait: ["p-wait", "Waiting on you"], prog: ["p-prog", "In progress"], done: ["p-done", "Done"],
  uc: ["p-uc", "Under Contract"], act: ["p-act", "Active"], soon: ["p-soon", "Closing soon"] };

let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; render(); });
window.addEventListener("appinstalled", () => { deferredInstall = null; render(); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }

function go(h) { // immediate "Opening…" feedback so a tap always feels registered
  const o = document.createElement("div"); o.className = "opening"; o.textContent = "Opening…"; document.body.appendChild(o);
  setTimeout(() => { location.hash = h; o.remove(); window.scrollTo(0, 0); }, 150);
}

function header(title) {
  return `<div class="hdr"><div class="bar"><button aria-label="Back" onclick="go('#/')">‹</button><span>${title}</span><span class="k">KEY</span></div></div>`;
}

const views = {
  home() {
    const d = SAMPLE, waiting = d.requests.filter(r => r.status === "wait").length;
    const inst = standalone() ? "" : `<div class="install"><b>Install this app</b><div class="s">Put KEY Request on your phone like a normal app.</div>
      ${deferredInstall ? `<button class="btn pri" onclick="doInstall()">Install KEY Request</button>`
        : `<div class="s" style="margin-top:6px">iPhone: tap the Share button, then "Add to Home Screen".<br>Android: open the browser menu, then "Install app".</div>`}</div>`;
    return `<div class="demo">Sample data · not connected yet</div>
    <div class="hdr home"><div class="brand">KEY<small>REAL ESTATE</small></div>
      <div class="greet">${av(d.agent.name, "")}<span>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, ${esc(d.agent.name)}</span></div></div>
    <div class="body">
      <button class="newbtn" onclick="openNew()"><span class="mic">🎙</span><span><b>New request</b><span>Talk, type, or attach</span></span></button>
      <div class="grid">
        <button class="tile" onclick="go('#/requests')">${waiting ? `<span class="dot">${waiting}</span>` : ""}<span class="ico">☰</span>My requests</button>
        <button class="tile" onclick="go('#/deals')"><span class="ico">⌂</span>My deals</button>
        <button class="tile" onclick="go('#/production')"><span class="ico">↗</span>My production</button>
        <button class="tile" onclick="go('#/va')"><span class="ico">◷</span>VA schedule</button>
      </div>
      <div class="latest"><small>Latest update</small>Jordan is working on your request</div>
      ${inst}
    </div>`;
  },
  requests() {
    const r = SAMPLE.requests;
    return header("My requests") + `<div class="body"><div class="sub">${r.length} requests · tap one for the full update</div>` +
      r.map(x => `<button class="card ${x.status === "wait" ? "warn" : ""}" onclick="go('#/request/${x.id}')">
        <div class="row"><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.addr)}</div></div>
        <span class="pill ${pill[x.status][0]}">${pill[x.status][1]}</span></div>
        <div class="by">${av(x.va, "sm")}<span>Handled by ${esc(x.va)}</span></div>
        ${x.ask ? `<div class="ask">${esc(x.ask)}</div>` : ""}${x.upd ? `<div class="s" style="margin-top:8px">${esc(x.upd)}</div>` : ""}</button>`).join("") + `</div>`;
  },
  request(id) {
    const x = SAMPLE.requests.find(r => r.id == id); if (!x) return views.requests();
    return header("Request") + `<div class="body"><div class="card"><div class="row"><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.addr)}</div></div>
      <span class="pill ${pill[x.status][0]}">${pill[x.status][1]}</span></div>
      <div class="by">${av(x.va, "sm")}<span>Handled by ${esc(x.va)}</span></div>
      ${x.upd ? `<p>${esc(x.upd)}</p>` : ""}${x.ask ? `<div class="ask">${esc(x.ask)}</div>` : ""}</div>
      ${x.status === "wait" ? `<button class="btn pri" onclick="openReply()">Reply to ${esc(x.va)}</button>` : ""}
      <p class="note">Replies will go to the request card in KOS and an email copy to the team inbox (when connected).</p></div>`;
  },
  deals() {
    const d = SAMPLE.deals;
    return header("My deals") + `<div class="body"><div class="sub">${d.length} active deals</div>` + d.map(x => `<div class="card">
      <div class="row"><div class="t">${esc(x.addr)}</div><span class="pill ${pill[x.st][0]}">${pill[x.st][1]}</span></div>
      <div class="meta"><span>${x.side} · ${x.price}</span><span>${x.dl} ${x.date}</span></div></div>`).join("") + `</div>`;
  },
  production() {
    const p = SAMPLE.prod, pc = Math.round(p.closed / p.goal * 100);
    return header("My production") + `<div class="body"><div class="sub">2026 · Sample numbers</div>
      <div class="stat"><div class="row"><span class="s">Sides closed vs goal</span><span class="s">${pc}%</span></div>
        <div class="big">${p.closed} <small>of ${p.goal} sides</small></div><div class="meter"><i style="width:${pc}%"></i></div></div>
      <div class="two"><div class="stat"><div class="s">Closed volume</div><div class="big" style="font-size:26px">${p.vol}</div></div>
        <div class="stat"><div class="s">Under contract</div><div class="big" style="font-size:26px">${p.uc} deals</div></div>
        <div class="stat"><div class="s">Buy sides</div><div class="big" style="font-size:26px">${p.buy}</div></div>
        <div class="stat"><div class="s">List sides</div><div class="big" style="font-size:26px">${p.list}</div></div></div>
      <div class="sub">December closings pending: ${p.pending} sides</div></div>`;
  },
  va() {
    const v = SAMPLE.va, on = v.list.filter(x => x.on).length;
    return header("VA schedule") + `<div class="body"><div class="sub">${v.date} · ${on} on shift</div><div class="vagrid">` +
      v.list.map(x => x.on ? `<div class="va"><div class="nm">${av(x.n, "lg")}${esc(x.n)}</div><span class="tag">On shift</span>
        <div><b>${x.time}</b></div><div class="meter"><i style="width:${x.pct}%"></i></div><div class="s">${x.note}</div>${x.brk ? `<div class="s">${x.brk}</div>` : ""}</div>`
        : `<div class="va off"><div class="nm">${av(x.n, "sm")}${esc(x.n)}</div><span class="s">Day off</span></div>`).join("") + `</div></div>`;
  }
};

function render() {
  const h = location.hash.replace(/^#\/?/, ""), [name, arg] = h.split("/");
  const v = views[name || "home"] || views.home;
  $("#app").innerHTML = v(arg);
}
window.addEventListener("hashchange", render);

async function doInstall() { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; render(); }

/* ---- New request / reply sheet ---- */
let files = [], rec = null;
function openSheet(title, ph, sendLabel) {
  files = [];
  const s = $("#sheet");
  s.innerHTML = `<div class="panel"><h2>${title}</h2>
    <textarea id="msg" placeholder="${ph}"></textarea>
    <div class="acts"><button class="btn" id="micb" onclick="toggleMic()">🎙 Talk</button>
      <label class="btn" style="text-align:center;display:flex;align-items:center;justify-content:center">📎 Attach<input type="file" id="fi" multiple hidden onchange="addFiles(this)"></label></div>
    <div class="files" id="fl"></div>
    <button class="btn pri" onclick="send()">${sendLabel}</button>
    <button class="link" style="width:100%;background:none;border:0" onclick="closeSheet()">Cancel</button>
    <div class="note" id="vn"></div></div>`;
  s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); };
}
const openNew = () => openSheet("New request", "Tell us what you need…", "Send request");
const openReply = () => openSheet("Reply", "Type your answer…", "Send reply");
function closeSheet() { stopMic(); $("#sheet").hidden = true; }
function addFiles(i) { files = files.concat([...i.files]); $("#fl").textContent = files.map(f => "📎 " + f.name).join("  "); }

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function toggleMic() {
  if (rec) return stopMic();
  if (!SR) { $("#vn").textContent = "Voice is not available on this phone or browser yet. Please type instead."; return; }
  rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.continuous = true;
  const base = $("#msg").value ? $("#msg").value + " " : "";
  rec.onresult = e => { let t = ""; for (const r of e.results) t += r[0].transcript; $("#msg").value = base + t; };
  rec.onerror = () => { $("#vn").textContent = "Could not use the microphone. Please type instead."; stopMic(); };
  rec.onend = () => stopMic();
  rec.start(); $("#micb").textContent = "⏹ Stop"; $("#micb").classList.add("rec");
}
function stopMic() { if (rec) { try { rec.stop(); } catch (e) { } rec = null; } const b = $("#micb"); if (b) { b.textContent = "🎙 Talk"; b.classList.remove("rec"); } }

async function send() {
  const text = $("#msg").value.trim();
  if (!text && !files.length) { toast("Please type or talk first."); return; }
  if (!API) { toast("Preview only: sending is not connected yet."); return; }
  /* later: POST {idToken, text, files} to the server; server emails the request to teamkey.re+tasks */
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
render();
