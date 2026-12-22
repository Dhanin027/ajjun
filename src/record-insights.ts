import { invoiceStatus, totals, type State } from "./domain.ts";

export function clientInsights(state: State, clientId: string) {
  const orders = state.orders.filter((r) => r.clientId === clientId);
  const invoices = state.invoices.filter((r) => r.clientId === clientId);
  const leads = state.leads.filter((r) => r.clientId === clientId);
  const receivables = invoices.filter((r) => r.status === "Pending").reduce((sum, r) => sum + totals(r.lines).total, 0);
  const collected = invoices.filter((r) => r.status === "Paid").reduce((sum, r) => sum + totals(r.lines).total, 0);
  const timeline = [
    ...orders.map((r) => ({ id: "order-"+r.id, date: r.date, kind: "Order", title: r.number, detail: "Order document date", status: r.status, path: "/sales/"+r.id })),
    ...invoices.map((r) => ({ id: "invoice-"+r.id, date: r.date, kind: "Invoice", title: r.number, detail: "Invoice document date", status: invoiceStatus(r), path: "/invoices/"+r.id })),
    ...leads.flatMap((r) => r.history.map((event) => ({ id: "lead-"+r.id+"-"+event.id, date: event.date, kind: "Lead activity", title: r.company, detail: event.text, status: "", path: "/leads/"+r.id }))),
  ].sort((a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { orders, invoices, leads, receivables, collected, timeline, openOrders: orders.filter((r) => !["Delivered", "Cancelled"].includes(r.status)).length };
}
