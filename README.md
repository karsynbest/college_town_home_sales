# College Town Home Sales

[Visit the live site](https://karsynbest.github.io/college_town_home_sales/) · [Read the data description](docs/data_description_sheet.md)

How far does a home budget go near a university? This BDI 475 project compares 18 cities around 11 campuses. The live link serves the version on the main branch.

## Using the site

- **Explore** selects sales by city or campus, sale year, bedroom count, price, distance and basement status. Click a campus on the map, sort the city table or compare two cities under the same non-location filters. Copy the URL to share selections.
- **Q1–Q6** give fixed results for city prices, mean versus median, rank changes, annual price growth, time to contract and property taxes.
- **Q7–Q10** have separate inputs for bedroom-specific prices, market speed in a price range, monthly sales and distance within a campus budget.
- **Insights** examines how the price rule affects Athens and reflects on using a coding agent. **Data and methods** explains eligibility and missing values.

## Keyboard access

Use Tab to enter a chart, arrow keys to read values and Home or End to reach the first or last value. Escape dismisses the tooltip or closes the navigation menu. The distance histogram uses the same one-mile intervals in both layouts. Missing distances count toward qualifying sales but do not enter the median or bins.

## Calculations

Each listing ID represents one sale. The standard range includes both $10,000 and $5,000,000. Q2 includes all prices, Q3 compares both scopes and Q9 uses every dated sale for the selected city and year. Days on market require listing and contract dates. Q6 divides total taxes by total prices for sales with positive tax strictly below 10% of price. Medians, rankings and ties use unrounded data.

## How it works

Built with ChatGPT Codex Cloud using plain HTML, CSS and JavaScript. GitHub Pages serves the repository root without a build step. The browser reads the original CSV, calculates results in sales.js and renders controls and charts in dashboard.js. Independent Python and SQLite checks use the supplied SQLite copy. No dataset files were modified.

The map uses locally rendered [US Atlas](https://github.com/topojson/us-atlas) Census state boundaries and median sale coordinates for each university. [DM Sans](FONT-LICENSE.txt) and [DM Serif Display](DISPLAY-LICENSE.txt) are served locally under the SIL Open Font License.

**Source** — College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Collected March 2026 from public listings. Reported values have not been independently verified against county records.

## Verification

With Python Playwright and Chromium installed, serve the repository root on localhost port 3000 and run `python scripts/verify.py` from the root. This browser test compares the CSV calculations with read-only SQLite queries, exercises scenario inputs and filter restoration, and checks multiple screen widths.
