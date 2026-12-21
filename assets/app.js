// Malen, Ausmalen und Schreiben fuer Senioren. Laeuft ohne Internet in einer WebView.
// "Ablage" ist die Bruecke zur Android-App (Dateien, Fotos, Drucken); ohne sie (im Browser) wird in IndexedDB gespeichert.
const FARBEN = [["Rot", "#d62828"], ["Orange", "#f3722c"], ["Gelb", "#f9c80e"], ["Hellgrün", "#7cb518"], ["Grün", "#2b7a3d"], ["Hellblau", "#4cb4e7"],
  ["Blau", "#1f4e9e"], ["Lila", "#7b3fa0"], ["Rosa", "#f48fb1"], ["Hautfarbe", "#f2c29b"], ["Braun", "#7a4a26"], ["Schwarz", "#1c1c1c"]];
const DICKEN = [["Dünn", 8], ["Mittel", 22], ["Dick", 52]];
const WOERTER = ["Rose", "Sonne", "Guten Tag", "Garten", "Danke", "Heimat", "Liebe", "Kaffee", "Musik", "Sommer", "Freude", "Vogel"];
const RUHE_MIN = 5;                 // so lange ohne Beruehrung, dann sichern und zurueck
const LANGE_SEITE = 1920;           // Pixel der langen Blattseite
const RUECKGAENGIG = 30;            // so viele Striche lassen sich zuruecknehmen
const nativ = window.Ablage || null;
const app = document.getElementById("app"), $ = s => app.querySelector(s);
const dezember = new Date().getMonth() === 11;

/* ---------- Speichern ---------- */
const lager = nativ ? {
  liste: async () => JSON.parse(nativ.liste()),
  vorschau: async id => nativ.vorschau(id),
  lesen: async id => JSON.parse(nativ.lesen(id)),
  speichern: async (b, vorschau) => { if (!nativ.speichern(b.id, JSON.stringify(b), vorschau)) throw new Error("nicht gespeichert"); },
  loeschen: async id => nativ.loeschen(id)
} : (() => {
  const db = new Promise((ok, nein) => {
    const o = indexedDB.open("malen", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("bilder", { keyPath: "id" });
    o.onsuccess = () => ok(o.result); o.onerror = () => nein(o.error);
  });
  db.catch(() => {});
  const tu = async (art, fn) => { const s = (await db).transaction("bilder", art).objectStore("bilder"); return new Promise((ok, nein) => { const a = fn(s); a.onsuccess = () => ok(a.result); a.onerror = () => nein(a.error); }); };
  return {
    liste: async () => (await tu("readonly", s => s.getAllKeys())).reverse(),
    vorschau: async id => (await tu("readonly", s => s.get(id))).vorschau,
    lesen: async id => (await tu("readonly", s => s.get(id))).b,
    speichern: (b, vorschau) => tu("readwrite", s => s.put({ id: b.id, b, vorschau })),
    loeschen: id => tu("readwrite", s => s.delete(id))
  };
})();

let hinweisUhr;
function hinweis(t) { const h = document.getElementById("hinweis"); h.textContent = t; clearTimeout(hinweisUhr); hinweisUhr = setTimeout(() => h.textContent = "", 5000); }

/* ---------- Bausteine ---------- */
const sym = (d, b = 24) => `<svg viewBox="0 0 ${b} ${b}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const S = {
  haken: sym('<path d="M4 13l5 5L20 6"/>'), haus: sym('<path d="M3 11l9-8 9 8M6 9v11h12V9"/>'), pfeil: sym('<path d="M9 7L4 12l5 5M4 12h10a6 6 0 010 7"/>'),
  links: sym('<path d="M15 4l-8 8 8 8"/>'), rechts: sym('<path d="M9 4l8 8-8 8"/>'), blatt: sym('<path d="M6 3h8l5 5v13H6zM12.5 11v6M9.5 14h6"/>'),
  radierer: sym('<path d="M8 20L3 15 14 4l7 7-9 9zM9 9l7 7M8 20h13"/>'), wechsel: sym('<path d="M4 9h14l-4-4M20 15H6l4 4"/>'), bilder: sym('<path d="M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5"/>')
};
const BILD = {
  malen: `<svg viewBox="0 0 400 240"><path d="M205 25C95 20 40 85 50 145c8 50 70 75 120 62 28-8 14-38 38-46 30-10 70 14 105-14 45-38-10-117-108-122z" fill="#fff"/><circle cx="110" cy="100" r="20" fill="#d62828"/><circle cx="165" cy="66" r="20" fill="#f9c80e"/><circle cx="228" cy="66" r="20" fill="#2b7a3d"/><circle cx="102" cy="154" r="20" fill="#1f4e9e"/><circle cx="278" cy="98" r="19" fill="#7b3fa0"/><path d="M385 12L262 158l-20-17z" fill="#7a4a26"/><path d="M262 158l-20-17c-22 8-18 36-44 48 34 8 62-4 64-31z" fill="#14282a"/></svg>`,
  hand: `<svg viewBox="0 0 400 240"><path d="M50 20h270v205H50z" fill="#fff"/><path d="M75 75h220M75 125h220M75 175h220" stroke="#8fb9d6" stroke-width="4"/><path d="M85 120c25-60 40-55 30-15-6 25 10 20 25-5 8-14 22-12 16 4-7 20 8 18 22-2 12-16 24-10 18 4-6 16 14 12 34-6" fill="none" stroke="#1f4e9e" stroke-width="8" stroke-linecap="round"/><path d="M372 22l-118 92-14 26 29-8L388 42z" fill="#d62828"/><path d="M240 140l14-26 15 18z" fill="#14282a"/></svg>`,
  tasten: `<svg viewBox="0 0 400 240"><rect x="30" y="50" width="340" height="150" rx="16" fill="#14282a"/>${[0, 1, 2].map(z => [0, 1, 2, 3, 4, 5].map(i => z == 2 && (i == 2 || i == 3) ? "" : `<rect x="${48 + i * 52}" y="${66 + z * 41}" width="44" height="34" rx="6" fill="#fff"/>`).join("")).join("")}<rect x="152" y="148" width="96" height="34" rx="6" fill="#ffc93c"/><g font-family="sans-serif" font-size="24" font-weight="700" fill="#14282a" text-anchor="middle"><text x="70" y="92">A</text><text x="122" y="92">B</text><text x="174" y="92">C</text></g></svg>`,
  spuren: `<svg viewBox="0 0 400 240"><path d="M30 40h340v165H30z" fill="#fff"/><text x="200" y="160" text-anchor="middle" font-family="sans-serif" font-size="118" fill="#c3d0d4">Rose</text><path d="M84 157V76h24c34 0 34 42 0 42l32 39" fill="none" stroke="#d62828" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};
