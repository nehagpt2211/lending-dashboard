const { useEffect, useMemo, useState } = React;
const M = window.LendingMetrics;

// Funnel stages requested for this dashboard, in order.
const FUNNEL_STEPS = [
  { id: "impressions", label: "Impressions", kind: "count", key: "impressions", help: "Times an offer or ad was shown." },
  { id: "clicks", label: "Clicks", kind: "count", key: "clicks", help: "CTR", rateKey: "ctr" },
  { id: "apps", label: "Apps", kind: "count", key: "applicationsStarted", help: "Applications started. Application rate", rateKey: "applicationRate" },
  { id: "offerRate", label: "Offer rate", kind: "rate", rateKey: "offerRate", help: "Offers made / applications completed." },
  { id: "takeRate", label: "Take rate", kind: "rate", rateKey: "takeRate", help: "Offers accepted / offers made." },
  { id: "issuances", label: "Issuances", kind: "count", key: "loansIssued", help: "Issuance rate", rateKey: "issuanceRate" },
];

const TREND_OPTIONS = [
  { key: "impressions", label: "Impressions", kind: "count" },
  { key: "clicks", label: "Clicks", kind: "count" },
  { key: "applicationsStarted", label: "Apps started", kind: "count" },
  { key: "loansIssued", label: "Loans issued", kind: "count" },
  { key: "ctr", label: "CTR", kind: "rate" },
  { key: "applicationRate", label: "Application rate", kind: "rate" },
  { key: "rr", label: "Response rate", kind: "rate" },
  { key: "offerRate", label: "Offer rate", kind: "rate" },
  { key: "takeRate", label: "Take rate", kind: "rate" },
  { key: "issuanceRate", label: "Issuance rate", kind: "rate" },
  { key: "cr", label: "CR", kind: "rate" },
];

const SERIES_COLORS = {
  impressions: "#3d7ea6",
  clicks: "#1f6feb",
  applicationsStarted: "#8a5a00",
  loansIssued: "#0f7a4a",
  ctr: "#c05621",
  applicationRate: "#b45309",
  rr: "#5b4b8a",
  offerRate: "#0f766e",
  takeRate: "#1d4ed8",
  issuanceRate: "#166534",
  cr: "#9b2c6f",
};

function isRateKey(key) {
  const option = TREND_OPTIONS.find((item) => item.key === key);
  return option && option.kind === "rate";
}

function KpiCard({ label, value, help }) {
  return (
    <article className="card kpi-card">
      <h2>{label}</h2>
      <p className="kpi-value">{value}</p>
      <p className="kpi-help">{help}</p>
    </article>
  );
}

function FunnelView({ totals, rates }) {
  // Count stages share one scale so the bars stay comparable.
  const countMax = Math.max(
    1,
    totals.impressions,
    totals.clicks,
    totals.applicationsStarted,
    totals.loansIssued
  );

  return (
    <div className="funnel">
      {FUNNEL_STEPS.map((step) => {
        const isRate = step.kind === "rate";
        const display = isRate ? M.formatPct(rates[step.rateKey]) : M.formatCount(totals[step.key]);
        const width = isRate
          ? Math.max(rates[step.rateKey] ? 2 : 0, (rates[step.rateKey] || 0) * 100)
          : Math.max(totals[step.key] > 0 ? 2 : 0, (totals[step.key] / countMax) * 100);
        const detail = step.rateKey && !isRate
          ? step.help + " = " + M.formatPct(rates[step.rateKey])
          : step.help;

        return (
          <div key={step.id}>
            <div className="funnel-row">
              <div className="funnel-label">{step.label}</div>
              <div className="funnel-track">
                <div className={"funnel-fill" + (isRate ? " is-rate" : "")} style={{ width: width + "%" }} />
              </div>
              <div className="funnel-count">{display}</div>
            </div>
            <p className="funnel-rate">{detail}</p>
          </div>
        );
      })}
    </div>
  );
}

function formatRateTick(value) {
  return M.formatPct(value, value > 0 && value < 0.05 ? 2 : 1);
}

