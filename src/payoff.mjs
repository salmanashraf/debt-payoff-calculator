// Debt payoff calculator: debt snowball, debt avalanche and minimum-payments-only plans.
// Zero dependencies. Works in the browser (ES module) and in Node.js 18+.
//
// Model
//  - Interest is charged monthly: balance * APR / 12, rounded to the cent.
//  - Every debt gets its minimum payment each month (or the remaining balance, if smaller).
//  - Snowball / avalanche: the monthly budget is the sum of all minimums plus `extra`. Whatever is
//    left after the minimums goes to one target debt at a time. When a debt is paid off, its minimum
//    "rolls over" into the budget for the next target, so the budget never shrinks.
//  - Minimums only: each debt gets just its own minimum, nothing rolls over and `extra` is ignored.

/** `months` value for a plan that never pays off (payments do not cover the interest). */
export const NEVER = -1;

/** Plans longer than this (100 years) are treated as never paid off. */
export const MAX_MONTHS = 1200;

const cents = (n) => Math.round(n * 100) / 100;

/**
 * @typedef {{ name?: string, balance: number, apr: number, minimumPayment: number }} Debt
 *   balance and minimumPayment in currency units, apr in percent (19.99 means 19.99%).
 * @typedef {"snowball" | "avalanche" | "minimums"} Strategy
 * @typedef {{ name: string, month: number }} Payoff  the month (1-based) a debt reaches zero
 * @typedef {{
 *   strategy: Strategy, months: number, totalInterest: number, totalPaid: number,
 *   balances: number[], payoffs: Payoff[]
 * }} Plan
 *   balances[0] is the starting total, balances[i] the total owed after month i.
 */

/**
 * The order in which a strategy targets debts (indices into `debts`).
 * Snowball: smallest balance first (ties: higher APR first).
 * Avalanche: highest APR first (ties: smaller balance first).
 * @param {Debt[]} debts
 * @param {"snowball" | "avalanche"} strategy
 * @returns {number[]}
 */
export function payoffOrder(debts, strategy) {
  const idx = debts.map((_, i) => i);
  return strategy === "snowball"
    ? idx.sort((a, b) => debts[a].balance - debts[b].balance || debts[b].apr - debts[a].apr || a - b)
    : idx.sort((a, b) => debts[b].apr - debts[a].apr || debts[a].balance - debts[b].balance || a - b);
}

/**
 * Simulates one payoff plan month by month.
 * @param {Debt[]} debts
 * @param {number} [extra=0]  paid on top of all minimums each month
 * @param {Strategy} [strategy="avalanche"]
 * @returns {Plan}
 */
export function simulate(debts, extra = 0, strategy = "avalanche") {
  validate(debts, extra);
  const names = debts.map((d, i) => String(d.name ?? "").trim() || `Debt ${i + 1}`);
  const bal = debts.map((d) => cents(d.balance));
  const mins = debts.map((d) => d.minimumPayment);
  const rates = debts.map((d) => d.apr / 1200);
  const order = strategy === "minimums" ? [] : payoffOrder(debts, strategy);
  const budget = strategy === "minimums" ? 0 : mins.reduce((s, m) => s + m, 0) + extra;

  const total = () => cents(bal.reduce((s, b) => s + b, 0));
  const balances = [total()];
  const payoffs = [];
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  while (total() > 0) {
    if (month >= MAX_MONTHS) return neverPlan(strategy, balances, totalInterest, totalPaid, payoffs);
    month++;

    // 1. Interest.
    for (let i = 0; i < bal.length; i++) {
      if (bal[i] <= 0) continue;
      const interest = cents(bal[i] * rates[i]);
      bal[i] = cents(bal[i] + interest);
      totalInterest += interest;
    }

    // 2. Minimum payments.
    let spent = 0;
    for (let i = 0; i < bal.length; i++) {
      if (bal[i] <= 0) continue;
      const pay = Math.min(mins[i], bal[i]);
      bal[i] = cents(bal[i] - pay);
      spent += pay;
    }

    // 3. Whatever is left of the budget goes to the targets, in order.
    let left = cents(budget - spent);
    for (const i of order) {
      if (left <= 0) break;
      if (bal[i] <= 0) continue;
      const pay = Math.min(left, bal[i]);
      bal[i] = cents(bal[i] - pay);
      left = cents(left - pay);
      spent += pay;
    }

    totalPaid += spent;
    for (let i = 0; i < bal.length; i++) {
      if (bal[i] <= 0 && !payoffs.some((p) => p.index === i)) payoffs.push({ index: i, name: names[i], month });
    }
    balances.push(total());

    // A plan whose total keeps growing for a year can never finish.
    if (month >= 12 && balances[month] >= balances[month - 12]) {
      return neverPlan(strategy, balances, totalInterest, totalPaid, payoffs);
    }
  }

  return {
    strategy,
    months: month,
    totalInterest: cents(totalInterest),
    totalPaid: cents(totalPaid),
    balances,
    payoffs: payoffs.map(({ name, month: m }) => ({ name, month: m })),
  };
}

function neverPlan(strategy, balances, totalInterest, totalPaid, payoffs) {
  return {
    strategy,
    months: NEVER,
    totalInterest: cents(totalInterest),
    totalPaid: cents(totalPaid),
    balances,
    payoffs: payoffs.map(({ name, month }) => ({ name, month })),
  };
}

/**
 * Runs all three plans for the same debts.
 * @param {Debt[]} debts
 * @param {number} [extra=0]
 * @returns {{ minimums: Plan, snowball: Plan, avalanche: Plan }}
 */
export function compare(debts, extra = 0) {
  return {
    minimums: simulate(debts, 0, "minimums"),
    snowball: simulate(debts, extra, "snowball"),
    avalanche: simulate(debts, extra, "avalanche"),
  };
}

/**
 * The calendar month of the last payment, `months` payments from `start`.
 * @param {number} months
 * @param {Date} [start=new Date()]
 * @returns {Date | null}  null for a plan that never pays off
 */
export function debtFreeDate(months, start = new Date()) {
  if (months === NEVER) return null;
  return new Date(start.getFullYear(), start.getMonth() + months, 1);
}

/** Debts whose minimum payment does not even cover one month of interest. */
export function underwater(debts) {
  return debts.filter((d) => d.balance > 0 && d.minimumPayment <= cents((d.balance * d.apr) / 1200));
}

function validate(debts, extra) {
  if (!Array.isArray(debts)) throw new TypeError("debts must be an array");
  debts.forEach((d, i) => {
    for (const key of ["balance", "apr", "minimumPayment"]) {
      if (typeof d?.[key] !== "number" || !Number.isFinite(d[key]) || d[key] < 0) {
        throw new RangeError(`debts[${i}].${key} must be a number >= 0`);
      }
    }
  });
  if (typeof extra !== "number" || !Number.isFinite(extra) || extra < 0) {
    throw new RangeError("extra must be a number >= 0");
  }
}