const motivSvg = (m, farben = {}) => {
  let i = 0;
  const innen = m.svg.replace(/class="feld"/g, s => { const c = farben[i]; return `${s} data-i="${i++}"${c ? ` style="fill:${c}"` : ""}`; });
  return `<svg class="motiv" viewBox="0 0 1300 1000" xmlns="http://www.w3.org/2000/svg">${innen}</svg>`;
};
const motivVon = id => MOTIVE.find(m => m.id === id);
const kopf = (titel, zurueck = true) => `<div class="kopf">${zurueck ? `<button class="knopf" data-geh="start">${S.haus}Start</button>` : ""}<h1>${titel}</h1>${!zurueck && nativ ? `<button class="knopf leise" data-geh="ende">Schließen</button>` : ""}</div>`;

/* ---------- Bild zeichnen (Bildschirm, Vorschau, Druck) ---------- */
function leinwand(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
const laden = src => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nein(new Error("Bild nicht lesbar")); i.src = src; });

function umbrechen(x, text, breite) {
  const zeilen = [];
  for (const absatz of text.split("\n")) {
    let z = "";
    for (let wort of absatz.split(/(?<= )/)) {
      if (z && x.measureText((z + wort).trimEnd()).width > breite) { zeilen.push(z); z = ""; }
      while (x.measureText(wort.trimEnd()).width > breite) { let n = 1; while (x.measureText(wort.slice(0, n + 1)).width <= breite) n++; zeilen.push(wort.slice(0, n)); wort = wort.slice(n); }
      z += wort;
    }
    zeilen.push(z);
  }
  return zeilen;
}
function grundMalen(c, b, marke) {
  const x = c.getContext("2d"), { w, h } = b, schrift = 'px "Segoe UI",Roboto,system-ui,sans-serif';
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
  if (b.art === "hand") {
    x.strokeStyle = "#9cc3dc"; x.lineWidth = 4; const a = Math.min(w, h) / 5.5;
    for (let y = a * 1.1; y < h - 20; y += a) { x.beginPath(); x.moveTo(50, y); x.lineTo(w - 50, y); x.stroke(); }
  }
  if (b.art === "spuren") {
    const t = b.wort.split(" "); let g = h * .8 / t.length;
    x.font = g + schrift; g *= Math.min(1, w * .88 / Math.max(...t.map(z => x.measureText(z).width)));
    x.font = g + schrift; x.textAlign = "center";
    t.forEach((z, i) => {
      const y = h / 2 + (i - (t.length - 1) / 2) * g * 1.05 + g * .35;
      x.strokeStyle = "#9cc3dc"; x.lineWidth = 4; x.beginPath(); x.moveTo(50, y); x.lineTo(w - 50, y); x.stroke();
      x.fillStyle = "#c9d5d9"; x.fillText(z, w / 2, y);
    });
  }
  if (b.art === "tasten") {
    const rand = w * .05; let g = Math.min(w, h) / 5, zeilen;
    for (; ; g *= .92) { x.font = "600 " + g + schrift; zeilen = umbrechen(x, b.text, w - rand * 2 - g * .15); if (zeilen.length * g * 1.25 <= h - rand * 1.2 || g < 24) break; }
    x.fillStyle = "#14282a"; x.textAlign = "left";
    zeilen.forEach((z, i) => x.fillText(z, rand, rand * .6 + g * (1 + i * 1.25)));
    if (marke) { const i = zeilen.length - 1; x.fillStyle = "#d62828"; x.fillRect(rand + x.measureText(zeilen[i]).width + g * .04, rand * .6 + g * (.18 + i * 1.25), g * .07, g); }
  }
}
async function bildMalen(b) {
  const c = leinwand(b.w, b.h), x = c.getContext("2d");
  if (b.art === "ausmalen") {
    const css = ".feld{fill:#fff;stroke:#1d2a2b;stroke-width:7;stroke-linejoin:round}.linie{fill:none;stroke:#1d2a2b;stroke-width:7;stroke-linecap:round;stroke-linejoin:round}.punkt{fill:#1d2a2b}";
    const svg = motivSvg(motivVon(b.motiv), b.farben).replace("<svg ", `<svg width="${b.w}" height="${b.h}" `).replace(/(<svg[^>]*>)/, `$1<style>${css}</style>`);
    x.drawImage(await laden("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)), 0, 0, b.w, b.h);
  } else {
    grundMalen(c, b);
    if (b.tinte) x.drawImage(await laden(b.tinte), 0, 0);
  }
  return c;
}
async function vorschauVon(b) {
  const g = await bildMalen(b), f = 640 / Math.max(b.w, b.h), k = leinwand(Math.round(b.w * f), Math.round(b.h * f)), x = k.getContext("2d");
  x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, k.width, k.height);
  return k.toDataURL("image/jpeg", .85);
}

/* ---------- Seiten ---------- */
let blatt = null;                   // das offene Blatt: { b, sichern(), zurueck() ... }
let seite = "start";
let lauf = 0;                       // zaehlt Seitenwechsel, damit spaet geladene Daten keine neue Seite ueberschreiben

const seiten = {
  start() {
    const falter = motivSvg(motivVon("falter"), { 0: "#fff", 1: "#f3722c", 2: "#f9c80e", 3: "#f9c80e", 4: "#d62828", 5: "#fff", 6: "#f3722c", 7: "#1f4e9e" });
    app.innerHTML = `<div class="seite">${kopf("Was möchten Sie machen?", false)}<div class="kacheln start">
      <button class="kachel rot" data-geh="malen">${BILD.malen}<b>Malen</b></button>
      <button class="kachel gelb" data-geh="motive">${falter}<b>Ausmalen</b></button>
      <button class="kachel blau" data-geh="schreiben">${BILD.hand}<b>Schreiben</b></button>
      <button class="kachel rosa" data-geh="bilder">${BILD_GALERIE}<b>Unsere Bilder</b></button></div></div>`;
  },
  schreiben() {
    app.innerHTML = `<div class="seite">${kopf("Wie möchten Sie schreiben?")}<div class="kacheln drei">
      <button class="kachel blau" data-geh="hand">${BILD.hand}<b>Mit dem Finger</b></button>
      <button class="kachel gelb" data-geh="tasten">${BILD.tasten}<b>Mit Tasten</b></button>
      <button class="kachel rot" data-geh="spuren">${BILD.spuren}<b>Nachspuren</b></button></div></div>`;
  },
  motive() {
    const m = dezember ? [MOTIVE[MOTIVE.length - 1], ...MOTIVE.slice(0, -1)] : MOTIVE;
    app.innerHTML = `<div class="seite">${kopf("Welches Bild gefällt Ihnen?")}<div class="kacheln motive">${m.map(m =>
      `<button class="kachel" data-geh="ausmalen" data-wert="${m.id}">${motivSvg(m)}<b>${m.name}</b></button>`).join("")}</div></div>`;
  },
  async bilder(ab = 0) {
    const n = lauf; ab = +ab;
    let ids; try { ids = await lager.liste(); } catch (e) { ids = []; }
    if (n !== lauf) return;
    if (ab >= ids.length) ab = Math.max(0, ab - 6);
    const teil = ids.slice(ab, ab + 6);
    app.innerHTML = `<div class="seite">${kopf("Unsere Bilder")}${teil.length ? `<div class="kacheln bilder">${teil.map(id =>
      `<button class="kachel" data-geh="bild" data-wert="${id}"><img alt="Bild vom ${datum(id)}"><span>${datum(id)}</span></button>`).join("")}</div>
      ${ids.length > 6 ? `<div class="leiste"><button class="knopf" data-geh="bilder" data-wert="${ab - 6}" ${ab ? "" : "disabled"}>${S.links}Neuere</button><button class="knopf" data-geh="bilder" data-wert="${ab + 6}" ${ab + 6 < ids.length ? "" : "disabled"}>Ältere${S.rechts}</button></div>` : ""}`
      : `<p class="leer">Hier erscheinen die Bilder und Texte, sobald etwas gemalt oder geschrieben wurde.</p>`}</div>`;
    const imgs = app.querySelectorAll(".bilder img");
    for (let i = 0; i < teil.length; i++) { const v = await lager.vorschau(teil[i]).catch(() => ""); if (n !== lauf) return; if (v) imgs[i].src = v; }
  },
  async bild(id, frisch) {
    const n = lauf; let b, c;
    try { b = await lager.lesen(id); c = await bildMalen(b); } catch (e) { if (n === lauf) { geh("bilder"); hinweis("Dieses Bild lässt sich nicht öffnen."); } return; }
    if (n !== lauf) return;
    const schrift = ["hand", "tasten", "spuren"].includes(b.art);
    app.innerHTML = `<div class="seite"><div class="kopf"><button class="knopf" data-geh="start">${S.haus}Start</button><h1>${frisch ? (schrift ? "Ihr Blatt ist gespeichert" : "Ihr Bild ist gespeichert") : datum(id)}</h1></div>
      <div class="schau"><div class="blatt"></div></div>
      <div class="leiste"><button class="knopf haupt" data-tu="weiter">${schrift ? "Weiterschreiben" : "Weitermalen"}</button>
      <button class="knopf" data-geh="${b.art === "ausmalen" ? "motive" : b.art}">${S.blatt}Neues Blatt</button><button class="knopf" data-geh="bilder">${S.bilder}Unsere Bilder</button></div>
      <div class="klein">${nativ && nativ.kannFotos() ? `<button class="knopf leise" data-tu="fotos">In Fotos ablegen</button>` : ""}${nativ ? `<button class="knopf leise" data-tu="drucken">Drucken</button>` : ""}
      <button class="knopf leise halten"><span>Löschen: 3 Sekunden halten</span></button></div></div>`;
    $(".blatt").append(c); einpassen($(".schau"), $(".blatt"), b);
    $("[data-tu=weiter]").onclick = () => geh(b.art, b);
    const name = "Bild " + datum(id).replace(/[^\d ]/g, "-");
    const fotos = $("[data-tu=fotos]"), drucken = $("[data-tu=drucken]");
    if (fotos) fotos.onclick = () => hinweis(nativ.inFotos(name, c.toDataURL("image/jpeg", .92)) ? "Das Bild liegt jetzt auch in der Fotos-App." : "Das hat leider nicht geklappt.");
    if (drucken) drucken.onclick = () => nativ.drucken(name, c.toDataURL("image/jpeg", .92), b.w > b.h);
    const weg = $(".halten"); let uhr;
    weg.onpointerdown = () => { weg.classList.add("haelt"); uhr = setTimeout(async () => { try { await lager.loeschen(id); geh("bilder"); hinweis("Das Bild wurde gelöscht."); } catch (e) { hinweis("Löschen hat nicht geklappt."); } }, 3000); };
    weg.onpointerup = weg.onpointerleave = weg.onpointercancel = () => { clearTimeout(uhr); weg.classList.remove("haelt"); };
  },
  malen: b => zeichenblatt("malen", b), hand: b => zeichenblatt("hand", b), spuren: b => zeichenblatt("spuren", b),
  ausmalen: ausmalblatt, tasten: textblatt,
  ende() { nativ.beenden(); }
};
const BILD_GALERIE = `<svg viewBox="0 0 400 240"><rect x="36" y="45" width="150" height="150" fill="#fff" stroke="#7a4a26" stroke-width="12" transform="rotate(-6 111 120)"/><path d="M64 170l38-55 28 32 20-18 28 34z" fill="#2b7a3d" transform="rotate(-6 111 120)"/><circle cx="142" cy="82" r="14" fill="#f9c80e"/><rect x="215" y="35" width="150" height="170" fill="#fff" stroke="#14282a" stroke-width="12" transform="rotate(5 290 120)"/><g fill="#d62828"><circle cx="290" cy="82" r="17"/><circle cx="268" cy="100" r="17"/><circle cx="312" cy="100" r="17"/><circle cx="277" cy="124" r="17"/><circle cx="303" cy="124" r="17"/></g><circle cx="290" cy="105" r="13" fill="#f9c80e"/><path d="M290 140v48" stroke="#2b7a3d" stroke-width="8"/></svg>`;
const datum = id => new Date(+id.slice(1)).toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) + " Uhr";

