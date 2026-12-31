# HarborLend demo dashboard

This is a local, fictional dashboard for a digital lending app. It does not use real customer data and does not call an external API.

## How to run

From this folder, start a local web server, then open the address it prints.

```bash
ruby -run -e httpd . -p 8766
```

Then visit [http://127.0.0.1:8766/](http://127.0.0.1:8766/).

A local server is required because the dashboard loads `data/metrics.json` with `fetch`.

## Data file

The demo dataset is:

`data/metrics.json`

It covers **90 days**, from **2026-10-03** to **2026-12-31**. Each row is one date, one marketing channel, and one customer segment.

To rebuild the same style of demo data:

```bash
ruby scripts/generate_data.rb
```

## Fields

| Field | Meaning |
| --- | --- |
| `date` | Calendar day |
| `channel` | Paid search, Paid social, Organic search, Email, or Partner |
| `segment` | Mass market, Near-prime, or Prime |
| `impressions` | Ad or offer views |
| `clicks` | Clicks on those impressions |
| `applicationsStarted` | Loan applications started |
| `applicationsCompleted` | Applications finished |
| `offersMade` | Credit offers issued to applicants |
| `offersAccepted` | Offers the customer accepted |
| `loansIssued` | Loans funded |
| `activeUsers` | Users active that day in that slice |
| `returningUsers` | Active users who had used HarborLend before |

## Metric formulas

These definitions are used everywhere in the dashboard:

- **CTR** = clicks / impressions
- **Application rate** = applications started / clicks
- **RR (response rate)** = applications started / impressions
- **Offer rate** = offers made / applications completed
- **Take rate** = offers accepted / offers made
- **Issuance rate** = loans issued / offers accepted
- **CR (conversion rate)** = loans issued / applications started

Percentages are shown with one decimal place. CR and RR (response rate) use two decimals because they are smaller rates.

The funnel view uses these stages, in order: **Impressions → Clicks → Apps → Offer rate → Take rate → Issuances**.

The daily trend chart can plot counts and every named rate: CTR, application rate, RR (response rate), offer rate, take rate, issuance rate, and CR. Counts use the left axis. Rates use a percentage axis.

The channel and customer-segment breakdown is shown as grouped bar charts. Use the metric chips to compare Impressions, Clicks, Apps, Issuances, RR (response rate), Offer rate, Take rate, Issuance, or CR. The charts follow the date, channel, and segment filters.

## Assumptions

- All numbers are invented for demo purposes.
- Counts are internally consistent:
  - clicks ≤ impressions
  - applications started ≤ clicks
  - applications completed ≤ applications started
  - offers made ≤ applications completed
  - offers accepted ≤ offers made
  - loans issued ≤ offers accepted
  - returning users ≤ active users
- Weekends have fewer impressions and clicks.
- A campaign from **2026-11-12** to **2026-11-28** raises impressions and clicks, but lowers application completion.
- An application-flow improvement starting **2026-12-10** raises completed applications.
- Offer take rate and issuance rate vary by customer segment and channel. Prime and Partner/Email slices convert more strongly than Mass market or Paid social.
- Rates are kept in typical digital-lending ranges:
  - CTR is about 1% on paid social and about 3% to 6% on search and email.
  - Application rate is lower on paid social than on search, organic, or email.
  - RR (response rate = applications started / impressions) stays well below 1% for most slices.
  - CR (loans / applications started) is lower for Mass market than for Prime, and stays near 10% to 22% in normal slices.
  - Offer rate, take rate, and issuance rate stay between roughly 35% and 85%, depending on segment and channel.
- `activeUsers` and `returningUsers` remain in the dataset. RR is response rate, calculated as applications started / impressions.

## Project files

- `index.html` — page shell
- `css/dashboard.css` — layout and styling
- `js/metrics.js` — filters, formulas, and trend explanation rules
- `js/app.jsx` — dashboard UI
- `data/metrics.json` — local demo dataset
