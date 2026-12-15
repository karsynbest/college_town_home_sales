"use strict";
// CSV fields may contain commas, escaped quotes, and newlines inside quotes.
function parseCSV(text) {
  const rows = [];
  let row = [],
    field = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("Incomplete CSV field");
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}
function readSales(csv) {
  const [headers, ...rows] = parseCSV(csv);
  return rows.map((row) => {
    const x = Object.fromEntries(headers.map((key, i) => [key, row[i]]));
    return {
      id: x.listing_id,
      city: x.city + ", " + x.state,
      campus: x.university,
      year: x.sale_date.slice(0, 4),
      month: +x.sale_date.slice(5, 7),
      price: +x.sale_price,
      beds: +x.beds,
      miles:
        x.miles_to_campus?.trim() &&
        Number.isFinite(+x.miles_to_campus) &&
        +x.miles_to_campus >= 0
          ? +x.miles_to_campus
          : null,
      lat: +x.latitude,
      lon: +x.longitude,
      basement: { 1: "Yes", 0: "No" }[x.has_basement] || "Unknown",
      tax: x.tax_annual_amount ? +x.tax_annual_amount : null,
      days:
        x.list_date && x.contract_date
          ? (Date.parse(x.contract_date) - Date.parse(x.list_date)) / 86400000
          : null,
    };
  });
}
const valid = (x) => x.price >= 10000 && x.price <= 5000000;
const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
const mean = (a) => sum(a, "price") / a.length;
function median(a, k = "price") {
  const b = a
    .map((x) => x[k])
    .filter(Number.isFinite)
    .sort((x, y) => x - y);
  return b.length
    ? (b[Math.floor((b.length - 1) / 2)] + b[Math.floor(b.length / 2)]) / 2
    : null;
}
function group(
  rows,
  key,
  measure,
  keys = [...new Set(rows.map((x) => x[key]))].sort(),
) {
  const buckets = new Map(keys.map((k) => [k, []]));
  for (const x of rows) buckets.get(x[key])?.push(x);
  return keys.map((name) => {
    const a = buckets.get(name);
    return { name, n: a.length, v: measure(a) };
  });
}
const descending = (a, b) => b.v - a.v;
function fixed(all) {
  const scope = all.filter(valid);
  const cities = group(scope, "city", (a) => median(a)).sort(descending);
  const gaps = group(all, "city", (a) => (mean(a) / median(a) - 1) * 100).sort(
    descending,
  );
  const before = group(all, "city", mean).sort(descending),
    after = group(scope, "city", mean).sort(descending);
  for (const g of gaps) {
    const rows = all.filter((x) => x.city === g.name);
    g.avg = mean(rows);
    g.med = median(rows);
    g.max = Math.max(...rows.map((x) => x.price));
  }
  const ranks = before.map((x) => {
    const y = after.find((t) => t.name === x.name);
    const start = 1 + before.findIndex((t) => t.v === x.v),
      end = 1 + after.findIndex((t) => t.v === y.v);
    return { ...x, start, end, filtered: y.v, v: start - end, raw: x.v };
  });
  const changes = group(
    scope,
    "campus",
    (a) =>
      (median(a.filter((x) => x.year === "2025")) /
        median(a.filter((x) => x.year === "2024")) -
        1) *
      100,
  ).sort(descending);
  const days = group(
    scope.filter((x) => x.days !== null),
    "campus",
    (a) => median(a, "days"),
  ).sort(descending);
  const tax = group(
    scope.filter((x) => x.tax > 0 && 10 * x.tax < x.price),
    "campus",
    (a) => (100 * sum(a, "tax")) / sum(a, "price"),
  ).sort(descending);
  return [cities, gaps, ranks, changes, days, tax];
}
