"""Run from the project root against a local static server on port 3000."""

from playwright.sync_api import sync_playwright
from shutil import which
import sqlite3, statistics, math

pw = sync_playwright().start()
browser = pw.chromium.launch(executable_path=which("chromium"))
p = browser.new_page()
errors = []
p.on("pageerror", lambda e: errors.append(str(e)))
p.goto("http://127.0.0.1:3000")
p.wait_for_selector("#table tr")
db = sqlite3.connect("file:data/college_town_home_sales.sqlite?mode=ro", uri=True)


class Med:
    def __init__(self):
        self.a = []

    def step(self, x):
        if x != None:
            self.a.append(x)

    def finalize(self):
        return statistics.median(self.a) if self.a else None


db.create_aggregate("med", 1, Med)
price = "sale_price between 10000 and 5000000"
days = "julianday(contract_date)-julianday(list_date)"
city = "city||', '||state"


def sql(key, expr, where="1", args=()):
    return {
        k: (n, v)
        for k, n, v in db.execute(
            f"select {key},count(*),{expr} from home_sales where {where} group by 1",
            args,
        )
    }


def check(rows, d):
    for x in rows:
        n, v = d.pop(x["name"], (0, None))
        assert x["n"] == n and (v == x["v"] or math.isclose(v, x["v"])), (x, n, v)
    assert not d


a, b, c, d, e, f = p.evaluate("results")
check(a, sql(city, "med(sale_price)", price))
check(b, sql(city, "100*(avg(sale_price)-med(sale_price))/med(sale_price)"))
for key, cond in [("start", "1"), ("end", price)]:
    ranks = dict(
        db.execute(
            f"select {city},rank() over(order by avg(sale_price) desc) from home_sales where {cond} group by 1"
        )
    )
    assert all(x[key] == ranks[x["name"]] for x in c)
check(
    d,
    sql(
        "university",
        "100.0*med(case when sale_date like '2025%' then sale_price end)/med(case when sale_date like '2024%' then sale_price end)-100",
        price,
    ),
)
check(
    e,
    sql(
        "university",
        f"med({days})",
        price + " and contract_date is not null and list_date is not null",
    ),
)
check(
    f,
    sql(
        "university",
        "sum(tax_annual_amount)*100.0/sum(sale_price)",
        price + " and tax_annual_amount>0 and tax_annual_amount<sale_price*0.1",
    ),
)
print("Q1-6 verified")
fixed = p.inner_html("#analysis")


def pick(k, x):
    p.select_option("#" + k, str(x))


def fill(k, x):
    p.fill("#" + k, str(x))


for n in [2, 4, 34]:
    pick("exact", n)
    check(
        p.evaluate("query(7)"),
        sql(city, "med(sale_price)", price + " and beds=?", (n,)),
    )
for lo, hi in [(0, 90000000), (400000, 400000), (100000, 275300), (5000001, 8000000)]:
    fill("from", lo)
    fill("to", hi)
    check(
        p.evaluate("query(8)"),
        sql(
            city,
            f"med({days})",
            price
            + " and list_date is not null and contract_date is not null and sale_price between ? and ?",
            (lo, hi),
        ),
    )
for t, y in [("Athens, GA", 2025), ("Davis, CA", 2024), ("Champaign, IL", 2023)]:
    pick("town", t)
    pick("period", y)
    assert [x["v"] for x in p.evaluate("query(9)")] == [
        db.execute(
            f"select count(*) from home_sales where {city}=? and sale_date like ?",
            (t, f"{y}-{m:02}%"),
        ).fetchone()[0]
        for m in range(1, 13)
    ]
for campus, budget, minimum in [
    ("University of Georgia", 90000000, 0),
    ("Purdue University", 300000, 2),
    ("University of Michigan", 9000, 1),
]:
    pick("campus", campus)
    fill("budget", budget)
    fill("minimum", minimum)
    x = p.evaluate("query(10)")
    assert (x["n"], x["v"]) == db.execute(
        f"select count(*),med(miles_to_campus) from home_sales where {price} and university=? and sale_price<=? and beds>=?",
        (campus, budget, minimum),
    ).fetchone()
