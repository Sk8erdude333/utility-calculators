import { useState, useRef, useEffect } from "react";

/* Keeps typed values if the page updates while it is open */
const saved = Object.assign({}, window.claude?.hot?.data);
window.claude?.hot?.snapshot?.(() => saved);
function useSaved(key, initial) {
  const pair = useState(() =>
    key in saved ? saved[key] : typeof initial === "function" ? initial() : initial
  );
  saved[key] = pair[0];
  return pair;
}

/* ---------- palette ---------- */
const BG = "#1C1C1C";
const PANEL = "#242424";
const PANEL2 = "#2C2C2C";
const BORDER = "#363636";
const CYAN = "#04CDFF";
const ORANGE = "#FF8A3D";
const WHITE = "#FFFFFF";
const MUTED = "#8C8C8C";
const GREEN = "#3DD68C";
const RED = "#FF5C5C";

/* ---------- period definitions ----------
   coefficient = n(n-1)/2, the exact second-order term  */
const PERIODS = [
  { key: "week", noun: "one week", adj: "weekly", n: 52, coef: 1326 },
  { key: "month", noun: "one month", adj: "monthly", n: 12, coef: 66 },
  { key: "quarter", noun: "one quarter", adj: "quarterly", n: 4, coef: 6 },
  { key: "half", noun: "six months", adj: "semiannual", n: 2, coef: 1 },
];

const byKey = (k) => PERIODS.find((p) => p.key === k);

/* ---------- math ---------- */
function compute(pctInput, period) {
  const r = pctInput / 100;
  const { n, coef } = period;
  const simple = n * r;
  const shortcut = simple + (simple * simple) / 2;
  const refined = simple + coef * r * r;
  const exact = Math.pow(1 + r, n) - 1;
  return {
    r,
    n,
    coef,
    simplePct: simple * 100,
    kickerPct: ((simple * simple) / 2) * 100,
    shortcutPct: shortcut * 100,
    refinedPct: refined * 100,
    exactPct: exact * 100,
  };
}

const fmt = (v, d = 2) =>
  Number.isFinite(v) ? `${v >= 0 ? "" : "-"}${Math.abs(v).toFixed(d)}%` : "—";

/* ---------- practice grading ----------
   Any answer from the shortcut to the exact answer counts, plus room for rounding.
   Compounding adds 2+ points: whole numbers are fine, 1 point of leeway.
   Compounding adds less:      one decimal place is needed. */
function gradeRule(c) {
  const low = Math.min(c.shortcutPct, c.refinedPct, c.exactPct);
  const high = Math.max(c.shortcutPct, c.refinedPct, c.exactPct);
  const whole = low - c.simplePct >= 2 - 1e-9;
  const room = whole ? 1 : 0.05;
  return { whole, min: low - room, max: high + room };
}
const passes = (v, rule) => v >= rule.min - 1e-9 && v <= rule.max + 1e-9;

/* ---------- problem generator ---------- */
const RANGES = {
  week: { min: 1, max: 10, step: 1, div: 10 },      // 0.1% – 1.0%
  month: { min: 3, max: 35, step: 1, div: 10 },     // 0.3% – 3.5%
  quarter: { min: 2, max: 16, step: 1, div: 2 },    // 1.0% – 8.0%
  half: { min: 2, max: 20, step: 1, div: 2 },       // 1.0% – 10.0%
};

function makeProblem(prev) {
  for (let i = 0; i < 25; i++) {
    const period = PERIODS[Math.floor(Math.random() * PERIODS.length)];
    const rg = RANGES[period.key];
    const steps = Math.floor((rg.max - rg.min) / rg.step) + 1;
    const raw = rg.min + Math.floor(Math.random() * steps) * rg.step;
    const pct = raw / rg.div;
    if (prev && prev.periodKey === period.key && prev.pct === pct) continue;
    return { periodKey: period.key, pct };
  }
  return { periodKey: "month", pct: 1.5 };
}

