"use strict";
const el = (id) => document.getElementById(id);
const num = (n) => n.toLocaleString("en-US");
const money = (n) => (n === null ? "—" : "$" + num(Math.round(n)));
const pct = (n) => n.toFixed(1) + "%";
const duration = (n) => n + " days";
const join = (a) => new Intl.ListFormat("en").format(a);
const winners = (a, v) => join(a.filter((x) => x.v === v).map((x) => x.name));
const extremes = (a, f) => `${winners(a, a[0].v)} (${f(a[0].v)})`;
let all, scope, cities, campuses, years, bedrooms, results;
// Round up to a readable interval, keeping zero in the scale.
function scale(max, steps = 4, integer = false) {
  const target = Math.max(max, 1) / steps;
  const base = 10 ** Math.floor(Math.log10(target));
  const interval =
    [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * base >= target) *
    base;
  return steps * (integer ? Math.ceil(interval) : interval);
}
function ticks(limit, format, split = false) {
  return `<div class="ticks">${[0, 1, 2, 3, 4]
    .map((i) => {
      const n = limit * (split ? (i - 2) / 2 : i / 4);
      const text =
        format === money && n >= 1000000
          ? "$" + num(n / 1000000) + "M"
          : format === money && Math.abs(n) >= 1000
            ? "$" + num(n / 1000) + "k"
            : format === pct
              ? num(n) + "%"
              : format === money
                ? money(n)
                : num(n);
      return `<span>${text}</span>`;
    })
    .join("")}</div>`;
}
function chart(a, label, format, highlight, detail = () => "", type = "bar") {
  const paired = type === "paired",
    split = type === "split";
  const limit = scale(
    Math.max(
      ...a.map((x) => (paired ? Math.max(x.med, x.avg) : Math.abs(x.v))),
    ),
    split ? 2 : 4,
    format !== pct,
  );
  const units = paired
    ? "Sale price (USD)"
    : format === money
      ? "Median price (USD)"
      : format === pct
        ? split
          ? "Change (%)"
          : "Tax burden (%)"
        : "Median time (days)";
  const category = label.includes("by campus") ? "Campus" : "City";
  return `<figure class="comparison"><figcaption>${label}</figcaption>
 <div class="axis"><span>${category} · ${units}</span>${ticks(limit, format, split)}<span>${paired ? "Median / Mean · Gap" : type === "dot" || label.endsWith("· Sales") ? "Median · Sales" : "Value"}</span></div>
 ${a
   .map((x) => {
     const text = paired
       ? `${money(x.med)} / ${money(x.avg)} · ${pct(x.v)}`
       : (x.v === null ? "—" : format(x.v)) + detail(x);
     const mark = paired
       ? `<b style="left:${(100 * x.med) / limit}%">●</b><b style="left:${(100 * x.avg) / limit}%">◆</b>`
       : x.v === null
         ? ""
         : `<i class="${x.v < 0 ? "loss" : ""}" style="width:${(100 * Math.abs(x.v)) / limit}%"></i>`;
     return `<div class="row ${highlight(x) ? "hit" : ""}" tabindex="0" data-tip="${x.name} · ${text}${detail(x) ? "" : " · " + num(x.n) + " sales"}"><span>${x.name}</span><div class="track ${type}">${mark}</div><strong>${text}</strong></div>`;
   })
   .join("")}</figure>`;
}
function answer(text, graph) {
  return `<p class="answer">${text}</p>${graph}`;
}
function panel(i, title, body = "", controls = "") {
  return `<article id="q${i}"><div class="question"><small>Q${i}</small><h3>${title}</h3></div>${controls}<span class="sr" role="status" id="announce${i}"></span><div id="result${i}">${body}</div></article>`;
}
function showFixed() {
  const [a, b, c, d, e, f] = results;
  const top = (a) => (x) => x.v === a[0].v;
  const ends = (a) => (x) => top(a)(x) || x.v === a.at(-1).v;
  const shift = (x) =>
    x.v ? `${x.v > 0 ? "up" : "down"} ${Math.abs(x.v)}` : "unchanged";
  const moved = c.filter((x) => x.v);
  const gap = b[0];
  el("analysis").insertAdjacentHTML(
    "beforeend",
    [
      panel(
        1,
        "Which city has the highest median sale price?",
        answer(
          `Highest median — ${extremes(a, money)}.`,
          chart(a, "Median sale price by city · USD", money, top(a)),
        ),
      ),
      panel(
        2,
        "Where does the mean exceed the median by the most?",
        answer(
          `${extremes(b, pct)} leads across all sales. A sale of ${money(gap.max)} in ${gap.name} pulls the mean up to ${money(gap.avg)}, while the median depends only on the middle prices (${money(gap.med)}).`,
          chart(
            b,
            "City prices · ● Median / ◆ Mean · Percentage gap",
            money,
            top(b),
            () => "",
            "paired",
          ),
        ),
      ),
      panel(
        3,
        "Which cities change rank under the price rule?",
        answer(
          moved.map((x) => x.name + " moves " + shift(x)).join(". ") +
            ". Rank 1 has the highest mean.",
          rankChart(c, shift),
        ),
      ),
      panel(
        4,
        "How did campus prices change from 2024 to 2025?",
        answer(
          `Largest increase — ${extremes(d, pct)}. Decreases — ${join(d.filter((x) => x.v < 0).map((x) => x.name + " (" + pct(x.v) + ")"))}.`,
          chart(
            d,
            "Median price change by campus · 2024 to 2025 (%)",
            pct,
            (x) => top(d)(x) || x.v < 0,
            () => "",
            "split",
          ),
        ),
      ),
      panel(
        5,
        "Where did homes take longest to go under contract?",
        answer(
          `Slowest — ${extremes(e, duration)}. Fastest — ${extremes([...e].reverse(), duration)}.`,
          chart(e, "Median days on market by campus", duration, ends(e)),
        ),
      ),
      panel(
        6,
        "Where is the property tax burden highest?",
        answer(
          `Highest — ${extremes(f, pct)}. Lowest — ${extremes([...f].reverse(), pct)}.`,
          chart(
            f,
            "Total annual tax / total sale price by campus (%)",
            pct,
            ends(f),
          ),
        ),
      ),
    ].join(""),
  );
}
async function start() {
  try {
    const response = await fetch("data/college_town_home_sales.csv");
    if (!response.ok) throw Error(response.status);
    all = readSales(await response.text());
    scope = all.filter(valid);
    const values = (k) => [...new Set(all.map((x) => x[k]))].sort();
    cities = values("city");
    campuses = values("campus");
    years = values("year").filter(Boolean);
    bedrooms = values("beds").sort((a, b) => a - b);
    results = fixed(all);
    showFixed();
    scenarios();
    explore();
    locationPickers();
    navigation();
    chartKeys(el("analysis"));
    insights();
    el("status").hidden = true;
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch (e) {
    console.error(e);
    el("status").hidden = false;
    el("status").innerHTML =
      'Unable to load home sales. Check your connection. <button type="button">Try again</button>';
    el("status").querySelector("button").onclick = () => location.reload();
  }
}
const initial = new URLSearchParams(location.search);
function select(id, label, options, value) {
  return `<label>${label}<select id="${id}">${options.map((x) => `<option ${value === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
}
function field(id, label, value, extra = 'step="any"') {
  return `<label>${label}<input id="${id}" type="number" min="0" value="${value}" ${extra}></label>`;
}
const val = (id) => el(id).value;
function save() {
  const params = new URLSearchParams();
  for (const item of document.querySelectorAll("select,input[type=number]"))
    params.set(item.id, item.value);
  history.replaceState(null, "", "?" + params + location.hash);
}
function bind(root, update) {
  for (const item of root.querySelectorAll("input,select")) {
    if (initial.has(item.id)) {
      item.value = initial.get(item.id);
      if (!item.value)
        item.value =
          item.defaultValue || item.querySelector("option")?.value || "";
    }
    item.oninput = () => {
      update(item);
      save();
    };
  }
  update();
}
const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
function query(i) {
  if (i === 7)
    return group(
      scope.filter((x) => x.beds === +val("exact")),
      "city",
      (a) => median(a),
      cities,
    );
  if (i === 8)
    return group(
      scope.filter(
        (x) =>
          x.days !== null && x.price >= +val("from") && x.price <= +val("to"),
      ),
      "city",
      (a) => median(a, "days"),
      cities,
    );
  if (i === 9)
    return group(
      all.filter((x) => x.city === val("town") && x.year === val("period")),
      "month",
      (a) => a.length,
      months.map((_, i) => i + 1),
    ).map((x, i) => ({ ...x, name: months[i] }));
  const rows = scope.filter(
    (x) =>
      x.campus === val("campus") &&
      x.price <= +val("budget") &&
      x.beds >= +val("minimum"),
  );
  const measured = rows.filter((x) => Number.isFinite(x.miles));
  const bins = Array(Math.floor(maximum() / binMiles) + 1).fill(0);
  for (const x of measured) bins[Math.floor(x.miles / binMiles)]++;
  return {
    v: median(measured, "miles"),
    n: rows.length,
    missing: rows.length - measured.length,
    bins,
  };
}
const empty =
  "No matching sales. Try widening the range or changing the selection.";
function scenario(i) {
  if (
    [...el("q" + i).querySelectorAll("input")].some(
      (x) => !x.value || !x.validity.valid,
    ) ||
    (i === 8 && +val("from") > +val("to"))
  )
    return answer("Enter valid amounts with the lower limit first.", "");
  const a = query(i);
  if (i === 10) {
    if (!a.n)
      return answer(
        "No matching sales. Raise the budget or lower the bedroom minimum.",
        "",
      );
    const count = `${num(a.n)} qualifying ${a.n === 1 ? "sale" : "sales"} near ${val("campus")}.`;
    if (a.v === null)
      return answer(
        `${count} No distances were reported, so the median and histogram are unavailable.`,
        "",
      );
    const note = a.missing
      ? ` The median and chart use ${num(a.n - a.missing)} reported distances. Missing distances: ${num(a.missing)}.`
      : "";
    return answer(
      `${count} Median distance to campus is ${+a.v.toFixed(2)} miles.${note}`,
      distanceChart(a),
    );
  }
  if (i === 9) {
    const peak = Math.max(...a.map((x) => x.v));
    return answer(
      peak
        ? `${val("town")} in ${val("period")} — ${winners(a, peak)} recorded the most sales (${peak}).`
        : empty,
      monthChart(a, peak),
    );
  }
  const sorted = a.sort((x, y) => (x.v ?? Infinity) - (y.v ?? Infinity));
  const format = i === 7 ? money : duration;
  return answer(
    sorted[0].n
      ? `${i === 7 ? "Lowest median price" : "Shortest median time on market"} — ${extremes(sorted, format)}.`
      : empty,
    chart(
      sorted,
      i === 7
        ? "City median price (USD) · Sales"
        : "City median days on market · Sales",
      format,
      (x) => x.n && x.v === sorted[0].v,
      (x) => " · " + num(x.n) + " sales",
      i === 7 ? "bar" : "dot",
    ),
  );
}
function scenarios() {
  el("interactive").innerHTML =
    "<small>Q7 – Q10 / Independent controls</small><h2>Try a scenario</h2><p>Each selection changes only its own question.</p>" +
    [
      [
        "Which city is least expensive for this bedroom count?",
        select("exact", "Exact bedrooms", bedrooms, 3),
      ],
      [
        "Which city goes under contract fastest in this price range?",
        field("from", "Minimum ($)", 200000) +
          field("to", "Maximum ($)", 400000),
      ],
      [
        "Which month had the most sales?",
        select("town", "City", cities, "Champaign, IL") +
          select("period", "Sale year", years, "2025"),
      ],
      [
        "How close to campus can you live within budget?",
        select(
          "campus",
          "Campus area",
          campuses,
          campuses.find((x) => x.includes("Illinois")),
        ) +
          field("budget", "Maximum ($)", 400000) +
          field("minimum", "Minimum bedrooms", 3, 'step="1"'),
      ],
    ]
      .map(([title, controls], j) =>
        panel(j + 7, title, "", '<div class="controls">' + controls + "</div>"),
      )
      .join("");
  for (let i = 7; i <= 10; i++)
    bind(el("q" + i), () => {
      const result = el("result" + i);
      result.innerHTML = scenario(i);
      el("announce" + i).textContent =
        result.querySelector(".answer").textContent;
      chartKeys(result);
    });
}
const binMiles = 1;
function maximum() {
  return all.reduce(
    (max, x) => (Number.isFinite(x.miles) ? Math.max(max, x.miles) : max),
    0,
  );
}
let order = "v",
  direction = -1;
function explore() {
  const limit = maximum();
  el("explore").innerHTML =
    `<h2 class="sr">Explore the market</h2><div id="stats" role="status" aria-atomic="true"></div><div class="layout">
 <div class="card"><h3>Explore sales</h3><form id="filters">
 ${select("area", "City or campus", ["All cities", ...cities, ...campuses])}
 <div class="pair">${select("year", "Sale year", ["Any", ...years])}${select("beds", "Bedrooms", ["Any", ...bedrooms])}</div>
 <div class="pair">${field("low", "Min price ($)", 10000)}${field("high", "Max price ($)", 5000000)}</div>
 <div class="pair">${["near", "far"].map((id, i) => field(id, (i ? "Max" : "Min") + " miles", i ? limit : 0, `max="${limit}" step="0.1"`) + `<input aria-label="${id} distance slider" type="range" id="${id}Slider" min="0" max="${limit}" step=".1">`).join("")}</div>
 ${select("feature", "Basement", ["Any", "Yes", "No", "Unknown"])}
 <div id="filterStatus" role="status"></div><button type="button" id="resetFilters">Reset filters</button></form></div>
 <div class="card"><h3>Campus map</h3><span id="mapHint">Select a campus to filter sales, then narrow by city.</span>
 <div id="map" role="group" aria-label="Filter by campus"></div><div id="places"></div><div id="summary"></div></div></div>
 <details class="card" open><summary>Compare two cities</summary><p>Uses Explore filters except location.</p><div class="pair" id="compare">${["first", "second"].map((id, i) => `<div>${select(id, "City " + (i + 1), cities, i ? "Urbana, IL" : "Champaign, IL")}<p id="${id}Info"></p></div>`).join("")}</div></details>
 <details class="card" open><summary>Sales by city</summary><table><thead><tr>${["City", "Median price", "Sales"].map((s, i) => `<th><button data-key="${["name", "v", "n"][i]}">${s}<svg viewBox="0 0 12 12" width="12"><path fill="currentColor" d="M1 7h10l-5 5zM1 5h10L6 0z"/></svg></button></th>`).join("")}</tr></thead><tbody id="table"></tbody></table></details>`;
  const stems = [];
  for (const campus of campuses) {
    const rows = all.filter((x) => x.campus === campus);
    const names = [...new Set(rows.map((x) => x.city))].sort();
    const pin = document.createElement("button");
    pin.className = "pin";
    pin.dataset.tip = campus;
    pin.setAttribute("aria-label", campus);
    const x = ((126 + median(rows, "lon")) / 60) * 100;
    const y = ((50 - median(rows, "lat")) / 27) * 100;
    // Offset the buttons in the crowded Midwest and East. Leader lines end at actual coordinates.
    const offsets = {
      Purdue: [69, 44],
      Pennsylvania: [89, 23],
      Iowa: [43, 29],
      Carolina: [91, 66],
      Florida: [77, 86],
      Georgia: [61, 68],
      Illinois: [49, 50],
      Michigan: [74, 13],
      Virginia: [91, 44],
      Wisconsin: [57, 12],
      Davis: [11, 44],
    };
    const [cx, cy] = Object.entries(offsets).find(([key]) =>
      campus.includes(key),
    )?.[1] ?? [x, y];
    pin.style.left = cx + "%";
    pin.style.top = cy + "%";
    stems.push(
      `<path d="M${cx * 6} ${cy * 2.7}L${x * 6} ${y * 2.7}"/><circle cx="${x * 6}" cy="${y * 2.7}" r="3.3"/>`,
    );
    pin.onclick = () => {
      el("places").innerHTML =
        `<strong>${campus}</strong><div class="controls">${names.map((x) => `<button>${x}</button>`).join("")}</div>`;
      for (const btn of el("places").querySelectorAll("button"))
        btn.onclick = () => {
          el("area").value = btn.textContent;
          refresh();
          save();
        };
      el("area").value = campus;
      refresh();
      save();
    };
    el("map").append(pin);
  }
  el("map").insertAdjacentHTML(
    "afterbegin",
    `<svg viewBox="0 0 600 270" aria-hidden="true">${stems.join("")}</svg>`,
  );
  el("filters").onsubmit = (e) => e.preventDefault();
  el("resetFilters").onclick = () => {
    el("filters").reset();
    el("places").replaceChildren();
    refresh();
    save();
  };
  for (const b of document.querySelectorAll("th button"))
    b.onclick = () => {
      direction = b.dataset.key === order ? -direction : 1;
      order = b.dataset.key;
      refresh();
    };
  bind(el("explore"), refresh);
}
function refresh(item) {
  for (const picker of document.querySelectorAll(".picker select"))
    picker.nextElementSibling.textContent = picker.value;
  if (item?.id === "area") el("places").replaceChildren();
  for (const k of ["near", "far"]) {
    const slider = el(k + "Slider");
    if (item !== slider) slider.value = val(k);
    if (item === slider || +val(k) > maximum() || +val(k) < 0)
      el(k).value = slider.value;
  }
  if (+val("near") > +val("far")) {
    const k = item?.id.startsWith("near") ? "far" : "near";
    el(k + "Slider").value = el(k).value = val(k === "near" ? "far" : "near");
  }
  const fullDistance = +val("near") === 0 && +val("far") === maximum();
  const pool = scope.filter(
    (x) =>
      (val("year") === "Any" || x.year === val("year")) &&
      (val("beds") === "Any" || x.beds === +val("beds")) &&
      (val("feature") === "Any" || x.basement === val("feature")) &&
      x.price >= +val("low") &&
      x.price <= +val("high") &&
      (x.miles === null
        ? fullDistance
        : x.miles >= +val("near") && x.miles <= +val("far")),
  );
  const rows =
    val("area") === "All cities"
      ? pool
      : pool.filter((x) => x.city === val("area") || x.campus === val("area"));
  const feedback = el("filterStatus");
  feedback.textContent = rows.length
    ? ""
    : +val("low") > +val("high")
      ? "Minimum price exceeds maximum. Adjust the price range."
      : "No matching sales. Widen the filters or reset to see all sales.";
  const stats = [
    ["Matching sales", num(rows.length)],
    ["Median price", money(median(rows))],
    ["Median days on market", median(rows, "days") ?? "—"],
    ["Median miles to campus", median(rows, "miles")?.toFixed(2) ?? "—"],
  ];
  el("stats").innerHTML = stats
    .map(([k, v]) => `<div>${k}<strong>${v}</strong></div>`)
    .join("");
  const selected = all.find(
    (x) => x.city === val("area") || x.campus === val("area"),
  )?.campus;
  for (const pin of el("map").querySelectorAll(".pin")) {
    const active = pin.dataset.tip === selected;
    pin.classList.toggle("active", active);
    pin.setAttribute("aria-pressed", String(active));
  }
  const data = group(rows, "city", (a) => median(a));
  el("summary").innerHTML = rows.length
    ? chart(
        data.slice().sort(descending).slice(0, 3),
        "Highest median prices · " + val("area"),
        money,
        (x) => x.v === Math.max(...data.map((d) => d.v)),
      )
    : '<p role="status">' + empty + "</p>";
  chartKeys(el("summary"));
  for (const key of ["first", "second"]) {
    const subset = pool.filter((x) => x.city === val(key));
    el(key + "Info").innerHTML =
      `<strong>${money(median(subset))}</strong> median<br>${num(subset.length)} sales`;
  }
  for (const b of document.querySelectorAll("th button")) {
    const active = b.dataset.key === order;
    b.parentElement.setAttribute(
      "aria-sort",
      active ? (direction > 0 ? "ascending" : "descending") : "none",
    );
    b.querySelector("path").setAttribute(
      "d",
      active
        ? direction > 0
          ? "M1 9h10L6 3z"
          : "M1 3h10L6 9z"
        : "M1 7h10l-5 5zM1 5h10L6 0z",
    );
  }
  data.sort(
    (a, b) =>
      direction *
      (order === "name" ? a.name.localeCompare(b.name) : a[order] - b[order]),
  );
  el("table").innerHTML =
    data
      .map(
        (x) =>
          `<tr><td>${x.name}</td><td>${money(x.v)}</td><td>${num(x.n)}</td></tr>`,
      )
      .join("") || '<tr><td colspan="3">' + empty + "</td></tr>";
}
start();
function insights() {
  const g = results[1][0],
    r = results[2].find((x) => x.name === g.name);
  el("insights").innerHTML = `<h2>Insights</h2>
 <article><small>P1 / Data quality</small><h3>How one city changes position</h3>
 <p>What counts as a typical sale? In ${g.name}, the most expensive record is ${money(g.max)}. Every dollar of that transaction enters the sum used to calculate the mean. The median depends on the middle of the sorted list, so an unusually large amount at the top has much less influence. With every sale included, the mean in ${g.name} sits ${pct(g.v)} above its median of ${money(g.med)}.</p>
 <p>For Part 2, I kept sales from $10,000 through $5 million for the main comparisons. That leaves ${num(scope.length)} of ${num(all.length)} records. This rule defines the market I am comparing. Some expensive homes outside the range may be genuine luxury sales.</p>
 <table><caption>${g.name} · Effect of the price rule</caption><thead><tr><th>Scope</th><th>Mean price</th><th>Rank</th></tr></thead><tbody><tr><td>All sales</td><td>${money(r.raw)}</td><td>${r.start}</td></tr><tr><td>In range</td><td>${money(r.filtered)}</td><td>${r.end}</td></tr></tbody></table>
 <p>Applying the rule lowers the city’s mean by ${money(r.raw - r.filtered)} and moves it down ${Math.abs(r.v)} places. Madison and State College both pass Athens. Someone comparing cities by average price alone could come away with a different ordering simply because of the sales included. That is why Q3 keeps both rankings visible and Q1 uses medians.</p></article>
 <article><small>P2 / Working with a coding agent</small><h3>Designing the site and checking the numbers</h3>
 <p>The easiest part of using Codex for me was changing how the website looked. I could share a blue, yellow and green palette, explain what I wanted, and review a preview before the changes went live. I could decide whether the colors worked together without first figuring out which lines of code controlled each part of the page.</p>
 <p>Waiting for the cloud workspace to start was frustrating. In a Jupyter notebook, I would spend more of my time writing the analysis step by step with pandas or SQL. With Codex, I spent more time directing the work and deciding what visitors should be able to do.</p>
 <p>I prefer Codex for building the website, but I would still use pandas or SQL to double-check the numbers. For example, Q8 needs a price range and two market dates, while Q9 counts every sale with a closing date in the selected city and year. Both charts could look finished even if they used the same filter by accident. Checking the counts separately gives me a way to tell whether the site actually answers each question.</p></article>`;
}
el("mode").onclick = () => {
  const dark = document.documentElement.classList.toggle("dark");
  el("mode").textContent = dark ? "Light mode" : "Dark mode";
};
function rankChart(rows, shift) {
  return `<figure><figcaption>City rank by mean sale price · 1 is highest</figcaption><div class="rankLabels"><span>All sales</span><span>In range</span></div><div class="slope">
 <div>${rows.map((x) => `<div tabindex="0" data-tip="${x.name} · ${money(x.raw)} → ${money(x.filtered)} · ${shift(x)}" class="${x.v ? "hit" : ""}">${x.name} <strong>${x.start}</strong></div>`).join("")}</div>
 <svg viewBox="0 0 100 ${rows.length * 40}" preserveAspectRatio="none" aria-hidden="true">${rows.map((x) => `<path d="M0 ${40 * x.start - 20} L100 ${40 * x.end - 20}" stroke="var(--${x.v ? "green" : "blue"})" vector-effect="non-scaling-stroke" stroke-width="${x.v ? 3 : 1}"/>`).join("")}</svg>
 <div>${[...rows]
   .sort((a, b) => a.end - b.end)
   .map(
     (x) =>
       `<div tabindex="0" data-tip="${x.name} · ${money(x.raw)} → ${money(x.filtered)} · ${shift(x)}" class="${x.v ? "hit" : ""}"><strong>${x.end}</strong> ${x.name}</div>`,
   )
   .join("")}</div></div></figure>`;
}
// Keep exact values at a fixed text size. Narrow cards swap axes.
function series(title, category, items, medianMiles = null) {
  const monthly = medianMiles === null;
  const maximum = scale(Math.max(...items.map((d) => d.count)), 4, true);
  const step = 100 / items.length;
  // The full axis spans the outer bin edges. Both orientations use the same fraction.
  const distanceSpan = items.length * binMiles;
  const medianPosition = monthly ? null : (100 * medianMiles) / distanceSpan;
  const line = monthly
    ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${items.map((d, i) => [(i + 0.5) * step, 100 - (100 * d.count) / maximum].join(",")).join(" ")}" fill="none" stroke="var(--green)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`
    : "";
  return `<figure class="series"><figcaption>${title}</figcaption>
 ${monthly ? "" : `<p class="legend">Median ${+medianMiles.toFixed(2)} mi · Each range includes the starting mile and excludes the ending mile.</p>`}
 <div class="plot ${monthly ? "monthly" : "distance"}">
 <div class="countTitle">Number of sales</div>${ticks(maximum, num)}
 <div class="marks">${line}${items.map((d) => `<div class="mark ${d.best ? "peak" : ""}" tabindex="0" data-tip="${d.name} · ${num(d.count)} sales" style="--size:${(100 * d.count) / maximum}%"><span>${d.label}</span><i></i><strong>${num(d.count)}</strong></div>`).join("")}
 ${monthly ? "" : `<div class="medianLine" style="--median:${medianPosition}%"></div>`}</div>
 <div class="categoryTitle">${category}</div></div></figure>`;
}
function monthChart(rows, peak) {
  return series(
    `Monthly sales · ${val("town")} · ${val("period")}`,
    "Closing month",
    rows.map((x) => ({
      name: x.name,
      label: x.name.slice(0, 3),
      count: x.v,
      best: peak > 0 && x.v === peak,
    })),
  );
}
function distanceChart(a) {
  return series(
    "Sales by distance · One-mile intervals",
    "Distance to campus (miles)",
    a.bins.map((count, i) => ({
      name: `${i} to under ${i + 1} miles`,
      label: `${i * binMiles}–${(i + 1) * binMiles}`,
      count,
    })),
    a.v,
  );
}
function navigation() {
  const links = [...document.querySelectorAll(".sections a")];
  const topics = [
    "City prices",
    "Mean vs. median",
    "City rankings",
    "Annual change",
    "Days on market",
    "Property taxes",
    "Bedrooms",
    "Price range",
    "Monthly sales",
    "Campus distance",
  ];
  const menu = el("jump");
  el("directory").innerHTML =
    links.map((link) => link.outerHTML).join("") +
    topics
      .map((topic, i) => `<a href="#q${i + 1}"><b>Q${i + 1}</b> ${topic}</a>`)
      .join("");
  document.querySelectorAll("nav a,.skip,footer a").forEach((link) =>
    link.addEventListener("click", () => {
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      menu.open = false;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }),
  );
  menu.addEventListener("toggle", () => {
    if (menu.open) el("directory").scrollTop = 0;
  });
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) || e.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", (e) => {
    if (menu.open && e.key === "Escape") {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  menu.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });
  function indicateSection() {
    const current =
      links
        .filter(
          (link) =>
            document.querySelector(link.hash).getBoundingClientRect().top <=
            110,
        )
        .pop() || links[0];
    for (const link of links) {
      if (link === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  window.addEventListener("scroll", indicateSection, { passive: true });
  indicateSection();
}

// One tooltip for pointer, keyboard and touch. Clamp it inside the viewport.
const tip = document.createElement("div");
tip.id = "tooltip";
tip.hidden = true;
document.body.append(tip);
function reveal(event) {
  const target = event.target.closest("[data-tip]");
  if (!target) return;
  const map = target.closest("#map");
  const hint = el("mapHint");
  hint.style.visibility = map ? "hidden" : "";
  tip.style.maxWidth = map ? hint.clientWidth + "px" : "";
  tip.textContent = target.dataset.tip;
  tip.hidden = false;
  const r = (target.closest("#map") || target).getBoundingClientRect();
  const center =
    map || event.type === "focusin" ? r.left + r.width / 2 : event.clientX;
  tip.style.left =
    Math.max(
      8,
      Math.min(innerWidth - tip.offsetWidth - 8, center - tip.offsetWidth / 2),
    ) + "px";
  const above = r.top - tip.offsetHeight - 10;
  tip.style.top =
    (above > 76
      ? above
      : Math.min(innerHeight - tip.offsetHeight - 8, r.bottom + 10)) + "px";
}
function dismiss() {
  tip.hidden = true;
  if (el("mapHint")) el("mapHint").style.visibility = "";
}
for (const event of ["pointerover", "focusin", "pointerdown"])
  document.addEventListener(event, reveal);
for (const event of ["pointerout", "focusout", "scroll", "resize"])
  window.addEventListener(event, dismiss, true);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") dismiss();
});

// Keep long charts to one Tab stop while allowing every value to be read.
function chartKeys(root) {
  for (const figure of root.querySelectorAll("figure")) {
    const entries = [...figure.querySelectorAll("[data-tip]")];
    if (!entries.length) continue;
    entries.forEach((entry, i) => {
      entry.tabIndex = i === 0 ? 0 : -1;
      entry.setAttribute("role", "img");
      entry.setAttribute("aria-label", entry.dataset.tip);
    });
    const help = document.createElement("span");
    help.className = "keyHint";
    help.textContent = "Use arrow keys to explore values";
    figure.querySelector("figcaption").append(help);
    figure.addEventListener("focusin", (event) => {
      if (entries.includes(event.target))
        for (const item of entries)
          item.tabIndex = item === event.target ? 0 : -1;
    });
    figure.addEventListener("keydown", (event) => {
      const i = entries.indexOf(event.target);
      const to = {
        ArrowDown: i + 1,
        ArrowRight: i + 1,
        ArrowUp: i - 1,
        ArrowLeft: i - 1,
        Home: 0,
        End: entries.length - 1,
      }[event.key];
      if (
        i < 0 ||
        to === undefined ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      event.preventDefault();
      entries[Math.max(0, Math.min(entries.length - 1, to))].focus();
    });
  }
}

// Keep the native picker and allow the selected campus or city to wrap.
function locationPickers() {
  for (const id of ["area", "town", "campus", "first", "second"]) {
    const picker = el(id);
    const wrap = document.createElement("span");
    wrap.className = "picker";
    const display = document.createElement("span");
    display.setAttribute("aria-hidden", "true");
    picker.before(wrap);
    wrap.append(picker, display);
    display.textContent = picker.value;
    picker.addEventListener(
      "input",
      () => (display.textContent = picker.value),
    );
  }
}
