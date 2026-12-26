import React, { useState } from "react";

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

export default function OddsCalculator() {
  const [tab, setTab] = useSaved("tab", "convert"); // "convert" | "compare" | "ev"

  // Bet A
  const [modeA, setModeA] = useSaved("modeA", "prob");
  const [probA, setProbA] = useSaved("probA", "60");
  const [signA, setSignA] = useSaved("signA", "-");
  const [magA, setMagA] = useSaved("magA", "150");
  const [wagerA, setWagerA] = useSaved("wagerA", "100");

  // Bet B
  const [modeB, setModeB] = useSaved("modeB", "prob");
  const [probB, setProbB] = useSaved("probB", "45");
  const [signB, setSignB] = useSaved("signB", "+");
  const [magB, setMagB] = useSaved("magB", "120");
  const [wagerB, setWagerB] = useSaved("wagerB", "100");

  // EV calculator (your estimate vs the price offered)
  const [evProb, setEvProb] = useSaved("evProb", "55");
  const [evSign, setEvSign] = useSaved("evSign", "+");
  const [evMag, setEvMag] = useSaved("evMag", "120");
  const [evWager, setEvWager] = useSaved("evWager", "100");

  // ---------- math ----------
  const fairOddsFromP = (p) => {
    if (Math.abs(p - 0.5) < 1e-9) return -100;
    return p > 0.5 ? -(p / (1 - p)) * 100 : ((1 - p) / p) * 100;
  };
  const impliedPFromOdds = (O) => {
    if (O <= -100) return -O / (-O + 100);
    if (O >= 100) return 100 / (O + 100);
    return null;
  };

  const computeBet = (mode, prob, sign, mag, wager) => {
    let p = null;
    let oddsForDisplay = null;
    let oddsInvalid = false;
    if (mode === "prob") {
      const pn = parseFloat(prob);
      if (!isNaN(pn) && pn > 0 && pn < 100) {
        p = pn / 100;
        oddsForDisplay = fairOddsFromP(p);
      }
    } else {
      const m = parseFloat(mag);
      if (!isNaN(m) && m > 0) {
        if (m < 100) oddsInvalid = true;
        else {
          const O = sign === "-" ? -m : m;
          p = impliedPFromOdds(O);
          oddsForDisplay = O;
        }
      }
    }
    const valid = p !== null && p > 0 && p < 1;
    const w = Math.max(parseFloat(wager) || 0, 0);
    const isEven = valid && Math.abs(p - 0.5) < 1e-9;
    const isFav = valid && p > 0.5;
    const profitMultiple = valid ? (1 - p) / p : null;
    const profitPercent = profitMultiple !== null ? profitMultiple * 100 : null;
    const profitDollar = profitMultiple !== null ? w * profitMultiple : null;
    const totalPayout = profitDollar !== null ? w + profitDollar : null;
    const accent = valid ? "#3FB950" : "#7D8590";
    const sideLabel = !valid
      ? "—"
      : isEven
      ? "Even money"
      : isFav
      ? "Favorite"
      : "Underdog";
    return {
      p, valid, w, oddsForDisplay, oddsInvalid, isEven, isFav,
      profitMultiple, profitPercent, profitDollar, totalPayout, accent, sideLabel,
    };
  };

  const A = computeBet(modeA, probA, signA, magA, wagerA);
  const B = computeBet(modeB, probB, signB, magB, wagerB);

  // ---------- formatters ----------
  const fmtOdds = (o) => {
    if (o === null || o === undefined) return "—";
    const r = Math.round(o);
    return (r > 0 ? "+" : "−") + Math.abs(r).toLocaleString("en-US");
  };
  const fmtProb = (v) => {
    if (v === null || v === undefined) return "—";
    const r = Math.round(v * 10) / 10;
    return (Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)) + "%";
  };
  const fmtMult = (m) => (m === null ? "—" : m.toFixed(2) + "×");
  const fmtPct = (v) => (v === null ? "—" : v.toFixed(v < 100 ? 1 : 0) + "%");
  const fmtMoney = (v) =>
    v === null ? "—" : v.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const fmtMoneyCompact = (v) =>
    v === null || isNaN(v)
      ? "—"
      : v % 1 === 0
      ? "$" + v.toLocaleString("en-US")
      : v.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const fmtPts = (v) => (v === null ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1) + " pts");
  const fmtSignedPct = (v) => (v === null ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1) + "%");

  // ---------- expected value ----------
  const computeEV = () => {
    const pn = parseFloat(evProb);
    const pValid = !isNaN(pn) && pn > 0 && pn < 100;
    const p = pValid ? pn / 100 : null;
    const m = parseFloat(evMag);
    const oddsInvalid = !isNaN(m) && m > 0 && m < 100;
    const oddsValid = !isNaN(m) && m >= 100;
    const O = oddsValid ? (evSign === "-" ? -m : m) : null;
    const w = Math.max(parseFloat(evWager) || 0, 0);
    if (!pValid || !oddsValid) {
      return { valid: false, oddsInvalid, w, p };
    }
    const b = O > 0 ? O / 100 : 100 / Math.abs(O); // profit per $1
    const d = b + 1; // decimal odds
    const pImpl = 1 / d; // book's implied probability
    const evDollar = w * (p * d - 1); // expected profit per bet
    const evPct = (p * d - 1) * 100; // expected ROI
    const edge = (p - pImpl) * 100; // percentage points
    const breakeven = pImpl * 100; // win-rate you need to break even
    const profitIfWin = w * b;
    const fairOdds = fairOddsFromP(p);
    return {
      valid: true, oddsInvalid: false, w, p, O, b, d, pImpl,
      evDollar, evPct, edge, breakeven, profitIfWin, fairOdds,
    };
  };
  const EV = computeEV();
  const evAccent = !EV.valid ? "#7D8590" : EV.evDollar > 1e-9 ? "#3FB950" : EV.evDollar < -1e-9 ? "#F85149" : "#9AA4AE";
  const evVerdict = !EV.valid ? "—" : EV.evDollar > 1e-9 ? "Positive EV" : EV.evDollar < -1e-9 ? "Negative EV" : "Break-even";

  // bundle each bet's state + setters + computed result
  const betA = {
    label: "Bet A", mode: modeA, setMode: setModeA, prob: probA, setProb: setProbA,
    sign: signA, setSign: setSignA, mag: magA, setMag: setMagA, wager: wagerA, setWager: setWagerA, comp: A,
  };
  const betB = {
    label: "Bet B", mode: modeB, setMode: setModeB, prob: probB, setProb: setProbB,
    sign: signB, setSign: setSignB, mag: magB, setMag: setMagB, wager: wagerB, setWager: setWagerB, comp: B,
  };

  const seedAndSwitch = (target, b) => {
    if (target === b.mode) return;
    if (b.comp.valid) {
      if (target === "odds") {
        const o = fairOddsFromP(b.comp.p);
        b.setSign(o < 0 ? "-" : "+");
        b.setMag(String(Math.round(Math.abs(o))));
      } else {
        b.setProb(String(Math.round(b.comp.p * 10000) / 100));
      }
    }
    b.setMode(target);
  };

  // Shrinks a number just enough to stay inside its box on narrow phones
  const fit = (text, max, vw, px) =>
    `min(${max}px, ${vw / String(text).length}vw, ${px / String(text).length}px)`;

  // ---------- styles ----------
  const inputStyle = {
    width: "100%", background: "#0D1117", border: "1px solid #283039", borderRadius: 10,
    color: "#ECEFF2", fontSize: 18, fontVariantNumeric: "tabular-nums",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    padding: "12px 40px 12px 14px", outline: "none", boxSizing: "border-box",
  };
  const fieldLabel = {
    fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase",
    color: "#7D8590", marginBottom: 6, display: "block",
  };
  const metricCard = { background: "#0D1117", border: "1px solid #232B33", borderRadius: 12, padding: "14px 16px" };
  const metricLabel = { fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#7D8590", marginBottom: 6 };
  const metricValue = {
    fontSize: 22, fontWeight: 600, color: "#ECEFF2", fontVariantNumeric: "tabular-nums",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  };
  const segBtn = (active, activeColor) => ({
    flex: 1, padding: "10px 0", borderRadius: 9, border: "none", cursor: "pointer",
    fontSize: 14, fontWeight: 600, fontFamily: "inherit",
    background: active ? activeColor : "transparent", color: active ? "#0A0D11" : "#9AA4AE",
    transition: "background 140ms ease, color 140ms ease",
  });
  const segBtnV = (active) => ({
    width: "100%", padding: "9px 0", borderRadius: 7, border: "none", cursor: "pointer",
    fontSize: 13, fontWeight: 600, fontFamily: "inherit",
    background: active ? "#3FB950" : "transparent", color: active ? "#0A0D11" : "#9AA4AE",
    transition: "background 140ms ease, color 140ms ease",
  });

  // ---------- reusable input block for one bet ----------
  const renderInputs = (b, showSlider) => {
    const sliderPct = Math.min(Math.max(parseFloat(b.prob) || 0, 0), 100);
    const sliderBg = `linear-gradient(to right, ${b.comp.accent} 0%, ${b.comp.accent} ${sliderPct}%, #283039 ${sliderPct}%, #283039 100%)`;
    return (
      <div style={{ "--accent": b.comp.accent }}>
        {/* Start-from toggle */}
        <span style={fieldLabel}>Start from</span>
        <div style={{ display: "flex", gap: 6, background: "#0D1117", border: "1px solid #232B33", borderRadius: 12, padding: 4, marginBottom: 16 }}>
          <button onClick={() => seedAndSwitch("prob", b)} style={segBtn(b.mode === "prob", "#ECEFF2")}>Probability</button>
          <button onClick={() => seedAndSwitch("odds", b)} style={segBtn(b.mode === "odds", "#ECEFF2")}>Odds</button>
        </div>

        {b.mode === "prob" && (
          <>
            <label style={fieldLabel}>Win probability</label>
            <div style={{ position: "relative", marginBottom: showSlider ? 14 : 16 }}>
              <input className="odds-input" style={inputStyle} type="number" inputMode="decimal" min="0" max="100" step="0.5" value={b.prob} onChange={(e) => b.setProb(e.target.value)} />
              <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", color: "#7D8590", fontSize: 16 }}>%</span>
            </div>
            {showSlider && (
              <input className="odds-slider" style={{ background: sliderBg, marginBottom: 18 }} type="range" min="0" max="100" step="0.5" value={sliderPct} onChange={(e) => b.setProb(e.target.value)} />
            )}
          </>
        )}

        {b.mode === "odds" && (
          <>
            <label style={fieldLabel}>American odds</label>
            <div style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "stretch" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, background: "#0D1117", border: "1px solid #232B33", borderRadius: 10, padding: 4, width: 92 }}>
                <button onClick={() => b.setSign("-")} style={segBtnV(b.sign === "-")}>− Fav</button>
                <button onClick={() => b.setSign("+")} style={segBtnV(b.sign === "+")}>+ Dog</button>
              </div>
              <input className="odds-input" style={{ ...inputStyle, flex: 1, padding: "12px 14px", textAlign: "center", fontSize: 28, fontWeight: 600 }} type="number" inputMode="numeric" min="100" step="5" value={b.mag} onChange={(e) => b.setMag(e.target.value)} />
            </div>
            <div style={{ fontSize: 12, color: b.comp.oddsInvalid ? "#3FB950" : "#6B747D", marginBottom: 16, lineHeight: 1.4 }}>
              {b.comp.oddsInvalid ? "American odds are 100 or higher in size (e.g. −150, +200)." : "− Fav for favorites (−150), + Dog for underdogs (+150)."}
            </div>
          </>
        )}

        {/* Wager */}
        <label style={fieldLabel}>Wager</label>
        <div style={{ position: "relative", marginBottom: 4 }}>
          <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#7D8590", fontSize: 16 }}>$</span>
          <input className="odds-input" style={{ ...inputStyle, padding: "12px 14px 12px 30px" }} type="number" inputMode="decimal" min="0" step="1" value={b.wager} onChange={(e) => b.setWager(e.target.value)} />
        </div>
      </div>
    );
  };

  // ---------- single-bet hero + metrics ----------
  const renderSingleResult = (b) => {
    const c = b.comp;
    const heroLabel = b.mode === "prob" ? "American odds" : "Win probability";
    const heroValue = b.mode === "prob" ? fmtOdds(c.oddsForDisplay) : c.valid ? fmtProb(c.p * 100) : "—";
    const counterpart = !c.valid ? "" : b.mode === "prob" ? "implied " + fmtProb(c.p * 100) : "from " + fmtOdds(c.oddsForDisplay);
    return (
      <>
        <div style={{ background: "#0D1117", border: "1px solid #232B33", borderRadius: 14, padding: "20px 16px", textAlign: "center", margin: "18px 0 14px" }}>
          <div style={metricLabel}>{heroLabel}</div>
          <div className="hero-odds" style={{ fontSize: fit(heroValue, 52, 110, 580), fontWeight: 700, lineHeight: 1, color: c.accent, fontVariantNumeric: "tabular-nums", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", margin: "6px 0 10px" }}>{heroValue}</div>
          <div style={{ fontSize: 13, color: "#9AA4AE" }}>
            <span style={{ color: c.accent, fontWeight: 600 }}>{c.sideLabel}</span>
            {c.valid && <span style={{ color: "#7D8590" }}>{"  ·  " + counterpart}</span>}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 10 }}>
          <div style={metricCard}><div style={metricLabel}>Profit multiple</div><div style={{ ...metricValue, fontSize: fit(fmtMult(c.profitMultiple), 22, 40, 255) }}>{fmtMult(c.profitMultiple)}</div></div>
          <div style={metricCard}><div style={metricLabel}>Profit percent</div><div style={{ ...metricValue, fontSize: fit(fmtPct(c.profitPercent), 22, 40, 255) }}>{fmtPct(c.profitPercent)}</div></div>
          <div style={metricCard}><div style={metricLabel}>Profit on {fmtMoneyCompact(c.w)}</div><div style={{ ...metricValue, fontSize: fit(fmtMoney(c.profitDollar), 22, 40, 255), color: c.accent }}>{fmtMoney(c.profitDollar)}</div></div>
          <div style={metricCard}><div style={metricLabel}>Total payout</div><div style={{ ...metricValue, fontSize: fit(fmtMoney(c.totalPayout), 22, 40, 255) }}>{fmtMoney(c.totalPayout)}</div></div>
        </div>
      </>
    );
  };

  // ---------- comparison table ----------
  const rows = [
    { label: "Wager", a: fmtMoneyCompact(A.w), b: fmtMoneyCompact(B.w) },
    { label: "Win probability", a: A.valid ? fmtProb(A.p * 100) : "—", b: B.valid ? fmtProb(B.p * 100) : "—" },
    { label: "American odds", a: fmtOdds(A.oddsForDisplay), b: fmtOdds(B.oddsForDisplay), green: true },
    { label: "Profit multiple", a: fmtMult(A.profitMultiple), b: fmtMult(B.profitMultiple) },
    { label: "Profit percent", a: fmtPct(A.profitPercent), b: fmtPct(B.profitPercent) },
    { label: "Profit ($)", a: fmtMoney(A.profitDollar), b: fmtMoney(B.profitDollar), green: true },
    { label: "Total payout", a: fmtMoney(A.totalPayout), b: fmtMoney(B.totalPayout) },
  ];
  const gridCols = "minmax(0, 1.15fr) minmax(0, 1fr) minmax(0, 1fr)";
  const th = { padding: "11px 8px", fontSize: 13, fontWeight: 700, color: "#ECEFF2", textAlign: "right" };
  const tdLabel = { padding: "10px 12px", fontSize: 12, color: "#7D8590", textAlign: "left", alignSelf: "center" };
  const td = { padding: "10px 8px", fontSize: 14, fontWeight: 600, textAlign: "right", fontVariantNumeric: "tabular-nums", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" };

  const renderTable = () => (
    <div style={{ border: "1px solid #232B33", borderRadius: 14, overflow: "hidden", marginTop: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: gridCols, background: "#0D1117", borderBottom: "1px solid #232B33" }}>
        <div style={{ ...tdLabel, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em" }}>Metric</div>
        <div style={th}>Bet A</div>
        <div style={th}>Bet B</div>
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: gridCols, borderBottom: i < rows.length - 1 ? "1px solid #1B222A" : "none", background: i % 2 ? "#10151B" : "transparent" }}>
          <div style={tdLabel}>{r.label}</div>
          <div style={{ ...td, color: r.green ? A.accent : "#ECEFF2", fontSize: fit(r.a, 14, 32, 175) }}>{r.a}</div>
          <div style={{ ...td, color: r.green ? B.accent : "#ECEFF2", fontSize: fit(r.b, 14, 32, 175) }}>{r.b}</div>
        </div>
      ))}
    </div>
  );

  const comparePanel = (b) => (
    <div style={{ border: "1px solid #232B33", borderRadius: 14, padding: 16, marginBottom: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: b.comp.accent, letterSpacing: "0.04em", marginBottom: 12 }}>{b.label}</div>
      {renderInputs(b, false)}
    </div>
  );

  // ---------- expected value tab ----------
  const renderEV = () => {
    const evPctVal = Math.min(Math.max(parseFloat(evProb) || 0, 0), 100);
    const evSliderBg = `linear-gradient(to right, ${evAccent} 0%, ${evAccent} ${evPctVal}%, #283039 ${evPctVal}%, #283039 100%)`;
    const edgePositive = EV.valid && EV.edge >= 0;
    return (
      <div style={{ "--accent": evAccent }}>
        {/* Your win probability */}
        <label style={fieldLabel}>Your win probability</label>
        <div style={{ position: "relative", marginBottom: 14 }}>
          <input className="odds-input" style={inputStyle} type="number" inputMode="decimal" min="0" max="100" step="0.5" value={evProb} onChange={(e) => setEvProb(e.target.value)} />
          <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", color: "#7D8590", fontSize: 16 }}>%</span>
        </div>
        <input className="odds-slider" style={{ background: evSliderBg, marginBottom: 8 }} type="range" min="0" max="100" step="0.5" value={evPctVal} onChange={(e) => setEvProb(e.target.value)} />
        <div style={{ fontSize: 12, color: "#6B747D", marginBottom: 18, lineHeight: 1.4 }}>
          Your honest estimate of the real chance this bet wins.
        </div>

        {/* Odds offered */}
        <label style={fieldLabel}>Odds offered</label>
        <div style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "stretch" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, background: "#0D1117", border: "1px solid #232B33", borderRadius: 10, padding: 4, width: 92 }}>
            <button onClick={() => setEvSign("-")} style={segBtnV(evSign === "-")}>− Fav</button>
            <button onClick={() => setEvSign("+")} style={segBtnV(evSign === "+")}>+ Dog</button>
          </div>
          <input className="odds-input" style={{ ...inputStyle, flex: 1, padding: "12px 14px", textAlign: "center", fontSize: 28, fontWeight: 600 }} type="number" inputMode="numeric" min="100" step="5" value={evMag} onChange={(e) => setEvMag(e.target.value)} />
        </div>
        <div style={{ fontSize: 12, color: EV.oddsInvalid ? "#F85149" : "#6B747D", marginBottom: 18, lineHeight: 1.4 }}>
          {EV.oddsInvalid ? "American odds are 100 or higher in size (e.g. −150, +200)." : "The price the sportsbook is actually giving you."}
        </div>

        {/* Stake */}
        <label style={fieldLabel}>Stake</label>
        <div style={{ position: "relative", marginBottom: 4 }}>
          <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#7D8590", fontSize: 16 }}>$</span>
          <input className="odds-input" style={{ ...inputStyle, padding: "12px 14px 12px 30px" }} type="number" inputMode="decimal" min="0" step="1" value={evWager} onChange={(e) => setEvWager(e.target.value)} />
        </div>

        {/* Hero: EV */}
        <div style={{ background: "#0D1117", border: "1px solid #232B33", borderRadius: 14, padding: "20px 16px", textAlign: "center", margin: "18px 0 14px" }}>
          <div style={metricLabel}>Expected value</div>
          <div className="hero-odds" style={{ fontSize: fit(EV.valid ? fmtMoney(EV.evDollar) : "—", 48, 110, 580), fontWeight: 700, lineHeight: 1, color: evAccent, fontVariantNumeric: "tabular-nums", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", margin: "6px 0 10px" }}>
            {EV.valid ? fmtMoney(EV.evDollar) : "—"}
          </div>
          <div style={{ fontSize: 13, color: "#9AA4AE" }}>
            <span style={{ color: evAccent, fontWeight: 600 }}>{evVerdict}</span>
            {EV.valid && <span style={{ color: "#7D8590" }}>{"  ·  " + fmtSignedPct(EV.evPct) + " per bet"}</span>}
          </div>
        </div>

        {/* Metrics */}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 10 }}>
          <div style={metricCard}>
            <div style={metricLabel}>Your edge</div>
            <div style={{ ...metricValue, color: !EV.valid ? "#ECEFF2" : edgePositive ? "#3FB950" : "#F85149" }}>{EV.valid ? fmtPts(EV.edge) : "—"}</div>
          </div>
          <div style={metricCard}>
            <div style={metricLabel}>Break-even win rate</div>
            <div style={{ ...metricValue, fontSize: fit(EV.valid ? fmtProb(EV.breakeven) : "—", 22, 40, 255) }}>{EV.valid ? fmtProb(EV.breakeven) : "—"}</div>
          </div>
          <div style={metricCard}>
            <div style={metricLabel}>Profit if it wins</div>
            <div style={{ ...metricValue, fontSize: fit(EV.valid ? fmtMoney(EV.profitIfWin) : "—", 22, 40, 255) }}>{EV.valid ? fmtMoney(EV.profitIfWin) : "—"}</div>
          </div>
          <div style={metricCard}>
            <div style={metricLabel}>Fair odds (your line)</div>
            <div style={{ ...metricValue, fontSize: fit(EV.valid ? fmtOdds(EV.fairOdds) : "—", 22, 40, 255) }}>{EV.valid ? fmtOdds(EV.fairOdds) : "—"}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0A0D11", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: 16, fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" }}>
      <style>{`
        .odds-slider { -webkit-appearance: none; appearance: none; width: 100%; margin: 0; height: 6px; border-radius: 999px; outline: none; cursor: pointer; }
        .odds-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 22px; height: 22px; border-radius: 50%; background: var(--accent); border: 3px solid #0A0D11; box-shadow: 0 0 0 1px rgba(255,255,255,0.08); cursor: pointer; }
        .odds-slider::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; background: var(--accent); border: 3px solid #0A0D11; cursor: pointer; }
        .odds-input:focus { border-color: var(--accent) !important; }
        .hero-odds { transition: color 160ms ease; }
      `}</style>

      <div style={{ width: "100%", maxWidth: 440, background: "#13181E", border: "1px solid #232B33", borderRadius: 18, padding: 22, boxShadow: "0 24px 60px rgba(0,0,0,0.45)" }}>
        {/* Header */}
        <div style={{ marginBottom: 16, textAlign: "center" }}>
          <div style={{ fontSize: 26, fontWeight: 800, color: "#ECEFF2", letterSpacing: "-0.01em" }}>Bet Calculator</div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 6, background: "#0D1117", border: "1px solid #232B33", borderRadius: 12, padding: 4, marginBottom: 18 }}>
          <button onClick={() => setTab("convert")} style={segBtn(tab === "convert", "#ECEFF2")}>Convert</button>
          <button onClick={() => setTab("compare")} style={segBtn(tab === "compare", "#ECEFF2")}>Compare</button>
          <button onClick={() => setTab("ev")} style={segBtn(tab === "ev", "#ECEFF2")}>EV</button>
        </div>

        {tab === "convert" && (
          <>
            {renderInputs(betA, true)}
            {renderSingleResult(betA)}
          </>
        )}

        {tab === "compare" && (
          <>
            {comparePanel(betA)}
            {comparePanel(betB)}
            {renderTable()}
          </>
        )}

        {tab === "ev" && renderEV()}

        {/* Honesty note */}
        <div style={{ marginTop: 16, fontSize: 12, lineHeight: 1.5, color: "#6B747D", borderTop: "1px solid #1F262D", paddingTop: 12 }}>
          {tab === "ev" ? (
            <>
              Expected value is your <strong style={{ color: "#8A929B" }}>average profit per bet</strong> if you made this same bet many times. Positive means the math favors you long-run — a single bet can still lose.
            </>
          ) : (
            <>
              Odds shown for a probability you enter are <strong style={{ color: "#8A929B" }}>fair, no-vig odds</strong> — the break-even line. Real sportsbook prices are shifted past this to build in their margin.
            </>
          )}
        </div>
      </div>
    </div>
  );
}
