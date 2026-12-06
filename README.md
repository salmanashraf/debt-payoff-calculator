# Debt Payoff Calculator: snowball vs avalanche

A free, open-source **debt payoff calculator** in plain JavaScript. Add your credit cards and loans, choose an extra monthly payment, and compare the **debt snowball** and **debt avalanche** methods: your debt-free date, total interest, and which debt gets paid off first.

- **Try it:** [salmanashraf.github.io/debt-payoff-calculator](https://salmanashraf.github.io/debt-payoff-calculator/)
- **Full web calculator** (more charts, shareable plans, currencies): [salmanashraf.org/debt-payoff](https://salmanashraf.org/debt-payoff/)
- **Android app** (payment reminders, what-if simulator, progress tracking): [Debt Payoff Planner on Google Play](https://play.google.com/store/apps/details?id=com.debtfreecoach.app&referrer=utm_source%3Dgithub%26utm_medium%3Dreadme)

Zero dependencies, about 150 lines of math, runs in the browser and in Node.js 18+. Nothing you type leaves the page.

## Features

- **Debt snowball:** smallest balance first, for quick wins.
- **Debt avalanche:** highest interest rate first, for the least interest.
- **Minimums only:** the baseline, so you can see what an extra payment saves.
- **Rollover:** when a debt is paid off, its minimum payment moves to the next one.
- Month-by-month balances, payoff month for each debt, total interest and total paid.
- Detects plans that never finish (a minimum that doesn't cover the interest).

## Use it as a library

Copy [`src/payoff.mjs`](src/payoff.mjs) into your project (it has no dependencies), then:

```js
import { compare, simulate, debtFreeDate, NEVER } from "./payoff.mjs";

const debts = [
  { name: "Visa",         balance: 6000,  apr: 24.99, minimumPayment: 150 },
  { name: "Medical bill", balance: 1200,  apr: 0,     minimumPayment: 40  },
  { name: "Car loan",     balance: 12000, apr: 6.5,   minimumPayment: 280 },
];

const { snowball, avalanche, minimums } = compare(debts, 200); // $200 extra a month

avalanche.months;        // 33
avalanche.totalInterest; // 2875.26
avalanche.payoffs;       // [{ name: "Visa", month: 22 }, { name: "Medical bill", month: 30 }, ...]
debtFreeDate(avalanche.months); // Date of the last payment
```

### API

| Function | Returns |
|---|---|
| `simulate(debts, extra = 0, strategy = "avalanche")` | One plan. `strategy` is `"snowball"`, `"avalanche"` or `"minimums"`. |
| `compare(debts, extra = 0)` | `{ minimums, snowball, avalanche }` |
| `payoffOrder(debts, strategy)` | Indices of `debts` in the order the strategy targets them |
| `debtFreeDate(months, start = new Date())` | The month of the last payment, or `null` for `NEVER` |
| `underwater(debts)` | Debts whose minimum doesn't cover a month of interest |

A plan is `{ strategy, months, totalInterest, totalPaid, balances, payoffs }`. `months` is `NEVER` (-1) when the plan never finishes. `balances[0]` is the starting total and `balances[i]` the total owed after month `i`.

### How the math works

Each month, every debt is charged `balance × APR / 12` in interest (rounded to the cent) and gets its minimum payment. For snowball and avalanche, the monthly budget is the sum of all minimums plus the extra amount; whatever is left after the minimums goes to the target debt. The budget stays the same after a debt is paid off, so its freed-up minimum rolls into the next target.

Real lenders may compound daily or recalculate minimums as the balance falls, so treat the results as estimates. This is not financial advice.

## Run locally

```bash
git clone https://github.com/salmanashraf/debt-payoff-calculator.git
cd debt-payoff-calculator
npm test                 # node --test, no install needed
python3 -m http.server   # then open http://localhost:8000
```

## Related

- [Snowball vs avalanche explained](https://salmanashraf.org/debt-payoff/snowball-vs-avalanche/)
- [Debt snowball calculator](https://salmanashraf.org/debt-payoff/debt-snowball-calculator/)
- [Debt avalanche calculator](https://salmanashraf.org/debt-payoff/debt-avalanche-calculator/)
- [How long to pay off a credit card](https://salmanashraf.org/debt-payoff/how-long-to-pay-off-credit-card/)

## License

[MIT](LICENSE). Made by [SoulApps](https://salmanashraf.org/debt-payoff/), the team behind Debt Payoff Planner.