function geh(ziel, wert, frisch) {
  if (blatt) { blatt.sichern(); blatt.schliessen(); blatt = null; }
  document.getElementById("hinweis").textContent = "";
  lauf++; seite = ziel;
  return seiten[ziel](wert, frisch);
}
app.addEventListener("click", ev => { const k = ev.target.closest("[data-geh]"); if (k) geh(k.dataset.geh, k.dataset.wert); });

function einpassen(tisch, el, b) {
  const tu = () => {
    const f = Math.min(tisch.clientWidth / b.w, tisch.clientHeight / b.h), w = b.w * f, h = b.h * f;
    Object.assign(el.style, { width: w + "px", height: h + "px", left: (tisch.clientWidth - w) / 2 + "px", top: (tisch.clientHeight - h) / 2 + "px" });
  };
  tu(); const beobachter = new ResizeObserver(tu); beobachter.observe(tisch); return beobachter;
}
function neuesBlatt(art, tisch, mehr) {
  const v = Math.min(1.9, Math.max(.55, tisch.clientWidth / tisch.clientHeight || 1.5));
  return { id: "b" + Date.now(), art, w: Math.round(v >= 1 ? LANGE_SEITE : LANGE_SEITE * v), h: Math.round(v >= 1 ? LANGE_SEITE / v : LANGE_SEITE), ...mehr };
}
// Sichert nach jeder Pause von selbst; die Kette haelt die Reihenfolge, wenn zwei Sicherungen kurz aufeinander folgen.
let kette = Promise.resolve();
function sicherer(stand) {
  let offen = false, uhr;
  const jetzt = () => {
    clearTimeout(uhr);
    if (offen) {
      offen = false;
      const b = stand();
      kette = kette.then(async () => lager.speichern(b, await vorschauVon(b))).catch(() => { offen = true; hinweis("Speichern hat nicht geklappt. Ist der Speicher voll?"); });
    }
    return kette;
  };
  return { jetzt, geaendert() { offen = true; clearTimeout(uhr); uhr = setTimeout(jetzt, 3000); }, warten() { clearTimeout(uhr); } };
}

