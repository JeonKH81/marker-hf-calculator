// Verifies the calculator in index.html against the authors' Python reference code.
//   node verify/verify.js
// Reference values: verify/reference_cases.json, made by verify/make_reference.py
// (runs pyMarker.py and mort.py from https://github.com/claudiocc1/MARKER-HF).
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const code = html.split("//==CALC START==")[1].split("//==CALC END==")[0];
const ctx = {}; vm.createContext(ctx);
vm.runInContext(code + "\nthis.API = { markerhf, pyMarker, mort, erf, RANGES, fmtScore, fmtPct };", ctx);
const { markerhf, erf, RANGES, fmtScore, fmtPct } = ctx.API;
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, "reference_cases.json"), "utf8"));
let fail = 0;
const ok = (cond, msg) => { console.log((cond ? "PASS " : "FAIL ") + msg); if (!cond) fail++; };
const TOL = 1e-9;

console.log(`reference: ${ref.upstream} @ ${ref.upstream_commit ? ref.upstream_commit.slice(0, 7) : "?"}, python ${ref.python}, scipy ${ref.scipy}`);

// 0. Entry ranges are the ones in the reference code
ok(JSON.stringify(Array.from(RANGES, r => Array.from(r))) === JSON.stringify(ref.ranges),
   "entry ranges identical to pyMarker.py: " + ref.ranges.map(r => `${r[0]} ${r[1]}-${r[2]}`).join(", "));

// What the screen shows, for the calculator's value and for the reference value
function shown(score, s90, s1y) {
  return [fmtScore(score), fmtPct(1 - s90), fmtPct(1 - s1y), fmtPct(s90), fmtPct(s1y)];
}

// 1. Example
const ex = markerhf(ref.example.x), ey = ref.example.y;
console.log(`example ${JSON.stringify(ref.example.x)}: score ${ex.score}  90-day survival ${ex.s90}  1-year survival ${ex.s1y}`);
console.log(`  on screen: score ${fmtScore(ex.score)}, mortality ${fmtPct(ex.m90)}% (90 days) / ${fmtPct(ex.m1y)}% (1 year), survival ${fmtPct(ex.s90)}% / ${fmtPct(ex.s1y)}%`);
ok(ex.score.toFixed(4) === "-0.2422" && Math.abs(ex.score - ey[0]) < TOL && Math.abs(ex.s90 - ey[1]) < TOL && Math.abs(ex.s1y - ey[2]) < TOL,
   "example gives score -0.2422 and matches the reference code");

// 2. Random, boundary and extreme inputs
for (const g of ["random", "boundary", "extreme"]) {
  const mx = [0, 0, 0]; let nd = 0, nv = 0, hi = 0, lo = 0;
  ref[g].x.forEach((x, i) => {
    const r = markerhf(x), y = ref[g].y[i];
    if (!r) { nd += 5; mx[0] = Infinity; return; }
    [r.score, r.s90, r.s1y].forEach((v, j) => { mx[j] = Math.max(mx[j], Math.abs(v - y[j])); nv++; });
    const a = shown(r.score, r.s90, r.s1y), b = shown(y[0], y[1], y[2]);
    a.forEach((s, j) => { if (s !== b[j]) nd++; });
    if (y[0] >= 0.45) hi++; if (y[0] < -0.4) lo++;
  });
  ok(Math.max(...mx) < TOL && nd === 0,
     `${g}: ${ref[g].x.length} inputs, ${nv} values; max abs diff score ${mx[0].toExponential(2)}, 90-day ${mx[1].toExponential(2)}, 1-year ${mx[2].toExponential(2)}; ` +
     `displayed values differing ${nd} of ${ref[g].x.length * 5}` + (g === "extreme" ? ` (score >= 0.45: ${hi}, score < -0.4: ${lo})` : ""));
}

// 3. Out-of-range inputs are rejected (reference returns -99), inputs exactly on the limits are computed
const rej = ref.outside.x.filter((x, i) => markerhf(x) === null && ref.outside.y[i] === null).length;
ok(rej === ref.outside.x.length, `outside the ranges: ${rej} of ${ref.outside.x.length} rejected by both`);
const onLimit = ref.boundary.x.filter(x => x.some((v, i) => v === RANGES[i][1] || v === RANGES[i][2]));
ok(onLimit.length > 0 && onLimit.every(x => markerhf(x) !== null),
   `exactly on a range limit: ${onLimit.length} inputs, all computed (as in the reference)`);

// 4. Error function against scipy.special.erf
let me = 0; ref.erf.x.forEach((x, i) => { me = Math.max(me, Math.abs(erf(x) - ref.erf.y[i])); });
ok(me < 1e-14, `erf: ${ref.erf.x.length} points in [-3, 3], max abs diff vs scipy ${me.toExponential(2)}`);

console.log(fail ? `${fail} check(s) failed` : "all checks passed");
process.exit(fail ? 1 : 0);