print("Q7–10 verified")
p.goto("http://127.0.0.1:3000/")
p.wait_for_selector("#table tr")
campus_totals = sql("university", "med(sale_price)", price)
assert len(campus_totals) == p.locator(".pin").count() == 11
for width, height in [(1440, 900), (320, 568)]:
    p.set_viewport_size(dict(width=width, height=height))
    for campus, (count, median) in campus_totals.items():
        pin = p.locator(f'.pin[aria-label="{campus}"]')
        pin.evaluate("e=>e.scrollIntoView({block:'center'})")
        pin.click(timeout=3000)
        assert pin.get_attribute("aria-pressed") == "true"
        assert p.input_value("#area") == campus
        assert p.locator("#places strong").inner_text() == campus
        assert p.locator("#stats strong").all_inner_texts()[:2] == [
            f"{count:,}",
            f"${math.floor(median+0.5):,}",
        ]
        assert (
            sum(
                int(x.replace(",", ""))
                for x in p.locator("#table td:last-child").all_inner_texts()
            )
            == count
        )
        assert p.inner_html("#analysis") == fixed
    p.click("#resetFilters")
    print(width, "all 11 campus totals, medians and table counts verified")

p.click("#jump summary")
assert p.locator("#directory").evaluate(
    "e=>e.scrollHeight>e.clientHeight && e.getBoundingClientRect().bottom<=innerHeight"
)
p.click('#directory [href="#q10"]')
assert not p.locator("#jump").evaluate("e=>e.open")
assert 60 <= p.locator("#q10").bounding_box()["y"] <= 100
for theme in ("light", "dark"):
    if theme == "dark":
        p.click("#mode")
    for selector in [
        '.pin[data-tip*="Carolina"]',
        "#q2 .hit",
        "#q9 .peak",
        "#q10 .mark:first-child",
    ]:
        item = p.locator(selector).first
        item.evaluate("e=>e.scrollIntoView({block:'center'})")
        p.mouse.move(0, 0)
        item.hover()
        tip = p.locator("#tooltip")
        assert tip.is_visible() and tip.inner_text() == item.get_attribute("data-tip")
        assert tip.evaluate(
            "e=>{const r=e.getBoundingClientRect();return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight}"
        )
p.click("#mode")
print("Phone menu and both tooltip themes passed")

p.click('.pin[data-tip*="Illinois"]')
assert "Illinois" in p.input_value("#area")
p.click("#places button")
pick("year", 2025)
pick("beds", 3)
pick("feature", "Unknown")
fill("far", 5)
assert p.input_value("#farSlider") == "5"
p.locator("#nearSlider").press("ArrowRight")
assert p.input_value("#near") == "0.1"
p.click('th button[data-key="name"]')
assert fixed == p.inner_html("#analysis")
stats = p.inner_text("#stats")
answers = p.locator(".answer").all_text_contents()
p.reload()
p.wait_for_selector("#stats")
assert (
    stats == p.inner_text("#stats")
    and answers == p.locator(".answer").all_text_contents()
)
p.click("#resetFilters")
assert "35,371" in p.inner_text("#stats")
p.click("#mode")
assert p.locator("html.dark").count() == 1
assert fixed == p.inner_html("#analysis")
print("Filter isolation, restore, map, sliders, reset and theme passed")
p.goto("http://127.0.0.1:3000/")
p.wait_for_selector("#table tr")
for i, k, x in [
    (7, "exact", 2),
    (8, "to", 300000),
    (9, "period", 2024),
    (10, "minimum", 4),
]:
    answer = f"#result{i} .answer"
    chart = f"#result{i} figure"
    old = p.inner_text(answer), p.inner_html(chart)
    (pick if i in (7, 9) else fill)(k, x)
    assert old[0] != p.inner_text(answer) and old[1] != p.inner_html(chart)
    assert fixed == p.inner_html("#analysis")
