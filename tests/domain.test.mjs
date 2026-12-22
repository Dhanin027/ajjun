import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  totals,
  saveClient,
  saveItem,
  createOrder,
  orderStep,
  createInvoice,
  invoiceStep,
  deleteMaster,
  summary,
  today,
  dateAfter,
  csv,
} from "../src/domain.ts";
const doc = (s, qty = 10) => ({
  clientId: "c1",
  date: today(),
  due: dateAfter(10),
  notes: "test",
  lines: [
    {
      itemId: "i1",
      name: s.items[0].name,
      unit: "kg",
      quantity: qty,
      rate: 100,
      tax: 5,
    },
  ],
});
test("totals calculate tax correctly", () =>
  assert.deepEqual(totals(doc(seed()).lines), {
    subtotal: 1000,
    tax: 50,
    total: 1050,
  }));
test("reject missing client, invalid tax, negative quantity and dates", () => {
  const s = seed();
  assert.throws(() => createOrder(s, { ...doc(s), clientId: "wrong" }));
  assert.throws(() => createOrder(s, { ...doc(s), due: dateAfter(-1) }));
  assert.throws(() => createOrder(s, doc(s, -1)));
  assert.throws(() =>
    createOrder(s, { ...doc(s), lines: [{ ...doc(s).lines[0], tax: 101 }] }),
  );
});
test("normalized duplicate SKU and customer rejected", () => {
  const s = seed();
  assert.throws(() =>
    saveItem(s, {
      ...s.items[0],
      id: "new",
      sku: s.items[0].sku.toLowerCase(),
    }),
  );
  assert.throws(() =>
    saveClient(s, {
      ...s.clients[0],
      id: "new",
      name: " " + s.clients[0].name + " ",
    }),
  );
});
test("draft order does not reserve; confirm reserves, cancel releases", () => {
  const s = seed();
  let n = createOrder(s, doc(s));
  let id = n.orders[0].id;
  assert.equal(n.items[0].stock, s.items[0].stock);
  n = orderStep(n, id, "Confirmed");
  assert.equal(n.items[0].stock, s.items[0].stock - 10);
  assert.throws(() => orderStep(n, id, "Confirmed"));
  n = orderStep(n, id, "Cancelled");
  assert.equal(n.items[0].stock, s.items[0].stock);
});
test("quantity across repeated lines aggregated, insufficient stock leaves state intact", () => {
  const s = seed();
  const d = doc(s, 300);
  const n = createOrder(s, { ...d, lines: [...d.lines, ...d.lines] });
  assert.throws(() => orderStep(n, n.orders[0].id, "Confirmed"));
  assert.equal(n.items[0].stock, s.items[0].stock);
});
test("confirm, process, deliver, create invoice, issue, record paid", () => {
  let s = seed();
  s = createOrder(s, doc(s));
  const id = s.orders[0].id;
  s = orderStep(s, id, "Confirmed");
  s = orderStep(s, id, "Processing");
  s = orderStep(s, id, "Delivered");
  s = createInvoice(s, doc(s), id);
  const iid = s.invoices[0].id;
  assert.throws(() => createInvoice(s, doc(s), id));
  s = invoiceStep(s, iid, "Pending");
  const before = summary(s);
  s = invoiceStep(s, iid, "Paid");
  assert.equal(summary(s).receivables, before.receivables - 1050);
  assert.equal(summary(s).paid, before.paid + 1050);
  assert.throws(() => invoiceStep(s, iid, "Paid"));
});
test("cannot cancel invoiced order or delete linked master records", () => {
  const s = seed();
  assert.throws(() => orderStep(s, "o1", "Cancelled"));
  assert.throws(() => deleteMaster(s, "clients", "c1"));
  assert.throws(() => deleteMaster(s, "items", "i1"));
});
test("CSV quotes and shields formula-like text", () =>
  assert.equal(csv([["=SUM(A1)", 'a"b', 42]]), '"\'=SUM(A1)","a""b","42"'));
test("persistent JSON round-trip preserves computed totals", () => {
  const s = seed();
  assert.deepEqual(summary(JSON.parse(JSON.stringify(s))), summary(s));
});
test("draft edits preserve document number and reject issued changes", async () => {
  const { editDraft } = await import("../src/domain.ts");
  let s = seed();
  s = createOrder(s, doc(s));
  let id = s.orders[0].id,
    num = s.orders[0].number;
  s = editDraft(s, "sales", id, doc(s, 25));
  assert.equal(s.orders[0].number, num);
  assert.equal(s.orders[0].lines[0].quantity, 25);
  s = orderStep(s, id, "Confirmed");
  assert.throws(() => editDraft(s, "sales", id, doc(s, 1)));
});
test("lead pipeline: follow-up history, won conversion and referential integrity", async () => {
  const { saveLead, logFollowUp, convertLead, dueFollowUps, pipelineTotal } =
    await import("../src/domain.ts");
  let s = seed();
  assert(pipelineTotal(s) > 0);
  assert(dueFollowUps(s).length >= 1);
  const { clientId, history, ...lead } = s.leads[0];
  assert.throws(() => convertLead(s, lead.id));
  s = logFollowUp(s, lead.id, "Discussed textile requirements", dateAfter(5));
  assert.equal(
    s.leads.find((l) => l.id === lead.id).history[0].text,
    "Discussed textile requirements",
  );
  s = saveLead(s, { ...lead, stage: "Won" });
  s = convertLead(s, lead.id);
  const link = s.leads.find((l) => l.id === lead.id).clientId;
  assert(s.clients.some((c) => c.id === link));
  assert.throws(() => convertLead(s, lead.id));
  assert.throws(() => deleteMaster(s, "clients", link));
});

test("client details compute related balances and timeline without cross-client leakage", async () => {
  const { clientInsights } = await import("../src/record-insights.ts");
  const s = seed();
  const c1 = clientInsights(s, "c1");
  assert.ok(c1.orders.length > 0);
  assert.ok(c1.invoices.length > 0);
  assert.ok(c1.orders.every(o => o.clientId === "c1"));
  assert.ok(c1.invoices.every(i => i.clientId === "c1"));
  assert.equal(c1.receivables, c1.invoices.filter(i=>i.status==="Pending").reduce((sum,i)=>sum+totals(i.lines).total,0));
  assert.equal(c1.collected, c1.invoices.filter(i=>i.status==="Paid").reduce((sum,i)=>sum+totals(i.lines).total,0));
  assert.ok(c1.timeline.every(row=>!row.path.includes("/sales/o2")));
  assert.deepEqual(clientInsights(s,"missing"), {orders:[], invoices:[], leads:[], receivables:0, collected:0, timeline:[], openOrders:0});
  assert.deepEqual(c1.timeline.map(r=>r.date), c1.timeline.map(r=>r.date).sort().reverse());
  const linked = {...s, leads: s.leads.map((l,i)=> i===0 ? {...l,clientId:"c1", history:[{id:"h1",date:today(),text:"Sample follow-up"}]} : l)};
  assert.ok(clientInsights(linked,"c1").timeline.some(e=>e.kind==="Lead activity"&&e.detail==="Sample follow-up"));
  assert.ok(!clientInsights(linked,"c2").timeline.some(e=>e.detail==="Sample follow-up"));
});
