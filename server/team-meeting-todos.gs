/* KEY Request server: Team Meeting to-do list actions. FOR REVIEW, not deployed.
   Add to the KEY Request Apps Script project only. Does not touch KOS.
   Reads/writes only the "Team Meeting – Agenda & Action Items" sheet. */
const MTG_ID = "1BP0dBDjYxavgQ8Qo8HBlbzHci2dqHZ4KPFiTvl_-IZ4";
const MTG_TABS = { "Kelda and Jen": "Thursday - Kelda&Jen", "Alan, Kelda and Jen": "Friday - Alan,Kelda&Jen" };
const MTG_HDR = 8; // header row; items start on row 9

// staffFirstName_(email) must return "Jen" or "Kelda" from the same Work Email check the app already uses.
function mtgTodos_(email) {
  const me = staffFirstName_(email); if (!me) return { ok: false };
  const ss = SpreadsheetApp.openById(MTG_ID), out = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  Object.keys(MTG_TABS).forEach(label => {
    const sh = ss.getSheetByName(MTG_TABS[label]); if (!sh) return;
    const v = sh.getRange(MTG_HDR + 1, 1, Math.max(sh.getLastRow() - MTG_HDR, 1), 12).getDisplayValues();
    v.forEach((r, k) => {
      const owner = String(r[6]).split(",").map(x => x.trim());
      const st = String(r[8]).trim();
      if (!r[4] || owner.indexOf(me) < 0 || /^(done|cancelled)$/i.test(st)) return;
      const d = r[10] ? new Date(r[10]) : null;
      out.push({ tab: label, row: MTG_HDR + 1 + k, name: r[4], prop: r[2], status: st || "Not Started",
        due: r[10], over: !!(d && !isNaN(d) && d < today), notes: r[7] ? [{ by: "Notes", text: r[7] }] : [] });
    });
  });
  return { ok: true, todos: out };
}
function mtgDone_(email, tab, row) {
  const me = staffFirstName_(email); if (!me || !MTG_TABS[tab] || !(row > MTG_HDR)) return { ok: false };
  const sh = SpreadsheetApp.openById(MTG_ID).getSheetByName(MTG_TABS[tab]);
  if (String(sh.getRange(row, 7).getValue()).split(",").map(x => x.trim()).indexOf(me) < 0) return { ok: false }; // only your own items
  sh.getRange(row, 9).setValue("Done");
  sh.getRange(row, 12).setValue(Utilities.formatDate(new Date(), "America/New_York", "MMM d, yyyy"));
  return { ok: true };
}
function addTodo_(email, text) {
  const me = staffFirstName_(email); if (!me || !String(text || "").trim()) return { ok: false };
  const sh = SpreadsheetApp.openById(MTG_ID).getSheetByName("L10 Brain Dump");
  sh.appendRow([Utilities.getUuid().slice(0, 8), String(text).trim(), me, new Date(), "New"]);
  return { ok: true };
}