for w in [320, 360, 370, 375, 390, 414, 600, 768, 820, 921, 1024, 1440]:
    p.set_viewport_size({"width": w, "height": 900})
    assert p.evaluate("document.documentElement.scrollWidth") <= w
    assert p.evaluate("""()=>{
      const pins=Array.from(document.querySelectorAll('.pin'),x=>x.getBoundingClientRect())
      return pins.every((r,i)=>r.width>=24 && r.height>=24 &&
        pins.slice(i+1).every(t=>t.right<=r.left || t.left>=r.right || t.bottom<=r.top || t.top>=r.bottom))
    }"""), w
# Verify keyboard-only access, including entry and exit from a chart.
p.set_viewport_size(dict(width=390, height=740))
p.goto("http://127.0.0.1:3000/")
p.wait_for_selector("#table tr")
p.mouse.move(0, 0)
press = p.keyboard.press
press("Tab")
assert p.locator(".skip:focus-visible").count()
press("Enter")
press("Tab")
assert p.locator("#area:focus-visible").count()
p.locator("#jump summary").focus()
press("Enter")
press("Escape")
assert p.locator("#jump summary:focus").count()
press("Enter")
for _ in range(15):
    press("Tab")
assert p.locator('#directory a[href="#q10"]:focus').count()
press("Enter")
press("Tab")
assert p.locator("#campus:focus-visible").count()
for _ in range(3):
    press("Tab")
assert p.locator("#q10 .mark:first-child:focus-visible").count()
press("ArrowDown")
assert p.locator("#q10 .mark:nth-child(2):focus-visible").count()
press("End")
assert p.locator("#q10 .mark:focus").get_attribute("data-tip").startswith("15 to")
press("Home")
press("Tab")
assert not p.locator("#q10 :focus").count()
print("Keyboard-only jump, skip, Escape and chart navigation passed")

# Substitute distances only inside this test page. No files are changed.
assert (
    db.execute(
        "select count(*) from home_sales where miles_to_campus is null"
    ).fetchone()[0]
    == 0
)
assert p.evaluate(
    """()=>readSales('miles_to_campus,sale_date\\n,2025-01-01\\n0,2025-01-01\\ninvalid,2025-01-01').map(x=>x.miles)"""
) == [None, 0, None]
for distances in [[None, None], [None, 0, 5.5], [1.2, 3.3], [9.3, 10.6], [15.1]]:
    p.evaluate(
        """distances=>{
 const base=scope.find(x=>x.campus===val('campus') && x.beds>=3 && x.price<=400000)
 scope=distances.map(miles=>({...base,miles}))
 el('budget').dispatchEvent(new Event('input'))
 }""",
        distances,
    )
    result = p.evaluate("query(10)")
    measured = [n for n in distances if n is not None]
    assert result["n"] == len(distances) and sum(result["bins"]) == len(measured)
    if not measured:
        assert (
            "No distances" in p.inner_text("#result10")
            and not p.locator("#q10 figure").count()
        )
        continue
    expected = statistics.median(measured)
    assert math.isclose(expected, result["v"])
    if None in distances:
        assert "Missing distances: 1" in p.inner_text("#result10")
    for width in [320, 390, 768, 1024, 1440]:
        p.set_viewport_size(dict(width=width, height=900))
        delta = p.evaluate(
            """value=>{
   const line=document.querySelector('#q10 .medianLine').getBoundingClientRect()
   const bin=document.querySelectorAll('#q10 .mark')[Math.floor(value)].getBoundingClientRect()
   const fraction=value-Math.floor(value)
   return line.width>line.height ? line.y+line.height/2-(bin.y+bin.height*fraction) : line.x+line.width/2-(bin.x+bin.width*fraction)
  }""",
            expected,
        )
        assert abs(delta) < 0.5, (width, expected, delta)
print("Q10 missing values and 20 bin-relative marker placements passed")

assert not errors, errors
print("All four answers and charts updated. No page errors or horizontal overflow.")
browser.close()
db.close()
pw.stop()