/* ---------- small components ---------- */
function Row({ label, value, note, accent, strong }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 12,
        padding: "10px 0",
        borderBottom: `1px solid ${BORDER}`,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            color: strong ? WHITE : MUTED,
            fontSize: 13,
            fontWeight: strong ? 600 : 400,
            lineHeight: 1.3,
          }}
        >
          {label}
        </div>
        {note ? (
          <div style={{ color: "#6E6E6E", fontSize: 11, marginTop: 3 }}>{note}</div>
        ) : null}
      </div>
      <div
        style={{
          color: accent || WHITE,
          fontSize: strong ? 20 : 16,
          fontWeight: strong ? 700 : 500,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function Steps({ c, period }) {
  const box = {
    background: PANEL2,
    border: `1px solid ${BORDER}`,
    borderRadius: 8,
    padding: 14,
    marginTop: 14,
  };
  const line = {
    color: "#C8C8C8",
    fontSize: 13,
    lineHeight: 1.75,
    fontVariantNumeric: "tabular-nums",
  };
  const num = { color: CYAN, fontWeight: 600 };
  return (
    <div style={box}>
      <div style={{ color: WHITE, fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
        The five steps
      </div>
      <div style={line}>
        1. Multiply by periods per year:{" "}
        <span style={num}>
          {(c.r * 100).toFixed(2)}% × {c.n} = {fmt(c.simplePct)}
        </span>
      </div>
      <div style={line}>
        2. To decimal: <span style={num}>{(c.simplePct / 100).toFixed(4)}</span>
      </div>
      <div style={line}>
        3. Square it:{" "}
        <span style={num}>
          {(c.simplePct / 100).toFixed(4)} × {(c.simplePct / 100).toFixed(4)} ={" "}
          {Math.pow(c.simplePct / 100, 2).toFixed(4)}
        </span>
      </div>
      <div style={line}>
        4. Cut in half: <span style={num}>{fmt(c.kickerPct)}</span>
      </div>
      <div style={line}>
        5. Add back:{" "}
        <span style={num}>
          {fmt(c.simplePct)} + {fmt(c.kickerPct)} = {fmt(c.shortcutPct)}
        </span>
      </div>
      <div style={{ color: "#6E6E6E", fontSize: 11, marginTop: 10, lineHeight: 1.6 }}>
        Exact answer is {fmt(c.exactPct)}. The sharper version of step 4 uses ×
        {period.coef} on the periodic return squared instead of halving, giving{" "}
        {fmt(c.refinedPct)}.
      </div>
    </div>
  );
}

/* ---------- main ---------- */
export default function AnnualizedReturns() {
  const [tab, setTab] = useSaved("tab", "calc");

  /* calculator state */
  const [calcPct, setCalcPct] = useSaved("calcPct", "2");
  const [calcPeriod, setCalcPeriod] = useSaved("calcPeriod", "month");
  const calcRef = useRef(null);

  /* practice state */
  const [problem, setProblem] = useSaved("problem", () => makeProblem(null));
  const [guess, setGuess] = useSaved("guess", "");
  const [result, setResult] = useSaved("result", null);
  const [score, setScore] = useSaved("score", { right: 0, total: 0 });
  const guessRef = useRef(null);

  const flash = (ref) => {
    if (!ref.current) return;
    ref.current.classList.remove("ar-flash");
    void ref.current.offsetWidth;
    ref.current.classList.add("ar-flash");
  };

  const calcVal = parseFloat(calcPct);
  const calcPeriodObj = byKey(calcPeriod);
  const calcValid = Number.isFinite(calcVal);
  const c = calcValid ? compute(calcVal, calcPeriodObj) : null;

  const probPeriod = byKey(problem.periodKey);
  const probCalc = compute(problem.pct, probPeriod);
  const rule = gradeRule(probCalc);

  const checkAnswer = () => {
    const v = parseFloat(guess);
    if (!Number.isFinite(v)) {
      flash(guessRef);
      return;
    }
    const target = probCalc.exactPct;
    const diff = Math.abs(v - target);
    const ok = passes(v, rule);
    setResult({ ok, value: v, diff });
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
  };

  const nextProblem = () => {
    setProblem((p) => makeProblem(p));
    setGuess("");
    setResult(null);
  };

  useEffect(() => {
    if (tab === "practice" && !result && guessRef.current) guessRef.current.focus();
  }, [tab, problem, result]);

  const tabBtn = (key, label) => (
    <button
      key={key}
      onClick={() => setTab(key)}
      style={{
        flex: 1,
        padding: "11px 8px",
        background: tab === key ? CYAN : "transparent",
        color: tab === key ? BG : MUTED,
        border: "none",
        borderRadius: 7,
        fontSize: 14,
        fontWeight: 700,
        cursor: "pointer",
        transition: "background 140ms ease, color 140ms ease",
      }}
    >
      {label}
    </button>
  );

  const periodBtn = (p, active, onClick) => (
    <button
      key={p.key}
      onClick={onClick}
      style={{
        flex: "1 1 0",
        minWidth: 70,
        padding: "9px 4px",
        background: active ? "rgba(4,205,255,0.14)" : PANEL2,
        color: active ? CYAN : MUTED,
        border: `1px solid ${active ? CYAN : BORDER}`,
        borderRadius: 7,
        fontSize: 12.5,
        fontWeight: 600,
        cursor: "pointer",
      }}
    >
      {p.adj}
      <div style={{ fontSize: 10.5, fontWeight: 400, marginTop: 2, opacity: 0.8 }}>
        ×{p.n}
      </div>
    </button>
  );

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: PANEL2,
    border: `1px solid ${BORDER}`,
    borderRadius: 8,
    color: WHITE,
    fontSize: 22,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
    padding: "12px 14px",
    outline: "none",
  };

  return (
    <div
      style={{
        background: BG,
        minHeight: "100vh",
        padding: "20px 16px 40px",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif",
      }}
    >
      <style>{`
        @keyframes arFlash {
          0%   { border-color: ${ORANGE}; box-shadow: 0 0 0 3px rgba(255,138,61,0.28); }
          100% { border-color: ${BORDER}; box-shadow: 0 0 0 0 rgba(255,138,61,0); }
        }
        .ar-flash { animation: arFlash 620ms ease-out; }
        .ar-input:focus { border-color: ${CYAN} !important; }
        @media (prefers-reduced-motion: reduce) {
          .ar-flash { animation: none; border-color: ${ORANGE} !important; }
        }
      `}</style>

      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        {/* header */}
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ color: WHITE, fontSize: 24, fontWeight: 700, letterSpacing: -0.3 }}>
            Annualized Returns
          </div>
          <div style={{ color: MUTED, fontSize: 13, fontWeight: 700, marginTop: 4 }}>
            Mental shortcut, checked against the real math
          </div>
        </div>

        {/* tabs */}
        <div
          style={{
            display: "flex",
            gap: 6,
            background: PANEL,
            border: `1px solid ${BORDER}`,
            borderRadius: 9,
            padding: 5,
            marginBottom: 18,
          }}
        >
          {tabBtn("calc", "Calculator")}
          {tabBtn("practice", "Practice")}
        </div>

        {/* ---------------- CALCULATOR ---------------- */}
        {tab === "calc" && (
          <div>
            <div
              style={{
                background: PANEL,
                border: `1px solid ${BORDER}`,
                borderRadius: 10,
                padding: 16,
              }}
            >
              <div style={{ color: MUTED, fontSize: 12, marginBottom: 8 }}>
                Return for the period
              </div>
              <div style={{ position: "relative", marginBottom: 14 }}>
                <input
                  ref={calcRef}
                  className="ar-input"
                  type="number"
                  step="0.1"
                  value={calcPct}
                  onChange={(e) => setCalcPct(e.target.value)}
                  style={{ ...inputStyle, paddingRight: 40 }}
                />
                <span
                  style={{
                    position: "absolute",
                    right: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: MUTED,
                    fontSize: 18,
                    fontWeight: 600,
                    pointerEvents: "none",
                  }}
                >
                  %
                </span>
              </div>

              <div style={{ color: MUTED, fontSize: 12, marginBottom: 8 }}>
                Length of the period
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {PERIODS.map((p) =>
                  periodBtn(p, calcPeriod === p.key, () => setCalcPeriod(p.key))
                )}
              </div>
            </div>

            {calcValid ? (
              <div
                style={{
                  background: PANEL,
                  border: `1px solid ${BORDER}`,
                  borderRadius: 10,
                  padding: "4px 16px 16px",
                  marginTop: 14,
                }}
              >
                <Row
                  strong
                  label="Exact annualized"
                  note={`(1 + ${(c.r).toFixed(4)}) to the power of ${c.n}, minus 1`}
                  value={fmt(c.exactPct)}
                  accent={CYAN}
                />
                <Row
                  label="Your mental shortcut"
                  note={`off by ${Math.abs(c.shortcutPct - c.exactPct).toFixed(2)} points`}
                  value={fmt(c.shortcutPct)}
                />
                <Row
                  label={`Sharper version (×${c.coef})`}
                  note={`off by ${Math.abs(c.refinedPct - c.exactPct).toFixed(2)} points`}
                  value={fmt(c.refinedPct)}
                />
                <Row
                  label="Simple multiply, no compounding"
                  note={`off by ${Math.abs(c.simplePct - c.exactPct).toFixed(2)} points`}
                  value={fmt(c.simplePct)}
                />
                <Steps c={c} period={calcPeriodObj} />
              </div>
            ) : (
              <div
                style={{
                  color: MUTED,
                  fontSize: 13,
                  textAlign: "center",
                  marginTop: 20,
                  lineHeight: 1.6,
                }}
              >
                Enter a return to see the breakdown.
              </div>
            )}

            <div
              style={{
                color: "#6E6E6E",
                fontSize: 11,
                lineHeight: 1.65,
                marginTop: 16,
                textAlign: "center",
              }}
            >
              Annualizing one period answers "what if this pace repeated all year."
              It is arithmetic, not a forecast.
            </div>
          </div>
        )}

        {/* ---------------- PRACTICE ---------------- */}
        {tab === "practice" && (
          <div>
            <div
              style={{
                background: PANEL,
                border: `1px solid ${BORDER}`,
                borderRadius: 10,
                padding: 18,
              }}
            >
              <div
                style={{
                  color: WHITE,
                  fontSize: 17,
                  fontWeight: 600,
                  lineHeight: 1.5,
                  marginBottom: 16,
                }}
              >
                A position returns{" "}
                <span style={{ color: CYAN, fontWeight: 700 }}>
                  {problem.pct}%
                </span>{" "}
                in {probPeriod.noun}. Annualize it.
                <div style={{ color: MUTED, fontSize: 13, fontWeight: 400, marginTop: 4 }}>
                  {rule.whole
                    ? "A whole number is close enough."
                    : "Small one: answer to one decimal place."}
                </div>
              </div>

              <div style={{ position: "relative", marginBottom: 12 }}>
                <input
                  ref={guessRef}
                  className="ar-input"
                  type="number"
                  step="0.1"
                  placeholder="Your answer"
                  value={guess}
                  disabled={!!result}
                  onChange={(e) => setGuess(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") result ? nextProblem() : checkAnswer();
                  }}
                  style={{
                    ...inputStyle,
                    paddingRight: 40,
                    opacity: result ? 0.55 : 1,
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    right: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: MUTED,
                    fontSize: 18,
                    fontWeight: 600,
                    pointerEvents: "none",
                  }}
                >
                  %
                </span>
              </div>

              {!result ? (
                <button
                  onClick={checkAnswer}
                  style={{
                    width: "100%",
                    padding: "13px",
                    background: CYAN,
                    color: BG,
                    border: "none",
                    borderRadius: 8,
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Check answer
                </button>
              ) : (
                <button
                  onClick={nextProblem}
                  style={{
                    width: "100%",
                    padding: "13px",
                    background: "transparent",
                    color: CYAN,
                    border: `1px solid ${CYAN}`,
                    borderRadius: 8,
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  New problem
                </button>
              )}
            </div>

            {result && (
              <div
                style={{
                  background: PANEL,
                  border: `1px solid ${result.ok ? GREEN : RED}`,
                  borderRadius: 10,
                  padding: 16,
                  marginTop: 14,
                }}
              >
                <div
                  style={{
                    color: result.ok ? GREEN : RED,
                    fontSize: 16,
                    fontWeight: 700,
                    marginBottom: 4,
                  }}
                >
                  {result.ok ? "Correct" : "Not quite"}
                </div>
                <div style={{ color: "#C8C8C8", fontSize: 13, lineHeight: 1.6 }}>
                  You said {fmt(result.value)}. Exact answer is{" "}
                  <span style={{ color: WHITE, fontWeight: 600 }}>
                    {fmt(probCalc.exactPct)}
                  </span>
                  , a gap of {result.diff.toFixed(2)} points. Accepted: {fmt(rule.min)} to{" "}
                  {fmt(rule.max)}.
                </div>
                <Steps c={probCalc} period={probPeriod} />
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginTop: 16,
                padding: "12px 16px",
                background: PANEL,
                border: `1px solid ${BORDER}`,
                borderRadius: 10,
              }}
            >
              <div style={{ color: MUTED, fontSize: 12 }}>
                {rule.whole
                  ? "Shortcut or exact answer, give or take 1 point"
                  : "Shortcut or exact answer, to one decimal"}
              </div>
              <div
                style={{
                  color: WHITE,
                  fontSize: 15,
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                  whiteSpace: "nowrap",
                }}
              >
                {score.right} / {score.total}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