const farbLeiste = () => `<div class="farben">${FARBEN.map(([n, c], i) => `<button class="farbe" style="background:${c};color:${["#f9c80e", "#f2c29b", "#f48fb1", "#7cb518"].includes(c) ? "#14282a" : "#fff"}" data-farbe="${i}" aria-label="${n}" aria-pressed="false">${S.haken}</button>`).join("")}</div>`;
let farbe = 6, dicke = 1;           // bleibt beim naechsten Blatt so eingestellt

function farbenVerbinden(beiWahl) {
  const zeig = an => app.querySelectorAll(".farbe").forEach((k, i) => k.setAttribute("aria-pressed", an && i === farbe));
  app.querySelectorAll(".farbe").forEach(k => k.onclick = () => { farbe = +k.dataset.farbe; beiWahl(); });
  return zeig;
}
async function fertig() {
  const { b, leer, sichern } = blatt, n = lauf;
  if (leer()) return geh("start");
  await sichern(); if (n === lauf) geh("bild", b.id, true);
}

/* ---------- Malen, Schreiben mit dem Finger, Nachspuren ---------- */
function strichStueck(x, s, i) {    // zeichnet das Stueck, das mit Punkt i dazukommt
  const p = s.p, a = p[i - 1] || p[i], c = p[i], v = p[i - 2] || a;
  x.globalCompositeOperation = s.f ? "source-over" : "destination-out";
  x.strokeStyle = s.f || "#000"; x.lineWidth = s.d; x.lineCap = x.lineJoin = "round";
  x.beginPath(); x.moveTo((v[0] + a[0]) / 2, (v[1] + a[1]) / 2); x.quadraticCurveTo(a[0], a[1], (a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
  if (i === 0) x.lineTo(c[0] + .01, c[1]);
  x.stroke();
}
const strichEnde = (x, s) => { const p = s.p, a = p[p.length - 2] || p[0], c = p[p.length - 1]; x.globalCompositeOperation = s.f ? "source-over" : "destination-out"; x.strokeStyle = s.f || "#000"; x.lineWidth = s.d; x.lineCap = "round"; x.beginPath(); x.moveTo((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); x.lineTo(c[0] + .01, c[1]); x.stroke(); };
const strichGanz = (x, s) => { s.p.forEach((_, i) => strichStueck(x, s, i)); strichEnde(x, s); };

let wortNr = -1;
function naechstesWort() { const w = dezember ? ["Frohe Weihnachten", ...WOERTER] : WOERTER; wortNr = (wortNr + 1) % w.length; return w[wortNr]; }

async function zeichenblatt(art, alt) {
  const n = lauf;
  app.innerHTML = `<div class="arbeit">${farbLeiste()}<div class="tisch"><div class="blatt"></div></div><div class="werkzeug">
    ${DICKEN.map(([t, d], i) => `<button data-dicke="${i}">${`<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="${d / 2 + 1}" fill="currentColor"/></svg>`}${t}</button>`).join("")}
    <button data-tu="radieren">${S.radierer}Radieren</button><button data-tu="zurueck">${S.pfeil}Rückgängig</button>
    ${art === "spuren" ? `<button data-tu="wort">${S.wechsel}Anderes Wort</button>` : ""}
    <button class="haupt" data-tu="fertig">${S.haken}Fertig</button></div></div>`;
  const tisch = $(".tisch"), el = $(".blatt");
  const b = alt || neuesBlatt(art, tisch, art === "spuren" ? { wort: naechstesWort() } : {});
  const grund = leinwand(b.w, b.h), flach = leinwand(b.w, b.h), sicht = leinwand(b.w, b.h);
  const fx = flach.getContext("2d"), x = sicht.getContext("2d");
  grundMalen(grund, b); el.append(grund, sicht);
  const beobachter = einpassen(tisch, el, b);
  if (b.tinte) { fx.drawImage(await laden(b.tinte), 0, 0); if (n !== lauf) return beobachter.disconnect(); x.drawImage(flach, 0, 0); }

  let striche = [], radieren = false, vorhanden = !!b.tinte;
  const zeiger = new Map();
  const neuMalen = () => { x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, b.w, b.h); x.drawImage(flach, 0, 0); striche.forEach(s => strichGanz(x, s)); };
  const speicher = sicherer(() => ({ ...b, tinte: sicht.toDataURL("image/png") }));
  const zeig = farbenVerbinden(() => { radieren = false; stand(); });
  const stand = () => { zeig(!radieren); $("[data-tu=radieren]").setAttribute("aria-pressed", radieren); app.querySelectorAll("[data-dicke]").forEach((k, i) => k.setAttribute("aria-pressed", i === dicke)); };
  stand();

  // Jeder Finger zeichnet seinen eigenen Strich, so koennen auch zwei Personen zugleich malen.
  const ort = ev => { const r = el.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * b.w, (ev.clientY - r.top) / r.height * b.h]; };
  el.onpointerdown = ev => {
    ev.preventDefault(); try { el.setPointerCapture(ev.pointerId); } catch (e) {}
    const s = { f: radieren ? null : FARBEN[farbe][1], d: DICKEN[dicke][1] * (radieren ? 2 : 1), p: [ort(ev)] };
    zeiger.set(ev.pointerId, s); striche.push(s); strichStueck(x, s, 0); speicher.warten();
  };
  el.onpointermove = ev => {
    const s = zeiger.get(ev.pointerId); if (!s) return;
    const alle = ev.getCoalescedEvents ? ev.getCoalescedEvents() : []; 
    for (const e of alle.length ? alle : [ev]) { const p = ort(e), l = s.p[s.p.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 2) continue; s.p.push(p); strichStueck(x, s, s.p.length - 1); }
  };
  el.onpointerup = el.onpointercancel = ev => {
    const s = zeiger.get(ev.pointerId); if (!s) return;
    zeiger.delete(ev.pointerId); strichEnde(x, s);
    while (striche.length > RUECKGAENGIG && ![...zeiger.values()].includes(striche[0])) { strichGanz(fx, striche.shift()); vorhanden = true; }
    if (!zeiger.size) speicher.geaendert();
  };
  app.querySelectorAll("[data-dicke]").forEach(k => k.onclick = () => { dicke = +k.dataset.dicke; stand(); });
  $("[data-tu=radieren]").onclick = () => { radieren = !radieren; stand(); };
  $("[data-tu=zurueck]").onclick = () => { if (zeiger.size || !striche.length) return; striche.pop(); neuMalen(); speicher.geaendert(); };
  if (art === "spuren") $("[data-tu=wort]").onclick = () => geh("spuren");
  $("[data-tu=fertig]").onclick = fertig;
  // Ein leeres Blatt wird nicht abgelegt; war es schon gespeichert (alles rueckgaengig gemacht), wird der leere Stand entfernt.
  const leer = () => !vorhanden && !striche.length;
  blatt = { b, leer, schliessen: () => beobachter.disconnect(), sichern: () => leer() ? (speicher.warten(), kette = kette.then(() => lager.loeschen(b.id)).catch(() => {})) : speicher.jetzt() };
}

/* ---------- Ausmalen: Farbe waehlen, Feld antippen ---------- */
function ausmalblatt(wahl) {
  const b = typeof wahl === "string" ? { id: "b" + Date.now(), art: "ausmalen", w: 1300, h: 1000, motiv: wahl, farben: {} } : wahl;
  app.innerHTML = `<div class="arbeit">${farbLeiste()}<div class="tisch"><div class="blatt">${motivSvg(motivVon(b.motiv), b.farben)}</div></div><div class="werkzeug">
    <button data-tu="radieren">${S.radierer}Radieren</button><button data-tu="zurueck">${S.pfeil}Rückgängig</button>
    <button data-tu="anderes">${S.wechsel}Anderes Bild</button><button class="haupt" data-tu="fertig">${S.haken}Fertig</button></div></div>`;
  const el = $(".blatt"), beobachter = einpassen($(".tisch"), el, b), verlauf = [];
  let radieren = false;
  const speicher = sicherer(() => ({ ...b, farben: { ...b.farben } }));
  const zeig = farbenVerbinden(() => { radieren = false; stand(); });
  const stand = () => { zeig(!radieren); $("[data-tu=radieren]").setAttribute("aria-pressed", radieren); };
  const setzen = (i, c) => { if (c) b.farben[i] = c; else delete b.farben[i]; el.querySelector(`[data-i="${i}"]`).style.fill = c || ""; speicher.geaendert(); };
  stand();
  el.onpointerdown = ev => {
    const feld = ev.target.closest(".feld"); if (!feld) return;
    const i = feld.dataset.i, c = radieren ? null : FARBEN[farbe][1];
    if ((b.farben[i] || null) === c) return;
    verlauf.push([i, b.farben[i] || null]); setzen(i, c);
  };
  $("[data-tu=radieren]").onclick = () => { radieren = !radieren; stand(); };
  $("[data-tu=zurueck]").onclick = () => { const v = verlauf.pop(); if (v) setzen(...v); };
  $("[data-tu=anderes]").onclick = () => geh("motive");
  $("[data-tu=fertig]").onclick = fertig;
  const leer = () => !Object.keys(b.farben).length;
  blatt = { b, leer, schliessen: () => beobachter.disconnect(), sichern: () => leer() ? (speicher.warten(), kette = kette.then(() => lager.loeschen(b.id)).catch(() => {})) : speicher.jetzt() };
}

/* ---------- Schreiben mit grossen Tasten ---------- */
const TASTEN = { abc: ["qwertzuiopü", "asdfghjklöä", "yxcvbnmß,."], zahlen: ["1234567890", "-:;()&+=/€", "?!'\"%*,."] };
function textblatt(alt) {
  app.innerHTML = `<div class="tippen"><div class="tisch"><div class="blatt"></div></div><div class="werkzeug">
    <button data-tu="zurueck">${S.pfeil}Rückgängig</button><button class="haupt" data-tu="fertig">${S.haken}Fertig</button></div><div class="tasten"></div></div>`;
  let gross = true, zahlen = false;
  const tasten = $(".tasten"), verlauf = [];
  const zeigTasten = () => {
    const z = TASTEN[zahlen ? "zahlen" : "abc"].map(r => [...r].map(t => { const g = gross && !zahlen && t !== "ß" ? t.toUpperCase() : t; return `<button data-t="${g === '"' ? "&quot;" : g}">${g}</button>`; }).join(""));
    tasten.innerHTML = `<div>${z[0]}</div><div>${z[1]}</div><div>${zahlen ? "" : `<button class="breit ${gross ? "an" : ""}" data-s="gross">Groß</button>`}${z[2]}<button class="breit" data-s="weg">Löschen</button></div>
      <div><button class="breit" data-s="zahlen">${zahlen ? "ABC" : "123 ?!"}</button><button class="leertaste" data-t=" " aria-label="Leertaste"></button><button class="breit" data-s="zeile">Neue Zeile</button></div>`;
  };
  zeigTasten();
  const tisch = $(".tisch"), el = $(".blatt"), b = alt || neuesBlatt("tasten", tisch, { text: "" });
  const c = leinwand(b.w, b.h); el.append(c);
  const beobachter = einpassen(tisch, el, b), speicher = sicherer(() => ({ ...b }));
  const satzanfang = () => /(^|[.!?]\s+|\n)$/.test(b.text);
  const nachher = () => { const g = satzanfang(); if (g !== gross) { gross = g; zeigTasten(); } grundMalen(c, b, true); };
  const setzen = t => { if (t.length > 600) return hinweis("Das Blatt ist voll."); verlauf.push(b.text); if (verlauf.length > 200) verlauf.shift(); b.text = t; speicher.geaendert(); nachher(); };
  nachher();
  tasten.onpointerdown = ev => {
    const k = ev.target.closest("button"); if (!k) return; ev.preventDefault();
    const { t, s } = k.dataset;
    if (t) { setzen(b.text + t); if (zahlen && t === " ") { zahlen = false; zeigTasten(); } }
    else if (s === "gross") { gross = !gross; zeigTasten(); }
    else if (s === "zahlen") { zahlen = !zahlen; zeigTasten(); }
    else if (s === "zeile") setzen(b.text + "\n");
    else if (s === "weg" && b.text) setzen([...b.text].slice(0, -1).join(""));
  };
  $("[data-tu=zurueck]").onclick = () => { if (verlauf.length) { b.text = verlauf.pop(); speicher.geaendert(); nachher(); } };
  $("[data-tu=fertig]").onclick = fertig;
  const leer = () => !b.text.trim();
  blatt = { b, leer, schliessen: () => beobachter.disconnect(), sichern: () => leer() ? (speicher.warten(), kette = kette.then(() => lager.loeschen(b.id)).catch(() => {})) : speicher.jetzt() };
}

/* ---------- Ruhe, Zurueck-Taste, Sichern beim Verlassen ---------- */
let zuletzt = Date.now();
for (const a of ["pointerdown", "pointermove"]) addEventListener(a, () => zuletzt = Date.now(), true);
setInterval(async () => {
  if (Date.now() - zuletzt < RUHE_MIN * 60000) return;
  zuletzt = Date.now();
  if (seite !== "start") geh("start");
  await kette; if (nativ) nativ.beenden();
}, 10000);
document.addEventListener("visibilitychange", () => { if (document.hidden && blatt) blatt.sichern(); });
addEventListener("contextmenu", ev => ev.preventDefault());
window.zurueckTaste = () => { if (seite === "start") nativ.beenden(); else geh("start"); };
geh("start");
