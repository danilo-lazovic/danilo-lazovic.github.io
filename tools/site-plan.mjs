// Prints the site plan SVG that sits in the info section of index.html: node tools/site-plan.mjs. Classes only, colours come from site.css.
const K = 400, X0 = 19.70, Y0 = 45.06, CS = 0.716, X1 = 21.32, Y1 = 43.62;
const W = Math.round((X1 - X0) * CS * K), H = Math.round((Y0 - Y1) * K);
const pt = (lon, lat) => [+((lon - X0) * CS * K).toFixed(1), +((Y0 - lat) * K).toFixed(1)];
function smooth(pts) {
  const P = pts.map((p) => pt(...p)); let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}
const danube = [[20.27, 45.07], [20.33, 45.0], [20.39, 44.92], [20.43, 44.86], [20.47, 44.83], [20.56, 44.84], [20.66, 44.85], [20.8, 44.76], [20.93, 44.67], [21.1, 44.66], [21.32, 44.68]];
const sava = [[19.70, 44.95], [19.85, 44.88], [19.98, 44.8], [20.08, 44.74], [20.18, 44.69], [20.29, 44.72], [20.38, 44.78], [20.44, 44.815], [20.47, 44.83]];
const morava = [[19.70, 43.80], [19.9, 43.83], [20.04, 43.85], [20.2, 43.905], [20.35, 43.885], [20.5, 43.81], [20.69, 43.725], [20.9, 43.66], [21.1, 43.65], [21.32, 43.63]];
const kolubara = [[19.86, 44.26], [19.98, 44.36], [20.08, 44.47], [20.15, 44.58], [20.2, 44.66]];
const velmorava = [[21.32, 43.63], [21.25, 43.75], [21.2, 43.95], [21.18, 44.15], [21.1, 44.35], [21.02, 44.55], [20.98, 44.66]];
const route = [[20.35, 43.89], [20.40, 43.94], [20.33, 44.06], [20.25, 44.22], [20.18, 44.36], [20.13, 44.48], [20.2, 44.63], [20.3, 44.77], [20.46, 44.81]];
const hill = (cx, cy, rs, seed) => rs.map((r, i) => {
  const pts = [];
  for (let a = 0; a <= 360; a += 15) {
    const rr = r * (1 + 0.16 * Math.sin((a * 3 + seed * 50 + i * 35) * Math.PI / 180) + 0.08 * Math.cos((a * 5 + seed * 20) * Math.PI / 180));
    pts.push([cx + (rr * Math.cos(a * Math.PI / 180)) / (CS * K), cy + (rr * Math.sin(a * Math.PI / 180)) / K]);
  }
  return `<path d="${smooth(pts)}" class="ct"/>`;
}).join("");
const step = 20 / 111 * K;
let grid = "";
for (let x = step; x < W; x += step) grid += `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${H}"/>`;
for (let y = step; y < H; y += step) grid += `<line x1="0" y1="${y.toFixed(1)}" x2="${W}" y2="${y.toFixed(1)}"/>`;
const L = (en, sr) => sr ? `<tspan data-l="en">${en}</tspan><tspan data-l="sr">${sr}</tspan>` : en;
const t = (lon, lat, txt, cls, dx = 0, dy = 0, anchor) => { const [x, y] = pt(lon, lat); return `<text x="${x + dx}" y="${y + dy}" class="${cls}"${anchor ? ` text-anchor="${anchor}"` : ""}>${txt}</text>`; };
const place = (id, lon, lat, big, labels) => { const [x, y] = pt(lon, lat), r = big ? 5 : 3.5;
  return `<g class="place" data-place="${id}"><rect x="${x - r - 6}" y="${y - r - 6}" width="${2 * r + 12}" height="${2 * r + 12}" class="halo"/><rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" class="pt${big ? " big" : ""}"/>${labels}</g>`; };
const [bx, by] = pt(20.46, 44.81), [cx, cy] = pt(20.35, 43.89), [sx, sy] = pt(20.09, 44.87);
const svg = `<svg class="site-plan" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="sp-en sp-sr" xmlns="http://www.w3.org/2000/svg">
<title id="sp-en" data-l="en">Site plan from Čačak to Belgrade: the rivers, the hills in between, and the places Danilo went to school and worked</title><title id="sp-sr" data-l="sr">Situacija od Čačka do Beograda: reke, brda između i mesta gde je Danilo išao u školu i radio</title>
<g class="gr">${grid}</g>
${hill(20.53, 44.13, [9, 18, 28, 39, 51, 64], 1)}${hill(20.56, 44.47, [7, 15, 24], 2)}${hill(20.51, 44.69, [6, 13], 3)}${hill(20.19, 43.93, [7, 15, 24, 33], 4)}
${t(20.53, 44.13, "rudnik 1132", "hl", -30, 4)}${t(20.56, 44.47, "kosmaj", "hl", -18, 4)}${t(20.51, 44.69, "avala", "hl", 16, 4)}${t(20.19, 43.93, "ovčar", "hl", -14, -42)}
<path d="${smooth(sava)}" class="rv"/><path d="${smooth(danube)}" class="rv w"/><path d="${smooth(morava)}" class="rv"/><path d="${smooth(kolubara)}" class="rv thin"/><path d="${smooth(velmorava)}" class="rv"/>
${t(20.86, 44.66, L("danube", "dunav"), "rl")}${t(19.74, 44.87, "sava", "rl")}${t(20.6, 43.70, L("west morava", "zapadna morava"), "rl")}${t(19.9, 44.32, "kolubara", "rl", -6, 0)}${t(21.13, 44.3, L("great morava", "velika morava"), "rl", -6, 0, "end")}
<path d="${smooth(route)}" class="rt"/>
${t(20.2, 44.5, "~140 km", "rk", 4, 0)}
${place("cacak", 20.35, 43.89, true, `<text x="${cx + 10}" y="${cy + 26}" class="lb">${L("čačak", "čačak")}</text><text x="${cx + 10}" y="${cy + 41}" class="sb">${L("gymnasium, del trade", "gimnazija, del trade")}</text>`)}
${place("beograd", 20.46, 44.81, true, `<text x="${bx + 12}" y="${by - 44}" class="lb">${L("belgrade", "beograd")}</text><text x="${bx + 12}" y="${by - 29}" class="sb">fon, uniqa, procredit,</text><text x="${bx + 12}" y="${by - 14}" class="sb">kafeterija</text>`)}
${place("simanovci", 20.09, 44.87, false, `<text x="${sx - 8}" y="${sy - 14}" class="lb" text-anchor="end">šimanovci</text><text x="${sx - 8}" y="${sy + 2}" class="sb" text-anchor="end">bosch</text>`)}
<g transform="translate(${W - 34} ${H - 70})"><path d="M0 -24 L8 10 L0 4 L-8 10 Z" class="na"/><text x="0" y="28" class="lb" text-anchor="middle">${L("N", "S")}</text></g>
<g transform="translate(22 ${H - 34})"><rect x="0" y="0" width="${(step / 2).toFixed(1)}" height="5" class="sbar"/><rect x="${(step / 2).toFixed(1)}" y="0" width="${(step / 2).toFixed(1)}" height="5" class="sbar e"/><text x="0" y="20" class="sb">0</text><text x="${(step - 8).toFixed(1)}" y="20" class="sb">20 km</text></g>
</svg>`;
process.stdout.write(svg);
