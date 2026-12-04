"""Create reference values with the authors' own Python code.

Runs pyMarker.py and mort.py from a checkout of the reference implementation
(https://github.com/claudiocc1/MARKER-HF) on:
  - the example input,
  - 400 random inputs inside the entry ranges,
  - 100 boundary inputs (values exactly on the range limits and on the split thresholds of the score),
  - 40 extreme inputs (very high and very low scores, to exercise every branch of mort.py),
  - 16 inputs just outside the entry ranges (must be rejected),
  - 201 points of the error function (scipy.special.erf),
and writes verify/reference_cases.json.

    git clone https://github.com/claudiocc1/MARKER-HF verify/upstream
    pip install scipy
    python3 verify/make_reference.py [path/to/MARKER-HF]

Note: mort.py calls math.exp without importing math (only reached for 1-year survival when the
score is >= 0.45). The module is given `math` here so that branch runs as written.
"""
import ast, contextlib, hashlib, io, json, math, random, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UP = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "verify" / "upstream"
PY = UP / "standalonePython"
sys.dont_write_bytecode = True       # leave the upstream checkout untouched
sys.path.insert(0, str(PY))
import pyMarker as pm_mod
import mort as mort_mod
from scipy import special
import scipy

mort_mod.math = math            # see note above
pyMarker, mort = pm_mod.pyMarker, mort_mod.mort
NAMES = ["BPDIAS", "CREATN", "BUN", "HGB", "WBC", "PLT", "ALB", "RDW"]


def ranges_from_source():
    src = (PY / "pyMarker.py").read_text()
    fn = next(n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name == "pyMarker")
    chk = next(s for s in fn.body if isinstance(s, ast.If) and ast.unparse(s.test) == "checkBoundaries")
    return [[s.test.values[0].left.id, s.test.values[0].comparators[0].value, s.test.values[1].comparators[0].value]
            for s in chk.body]


R = ranges_from_source()
assert [r[0] for r in R] == NAMES
src = (PY / "pyMarker.py").read_text()
THR = {n: sorted({float(x) for x in re.findall(r"\(%s (?:>=|<) ([0-9.]+)\)" % n, src)}) for n in NAMES}
rng = random.Random(20261204)


def run(v):
    with contextlib.redirect_stdout(io.StringIO()):   # pyMarker prints a message for rejected input
        s = pyMarker(v)
    if s == -99:
        return None
    return [s, mort(s, oneYear=False), mort(s, oneYear=True)]


def rand_row():
    return [round(rng.uniform(lo, hi), rng.choice([0, 1, 2])) for _, lo, hi in R]


example = [70, 1.2, 25, 12.5, 8, 220, 3.6, 14.5]
random_rows = [rand_row() for _ in range(400)]

boundary = []
for _ in range(100):
    row = rand_row()
    for i in rng.sample(range(8), rng.randint(2, 4)):
        _, lo, hi = R[i]
        opts = [lo, hi] + [t for t in THR[NAMES[i]] if lo <= t <= hi]
        row[i] = rng.choice(opts)
    boundary.append(row)

# extreme scores: simple hill climbing on the score, inside the ranges
extreme = []
for sign in (1, -1):
    for _ in range(20):
        v = rand_row(); cur = run(v)[0]
        for _ in range(1500):
            w = list(v); i = rng.randrange(8); w[i] = round(rng.uniform(R[i][1], R[i][2]), 1)
            s = run(w)[0]
            if (s - cur) * sign >= 0:
                v, cur = w, s
        extreme.append(v)

outside = []
for i, (_, lo, hi) in enumerate(R):
    for bad in (lo - 0.01, hi + 0.01):
        row = list(example); row[i] = round(bad, 2); outside.append(row)

erf_x = [round(-3 + 0.03 * k, 2) for k in range(201)]


def commit():
    try:
        return subprocess.run(["git", "-C", str(UP), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        return None


out = {
    "upstream": "https://github.com/claudiocc1/MARKER-HF",
    "upstream_commit": commit(),
    "sha256": {f: hashlib.sha256((PY / f).read_bytes()).hexdigest() for f in ("pyMarker.py", "mort.py")},
    "python": sys.version.split()[0], "scipy": scipy.__version__,
    "ranges": R,
    "example": {"x": example, "y": run(example)},
    "random": {"x": random_rows, "y": [run(v) for v in random_rows]},
    "boundary": {"x": boundary, "y": [run(v) for v in boundary]},
    "extreme": {"x": extreme, "y": [run(v) for v in extreme]},
    "outside": {"x": outside, "y": [run(v) for v in outside]},
    "erf": {"x": erf_x, "y": [float(special.erf(x)) for x in erf_x]},
}
for g in ("random", "boundary", "extreme"):
    assert all(y is not None for y in out[g]["y"]), g
assert all(y is None for y in out["outside"]["y"])
(ROOT / "verify" / "reference_cases.json").write_text(json.dumps(out))
print("example", out["example"]["y"], "upstream commit", out["upstream_commit"])
