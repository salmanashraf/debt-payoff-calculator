import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate, compare, payoffOrder, debtFreeDate, underwater, NEVER } from "../src/payoff.mjs";

test("zero-interest debt is paid off in balance / payment months with no interest", () => {
  const p = simulate([{ balance: 1000, apr: 0, minimumPayment: 100 }], 0, "avalanche");
  assert.equal(p.months, 10);
  assert.equal(p.totalInterest, 0);
  assert.equal(p.totalPaid, 1000);
  assert.equal(p.balances.length, 11);
  assert.equal(p.balances.at(-1), 0);
});

test("$5,000 at 24% APR with a fixed $150 a month takes 4 years 8 months", () => {
  const p = simulate([{ balance: 5000, apr: 24, minimumPayment: 150 }], 0, "avalanche");
  assert.equal(p.months, 56);
  assert.ok(p.totalInterest > 3000 && p.totalInterest < 3400, `interest ${p.totalInterest}`);
  assert.equal(Math.round((p.totalPaid - p.totalInterest) * 100) / 100, 5000);
});

test("extra payment finishes sooner and costs less interest", () => {
  const debts = [{ balance: 5000, apr: 24, minimumPayment: 150 }];
  const base = simulate(debts, 0);
  const extra = simulate(debts, 100);
  assert.ok(extra.months < base.months);
  assert.ok(extra.totalInterest < base.totalInterest);
});

test("payment that never covers interest returns NEVER", () => {
  const p = simulate([{ balance: 10000, apr: 30, minimumPayment: 200 }], 0);
  assert.equal(p.months, NEVER);
  assert.equal(underwater([{ balance: 10000, apr: 30, minimumPayment: 200 }]).length, 1);
});

const debts = [
  { name: "Visa", balance: 6000, apr: 24.99, minimumPayment: 150 },
  { name: "Store card", balance: 900, apr: 29.99, minimumPayment: 35 },
  { name: "Car loan", balance: 12000, apr: 6.5, minimumPayment: 280 },
  { name: "Medical", balance: 400, apr: 0, minimumPayment: 25 },
];

test("payoff order: snowball smallest balance first, avalanche highest APR first", () => {
  assert.deepEqual(payoffOrder(debts, "snowball"), [3, 1, 0, 2]);
  assert.deepEqual(payoffOrder(debts, "avalanche"), [1, 0, 2, 3]);
});

test("avalanche never costs more interest than snowball", () => {
  const r = compare(debts, 200);
  assert.ok(r.avalanche.totalInterest <= r.snowball.totalInterest);
  assert.ok(r.snowball.months > 0 && r.avalanche.months > 0);
});

test("snowball clears the smallest debt first", () => {
  const r = simulate(debts, 200, "snowball");
  assert.equal(r.payoffs[0].name, "Medical");
});

test("both strategies beat minimums only", () => {
  const r = compare(debts, 200);
  assert.ok(r.snowball.months < r.minimums.months);
  assert.ok(r.avalanche.totalInterest < r.minimums.totalInterest);
});

test("debt-free date is months after the start month", () => {
  const d = debtFreeDate(14, new Date(2026, 11, 6));
  assert.equal(d.getFullYear(), 2028);
  assert.equal(d.getMonth(), 1);
  assert.equal(debtFreeDate(NEVER), null);
});

test("rejects bad input", () => {
  assert.throws(() => simulate([{ balance: -1, apr: 10, minimumPayment: 10 }]), RangeError);
  assert.throws(() => simulate([{ balance: 100, apr: 10, minimumPayment: 10 }], -5), RangeError);
});