function TrendChart({ daily, selectedKeys }) {
  const width = 720;
  const height = 280;
  const countKeys = selectedKeys.filter((key) => !isRateKey(key));
  const rateKeys = selectedKeys.filter(isRateKey);
  const dualAxis = countKeys.length > 0 && rateKeys.length > 0;
  const pad = { top: 16, right: dualAxis ? 52 : 28, bottom: 40, left: 56 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  if (!daily.length || !selectedKeys.length) {
    return <p className="lead">Select at least one metric to draw the trend.</p>;
  }

  // Counts and rates use separate scales so mixed series stay readable.
  const countMax = Math.max(1, ...daily.flatMap((day) => countKeys.map((key) => day[key] || 0))) * 1.08;
  const rateMax = Math.max(
    0.0001,
    ...daily.flatMap((day) => rateKeys.map((key) => day[key] || 0))
  ) * 1.15;

  const xFor = (index) =>
    pad.left + (daily.length === 1 ? innerW / 2 : (index / (daily.length - 1)) * innerW);
  const yForCount = (value) => pad.top + innerH - (value / countMax) * innerH;
  const yForRate = (value) => pad.top + innerH - (value / rateMax) * innerH;

  const ticks = 4;
  const leftMax = countKeys.length ? countMax : rateMax;
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => (leftMax * i) / ticks);
  const rateTicks = Array.from({ length: ticks + 1 }, (_, i) => (rateMax * i) / ticks);

  return (
    <div className="chart-wrap">
      <svg viewBox={"0 0 " + width + " " + height} role="img" aria-label="Daily trend chart">
        {yTicks.map((tick) => {
          const y = pad.top + innerH - (tick / leftMax) * innerH;
          return (
            <g key={"left-" + tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#e4eaf1" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="#7a8694" fontSize="11">
                {countKeys.length ? M.formatCount(tick) : formatRateTick(tick)}
              </text>
            </g>
          );
        })}
        {dualAxis &&
          rateTicks.map((tick) => {
            const y = yForRate(tick);
            return (
              <text
                key={"right-" + tick}
                x={width - pad.right + 8}
                y={y + 4}
                textAnchor="start"
                fill="#7a8694"
                fontSize="11"
              >
                {formatRateTick(tick)}
              </text>
            );
          })}
        {daily.map((day, index) => {
          const show = daily.length <= 10 || index === 0 || index === daily.length - 1 || index % Math.ceil(daily.length / 8) === 0;
          if (!show) return null;
          return (
            <text key={day.date} x={xFor(index)} y={height - 12} textAnchor="middle" fill="#7a8694" fontSize="11">
              {day.date.slice(5)}
            </text>
          );
        })}
        {selectedKeys.map((key) => {
          const isRate = isRateKey(key);
          const d = daily
            .map((day, index) => {
              const y = isRate ? yForRate(day[key] || 0) : yForCount(day[key] || 0);
              return (index === 0 ? "M" : "L") + " " + xFor(index) + " " + y;
            })
            .join(" ");
          return <path key={key} d={d} fill="none" stroke={SERIES_COLORS[key]} strokeWidth="2.2" />;
        })}
      </svg>
      <ul className="chart-legend">
        {selectedKeys.map((key) => (
          <li key={key}>
            <span className="legend-swatch" style={{ background: SERIES_COLORS[key] }} />
            {TREND_OPTIONS.find((option) => option.key === key).label}
          </li>
        ))}
      </ul>
      <p className="lead">
        {dualAxis
          ? "Count metrics use the left axis. Rates use the right axis."
          : rateKeys.length
            ? "Rate metrics are shown as daily percentages."
            : "Counts are daily totals for the current filters."}
      </p>
    </div>
  );
}

const BREAKDOWN_METRICS = [
  { key: "impressions", label: "Impressions", kind: "count" },
  { key: "clicks", label: "Clicks", kind: "count" },
  { key: "applicationsStarted", label: "Apps", kind: "count" },
  { key: "loansIssued", label: "Issuances", kind: "count" },
  { key: "rr", label: "Response rate", kind: "rate", digits: 2 },
  { key: "offerRate", label: "Offer rate", kind: "rate", digits: 1 },
  { key: "takeRate", label: "Take rate", kind: "rate", digits: 1 },
  { key: "issuanceRate", label: "Issuance", kind: "rate", digits: 1 },
  { key: "cr", label: "CR", kind: "rate", digits: 2 },
];

const SEGMENT_COLORS = {
  "Mass market": "#0f5c6b",
  "Near-prime": "#3d7ea6",
  Prime: "#1f7a4d",
};

const CHANNEL_COLORS = {
  "Paid search": "#0f5c6b",
  "Paid social": "#3d7ea6",
  "Organic search": "#1f6feb",
  Email: "#8a5a00",
  Partner: "#1f7a4d",
};

function metricNumber(row, metric) {
  const value = row[metric.key];
  return value == null ? 0 : value;
}

function metricLabel(row, metric) {
  return metric.kind === "rate"
    ? M.formatPct(row[metric.key], metric.digits)
    : M.formatCount(row[metric.key]);
}

function GroupedBarChart({ title, groups, metric, colorFor }) {
  const max = Math.max(
    0.0001,
    ...groups.flatMap((group) => group.items.map((item) => metricNumber(item.row, metric)))
  );

  return (
    <div className="breakdown-chart">
      <h3>{title}</h3>
      {groups.map((group) => (
        <div className="breakdown-group" key={group.name}>
          <div className="breakdown-group-name">{group.name}</div>
          {group.items.map((item) => {
            const width = Math.max(metricNumber(item.row, metric) > 0 ? 2 : 0, (metricNumber(item.row, metric) / max) * 100);
            return (
              <div className="bar-row" key={item.name}>
                <span className="bar-name">{item.name}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: width + "%", background: colorFor(item.name) }}
                  />
                </div>
                <span className="bar-value">{metricLabel(item.row, metric)}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function BreakdownCharts({ pairs, metricKey, onMetricChange }) {
  const metric = BREAKDOWN_METRICS.find((item) => item.key === metricKey) || BREAKDOWN_METRICS[0];
  const channels = [...new Set(pairs.map((row) => row.channel))];
  const segments = [...new Set(pairs.map((row) => row.segment))];

  const byChannel = channels.map((channel) => ({
    name: channel,
    items: pairs
      .filter((row) => row.channel === channel)
      .map((row) => ({ name: row.segment, row })),
  }));

  const bySegment = segments.map((segment) => ({
    name: segment,
    items: pairs
      .filter((row) => row.segment === segment)
      .map((row) => ({ name: row.channel, row })),
  }));

  return (
    <div>
      <div className="chart-toolbar" role="group" aria-label="Breakdown chart metric">
        {BREAKDOWN_METRICS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={"chip" + (metric.key === item.key ? " is-active" : "")}
            onClick={() => onMetricChange(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="breakdown-grid">
        <GroupedBarChart
          title="By marketing channel"
          groups={byChannel}
          metric={metric}
          colorFor={(name) => SEGMENT_COLORS[name] || "#0f5c6b"}
        />
        <GroupedBarChart
          title="By customer segment"
          groups={bySegment}
          metric={metric}
          colorFor={(name) => CHANNEL_COLORS[name] || "#0f5c6b"}
        />
      </div>
    </div>
  );
}

function App() {
  const [dataset, setDataset] = useState(null);
  const [error, setError] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [channel, setChannel] = useState("all");
  const [segment, setSegment] = useState("all");
  const [preset, setPreset] = useState("90");
  const [trendKeys, setTrendKeys] = useState(["impressions", "clicks", "loansIssued"]);
  const [breakdownMetric, setBreakdownMetric] = useState("applicationsStarted");

  // Load the local JSON file once when the page opens.
  useEffect(() => {
    fetch("data/metrics.json")
      .then((response) => {
        if (!response.ok) throw new Error("Could not read data/metrics.json");
        return response.json();
      })
      .then((json) => {
        setDataset(json);
        setStart(json.period.start);
        setEnd(json.period.end);
      })
      .catch((err) => setError(err.message));
  }, []);

  const filters = { start, end, channel, segment };

  const filteredRows = useMemo(() => {
    if (!dataset) return [];
    return M.filterRows(dataset.rows, filters);
  }, [dataset, start, end, channel, segment]);

  const totals = useMemo(() => M.sumRows(filteredRows), [filteredRows]);
  const rates = useMemo(() => M.ratesFromTotals(totals), [totals]);
  const daily = useMemo(() => M.groupByDate(filteredRows), [filteredRows]);
  const breakdown = useMemo(() => M.groupByChannelSegment(filteredRows), [filteredRows]);
  const explanations = useMemo(() => {
    if (!dataset) return [];
    return M.buildExplanations(daily, filters, dataset);
  }, [dataset, daily, start, end, channel, segment]);

  function toIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function applyPreset(days) {
    if (!dataset) return;
    const endDate = dataset.period.end;
    const endObj = new Date(endDate + "T00:00:00");
    const startObj = new Date(endObj);
    startObj.setDate(endObj.getDate() - (days - 1));
    const startIso = toIsoDate(startObj);
    setStart(startIso < dataset.period.start ? dataset.period.start : startIso);
    setEnd(endDate);
    setPreset(String(days));
  }

  function toggleTrend(key) {
    setTrendKeys((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : current.concat(key)
    );
  }

  if (error) return <p className="status">{error}. Open this page through a local web server.</p>;
  if (!dataset) return <p className="status">Loading local demo data…</p>;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>
            HarborLend dashboard
            <span className="sample-tag">Demo data</span>
          </h1>
          <p>
            Fictional digital lending metrics for {dataset.period.start} to {dataset.period.end}.
            All figures are generated locally.
          </p>
        </div>
      </header>

      {/* Date, channel, and segment filters. Every card and chart reads from these values. */}
      <section className="filters" aria-label="Dashboard filters">
        <div className="preset-row">
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              className={"preset-btn" + (preset === String(days) ? " is-active" : "")}
              onClick={() => applyPreset(days)}
            >
              Last {days} days
            </button>
          ))}
        </div>
        <div className="filter">
          <label htmlFor="start-date">Start date</label>
          <input
            id="start-date"
            type="date"
            min={dataset.period.start}
            max={end}
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
              setPreset("custom");
            }}
          />
        </div>
        <div className="filter">
          <label htmlFor="end-date">End date</label>
          <input
            id="end-date"
            type="date"
            min={start}
            max={dataset.period.end}
            value={end}
            onChange={(event) => {
              setEnd(event.target.value);
              setPreset("custom");
            }}
          />
        </div>
        <div className="filter">
          <label htmlFor="channel-filter">Marketing channel</label>
          <select id="channel-filter" value={channel} onChange={(event) => setChannel(event.target.value)}>
            <option value="all">All channels</option>
            {dataset.channels.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        <div className="filter">
          <label htmlFor="segment-filter">Customer segment</label>
          <select id="segment-filter" value={segment} onChange={(event) => setSegment(event.target.value)}>
            <option value="all">All segments</option>
            {dataset.segments.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      </section>

      <div className="layout">
        <main className="main">
          {/* KPI cards for volume and the named rates. */}
          <section className="kpi-grid" aria-label="Key performance indicators">
            <KpiCard label="Impressions" value={M.formatCount(totals.impressions)} help="Times an offer or ad was shown." />
            <KpiCard
              label="Clicks"
              value={M.formatCount(totals.clicks)}
              help={"CTR = clicks / impressions = " + M.formatPct(rates.ctr)}
            />
            <KpiCard
              label="Applications"
              value={M.formatCount(totals.applicationsStarted)}
              help={
                M.formatCount(totals.applicationsCompleted) +
                " completed. Application rate = " +
                M.formatPct(rates.applicationRate)
              }
            />
            <KpiCard
              label="RR (response rate)"
              value={M.formatPct(rates.rr, 2)}
              help="Response rate = applications started / impressions."
            />
            <KpiCard
              label="Offer rate"
              value={M.formatPct(rates.offerRate)}
              help="Offers made / applications completed."
            />
            <KpiCard
              label="Take rate"
              value={M.formatPct(rates.takeRate)}
              help="Offers accepted / offers made."
            />
            <KpiCard
              label="Issuance rate"
              value={M.formatPct(rates.issuanceRate)}
              help="Loans issued / offers accepted."
            />
            <KpiCard
              label="CR (conversion rate)"
              value={M.formatPct(rates.cr, 2)}
              help="Loans issued / applications started."
            />
          </section>

          <article className="card section">
            <h2>Lending funnel</h2>
            <p className="lead">
              Stages run from impressions through clicks, apps, offer rate, take rate, and issuances.
            </p>
            <FunnelView totals={totals} rates={rates} />
          </article>

          <article className="card section">
            <h2>Daily trend</h2>
            <p className="lead">Choose one or more metrics. The chart updates with the filters.</p>
            <div className="chart-toolbar">
              {TREND_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={"chip" + (trendKeys.includes(option.key) ? " is-active" : "")}
                  onClick={() => toggleTrend(option.key)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <TrendChart daily={daily} selectedKeys={trendKeys} />
          </article>

          <article className="card section">
            <h2>Breakdown by channel and customer segment</h2>
            <p className="lead">
              Charts compare each channel and customer segment for the current filters.
            </p>
            <BreakdownCharts
              pairs={breakdown}
              metricKey={breakdownMetric}
              onMetricChange={setBreakdownMetric}
            />
          </article>
        </main>

        <aside className="card panel" aria-labelledby="explanations-heading">
          <h2 id="explanations-heading">Trend explanations</h2>
          <p className="lead">
            Local rules compare the filtered demo data and show the values behind each note.
          </p>
          {explanations.map((item) => (
            <article className="explain" key={item.id}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <p className="values">{item.values}</p>
            </article>
          ))}
        </aside>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
