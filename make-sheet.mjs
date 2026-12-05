// Builds family-contacts.xlsx — the sheet you send round for people to fill in.
//
//   npm install exceljs        (once)
//   node make-sheet.mjs
//
// It exports everyone currently in family-register.json. Anything already
// recorded is filled in; the rest is blank and waiting.
//
// KEEP THE FILLED-IN SHEET PRIVATE. Once it has phone numbers and addresses it
// is the most sensitive file in this project — more so than the register, which
// at least ships encrypted. It is in .gitignore for that reason.
import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";

const people = JSON.parse(readFileSync("family-register.json", "utf8"));
const M = Object.fromEntries(people.map(p => [p.id, p]));

// generation depth, so families come out grouped rather than alphabetically
// scrambled — much easier for a relative to work down the page
const d = {};
const depth = (id, seen = new Set()) => {
  if (d[id] !== undefined) return d[id];
  if (seen.has(id)) return 0;
  seen.add(id);
  const p = M[id];
  if (!p || !p.p || !M[p.p]) return (d[id] = 0);
  return (d[id] = depth(p.p, seen) + 1);
};
people.forEach(p => depth(p.id));
people.forEach(p => { if ((!p.p || !M[p.p]) && p.s && M[p.s] && M[p.s].p) d[p.id] = d[p.s]; });

const rows = [...people].sort((a, b) => (d[a.id] - d[b.id]) || a.name.localeCompare(b.name));

const wb = new ExcelJS.Workbook();
wb.creator = "Desai Vahi";
wb.created = new Date();

const ws = wb.addWorksheet("Family", {
  views: [{ state: "frozen", ySplit: 1, xSplit: 2 }],
});

ws.columns = [
  { header: "ID", key: "id", width: 16 },
  { header: "Name", key: "name", width: 30 },
  { header: "Pet name", key: "nickname", width: 16 },
  { header: "Native village", key: "village", width: 20 },
  { header: "Address", key: "address", width: 34 },
  { header: "Phone number", key: "phone", width: 20 },
  { header: "DOB", key: "dob", width: 14 },
  { header: "DOD", key: "dod", width: 14 },
  { header: "Anniversary", key: "anniv", width: 14 },
  { header: "Email", key: "email", width: 28 },
  { header: "Extra details", key: "note", width: 42 },
  { header: "Generation", key: "gen", width: 12 },
  { header: "Parent (reference)", key: "parent", width: 26 },
  { header: "Spouse (reference)", key: "spouse", width: 26 },
];

rows.forEach(p => {
  ws.addRow({
    id: p.id,
    name: p.name,
    nickname: p.nickname || "",
    village: p.village || "",
    address: p.address || "",
    phone: p.phone || "",
    dob: p.dob || "",
    dod: p.dod || "",
    anniv: p.anniv || "",
    email: p.email || "",
    note: p.note || "",
    gen: d[p.id] + 1,
    parent: p.p && M[p.p] ? M[p.p].name : "",
    spouse: p.s && M[p.s] ? M[p.s].name : "",
  });
});

// header
const head = ws.getRow(1);
head.height = 26;
head.font = { bold: true, size: 11, color: { argb: "FFEDE7D8" } };
head.alignment = { vertical: "middle" };
head.eachCell(c => {
  c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16233C" } };
  c.border = { bottom: { style: "thin", color: { argb: "FFCFC5AE" } } };
});

// dates and phone numbers stay text — Excel loves to turn 1996-10-14 into a
// serial number and strip the leading + off a phone number
["G", "H", "F"].forEach(col => {
  ws.getColumn(col).numFmt = "@";
  ws.getColumn(col).alignment = { horizontal: "left" };
});

const SHADE = "FFF1EDE3";
rows.forEach((p, i) => {
  const row = ws.getRow(i + 2);
  row.height = 20;
  row.alignment = { vertical: "middle" };
  // reference columns are context, not things to fill in — shown muted
  ["A", "K", "L", "M"].forEach(col => {
    const c = row.getCell(col);
    c.font = { color: { argb: "FF8A8272" }, size: 10 };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SHADE } };
  });
  row.getCell("B").font = { bold: true, size: 11 };
  // someone who has died shouldn't be asked for a phone number
  if (p.dod) row.getCell("B").font = { bold: true, size: 11, italic: true, color: { argb: "FF5A6981" } };
});

ws.autoFilter = { from: "A1", to: "M1" };

// A short guide, so whoever opens this knows the rules without being told
const g = wb.addWorksheet("How to fill this in");
g.columns = [{ width: 20 }, { width: 86 }];
const GUIDE = [
  ["", ""],
  ["Desai Vahi", "Contact sheet for the family register"],
  ["", ""],
  ["Do not edit", "The ID column. It is how each person is linked to their parents and spouse."],
  ["", "If an ID changes, that person's place in the tree is lost."],
  ["", ""],
  ["DOB / DOD", "Write dates as 1996-10-14 (year-month-day)."],
  ["", "Year alone is fine if that is all anyone remembers: 1996"],
  ["", "Leave DOD empty for anyone living."],
  ["", ""],
  ["Phone number", "Include the country code: +91 98765 43210 or +1 519 555 0134"],
  ["", ""],
  ["Pet name", "The name the family actually calls them. Gujarati script is fine."],
  ["", ""],
  ["Native village", "The mool gaam / મૂળ ગામ this branch came from. Drives the Where we are from screen."],
  ["", ""],
  ["Extra details", "Anything worth remembering — what they did, where they grew up, a story."],
  ["", "This is the column that makes the register worth keeping. Be generous."],
  ["", ""],
  ["Grey columns", "Generation, Parent and Spouse are there to tell people apart."],
  ["", "You do not need to fill them in."],
  ["", ""],
  ["Privacy", "Once filled in, this file holds phone numbers and addresses for the"],
  ["", "whole family. Keep it off any public folder, and ask people before"],
  ["", "publishing their number or date of birth."],
];
GUIDE.forEach(r => g.addRow(r));
g.getRow(2).font = { bold: true, size: 14, color: { argb: "FF16233C" } };
GUIDE.forEach((r, i) => { if (r[0]) g.getRow(i + 1).getCell(1).font = { bold: true, color: { argb: "FFA8323C" } }; });

await wb.xlsx.writeFile("family-contacts.xlsx");
console.log("family-contacts.xlsx — " + rows.length + " people, " + ws.columnCount + " columns");
