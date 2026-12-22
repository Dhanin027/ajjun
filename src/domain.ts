export type Client = {
  id: string;
  name: string;
  contact: string;
  email: string;
  phone: string;
  city: string;
  notes: string;
};
export type Item = {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  rate: number;
  stock: number;
  reorder: number;
};
export type Line = {
  itemId: string;
  name: string;
  unit: string;
  quantity: number;
  rate: number;
  tax: number;
};
export type Order = {
  id: string;
  number: string;
  clientId: string;
  date: string;
  due: string;
  lines: Line[];
  status: "Draft" | "Confirmed" | "Processing" | "Delivered" | "Cancelled";
  notes: string;
};
export type Invoice = {
  id: string;
  number: string;
  clientId: string;
  date: string;
  due: string;
  lines: Line[];
  status: "Draft" | "Pending" | "Paid" | "Void";
  orderId?: string;
  notes: string;
};
export const stages = ["New", "Qualified", "Proposal", "Won", "Lost"] as const;
export type LeadStage = (typeof stages)[number];
export type Lead = {
  id: string;
  company: string;
  contact: string;
  email: string;
  phone: string;
  source: string;
  owner: string;
  value: number;
  stage: LeadStage;
  nextFollowUp: string;
  notes: string;
  clientId?: string;
  history: { id: string; date: string; text: string }[];
};
export type State = {
  leads: Lead[];
  clients: Client[];
  items: Item[];
  orders: Order[];
  invoices: Invoice[];
  company: string;
  events: { id: string; text: string; date: string }[];
  sequence: { order: number; invoice: number };
};
export const STORE = "ajjun-tex-crm-v1";
export const uid = () => crypto.randomUUID();
export const today = () => new Date().toISOString().slice(0, 10);
export const dateAfter = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function totals(lines: Line[]) {
  const subtotal = cents(
    lines.reduce((s, l) => s + cents(l.quantity * l.rate), 0),
  );
  const tax = cents(
    lines.reduce(
      (s, l) => s + cents((cents(l.quantity * l.rate) * l.tax) / 100),
      0,
    ),
  );
  return { subtotal, tax, total: cents(subtotal + tax) };
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
export const invoiceStatus = (inv: Invoice) =>
  inv.status === "Pending" && inv.due < today() ? "Overdue" : inv.status;
export function seed(): State {
  const clients: Client[] = [
    {
      id: "c1",
      name: "Sample Loom Works",
      contact: "Demo contact",
      email: "loom@example.com",
      phone: "",
      city: "Coimbatore",
      notes: "Synthetic textile buyer",
    },
    {
      id: "c2",
      name: "Sample Fabric Traders",
      contact: "Demo contact",
      email: "fabric@example.com",
      phone: "",
      city: "Tiruppur",
      notes: "Synthetic wholesale buyer",
    },
    {
      id: "c3",
      name: "Sample Apparel Studio",
      contact: "Demo contact",
      email: "apparel@example.com",
      phone: "",
      city: "Erode",
      notes: "Synthetic garment buyer",
    },
  ];
  const items: Item[] = [
    {
      id: "i1",
      name: "Cotton yarn 40s",
      sku: "YRN-040",
      category: "Yarn",
      unit: "kg",
      rate: 285,
      stock: 420,
      reorder: 80,
    },
    {
      id: "i2",
      name: "Cotton woven fabric",
      sku: "FAB-001",
      category: "Fabric",
      unit: "m",
      rate: 160,
      stock: 850,
      reorder: 150,
    },
    {
      id: "i3",
      name: "Dyed cotton fabric",
      sku: "FAB-002",
      category: "Fabric",
      unit: "m",
      rate: 210,
      stock: 105,
      reorder: 120,
    },
    {
      id: "i4",
      name: "Polyester yarn",
      sku: "YRN-020",
      category: "Yarn",
      unit: "kg",
      rate: 135,
      stock: 360,
      reorder: 70,
    },
  ];
  const lines: Line[] = [
    {
      itemId: "i1",
      name: items[0].name,
      unit: "kg",
      quantity: 40,
      rate: 285,
      tax: 5,
    },
  ];
  const orders: Order[] = [
    {
      id: "o1",
      number: "SO-001",
      clientId: "c1",
      date: dateAfter(-5),
      due: dateAfter(7),
      status: "Confirmed",
      lines,
      notes: "Sample order; stock already reserved",
    },
    {
      id: "o2",
      number: "SO-002",
      clientId: "c2",
      date: dateAfter(-2),
      due: dateAfter(10),
      status: "Draft",
      lines: [
        {
          itemId: "i2",
          name: items[1].name,
          unit: "m",
          quantity: 100,
          rate: 160,
          tax: 5,
        },
      ],
      notes: "",
    },
  ];
  const invoices: Invoice[] = [
    {
      id: "v1",
      number: "INV-001",
      clientId: "c1",
      date: dateAfter(-4),
      due: dateAfter(10),
      lines,
      status: "Pending",
      orderId: "o1",
      notes: "Sample invoice",
    },
  ];
  return {
    leads: [
      {
        id: "l1",
        company: "Sample Knitwear Buyer",
        contact: "Demo contact",
        email: "knitwear@example.com",
        phone: "",
        source: "Trade enquiry",
        owner: "Sales team",
        value: 85000,
        stage: "Qualified",
        nextFollowUp: dateAfter(2),
        notes: "Enquired about cotton yarn.",
        history: [],
      },
      {
        id: "l2",
        company: "Sample Export House",
        contact: "Demo contact",
        email: "export@example.com",
        phone: "",
        source: "Website",
        owner: "Sales team",
        value: 125000,
        stage: "Proposal",
        nextFollowUp: dateAfter(-1),
        notes: "Follow up on sample fabric quote.",
        history: [],
      },
      {
        id: "l3",
        company: "Sample Weaving Unit",
        contact: "",
        email: "",
        phone: "",
        source: "Referral",
        owner: "Sales team",
        value: 42000,
        stage: "New",
        nextFollowUp: dateAfter(5),
        notes: "",
        history: [],
      },
    ],
    clients,
    items,
    orders,
    invoices,
    company: "Ajjun Tex",
    sequence: { order: 2, invoice: 1 },
    events: [
      { id: "e1", text: "Demo invoice INV-001 issued", date: dateAfter(-4) },
      {
        id: "e2",
        text: "Demo sales order SO-002 created",
        date: dateAfter(-2),
      },
    ],
  };
}
export function record(s: State, text: string): State {
  return {
    ...s,
    events: [{ id: uid(), text, date: today() }, ...s.events].slice(0, 100),
  };
}
export function validateLines(
  s: State,
  clientId: string,
  lines: Line[],
  date: string,
  due: string,
) {
  if (!s.clients.some((c) => c.id === clientId))
    throw Error("Choose a valid client.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(due) ||
    due < date
  )
    throw Error("Due date must be on or after the document date.");
  if (
    !lines.length ||
    lines.some(
      (l) =>
        !s.items.some((i) => i.id === l.itemId) ||
        !Number.isFinite(l.quantity) ||
        l.quantity <= 0 ||
        !Number.isFinite(l.rate) ||
        l.rate < 0 ||
        !Number.isFinite(l.tax) ||
        l.tax < 0 ||
        l.tax > 100,
    )
  )
    throw Error(
      "Add at least one valid item with positive quantity, non-negative rate and a tax rate from 0 to 100.",
    );
}
export function saveClient(s: State, c: Client): State {
  if (!c.name.trim()) throw Error("Client name is required.");
  if (c.email && !/^\S+@\S+\.\S+$/.test(c.email))
    throw Error("Enter a valid email.");
  if (
    s.clients.some(
      (x) =>
        x.id !== c.id &&
        x.name.trim().toLowerCase() === c.name.trim().toLowerCase(),
    )
  )
    throw Error("A client with that name already exists.");
  return record(
    {
      ...s,
      clients: [
        ...s.clients.filter((x) => x.id !== c.id),
        { ...c, name: c.name.trim() },
      ],
    },
    "Saved client " + c.name,
  );
}
export function saveItem(s: State, i: Item): State {
  if (
    !i.name.trim() ||
    !i.sku.trim() ||
    !i.unit.trim() ||
    [i.rate, i.stock, i.reorder].some((n) => !Number.isFinite(n) || n < 0)
  )
    throw Error(
      "Name, SKU, unit and non-negative numeric values are required.",
    );
  if (
    s.items.some(
      (x) =>
        x.id !== i.id &&
        x.sku.trim().toLowerCase() === i.sku.trim().toLowerCase(),
    )
  )
    throw Error("SKU already exists.");
  return record(
    {
      ...s,
      items: [
        ...s.items.filter((x) => x.id !== i.id),
        { ...i, name: i.name.trim(), sku: i.sku.trim() },
      ],
    },
    "Saved item " + i.sku,
  );
}
export function deleteMaster(
  s: State,
  entity: "clients" | "items",
  id: string,
): State {
  const docs = [...s.orders, ...s.invoices];
  if (
    (entity === "clients" &&
      (docs.some((d) => d.clientId === id) ||
        s.leads.some((l) => l.clientId === id))) ||
    (entity === "items" &&
      docs.some((d) => d.lines.some((l) => l.itemId === id)))
  )
    throw Error(
      "This record is referenced by a document and cannot be deleted.",
    );
  return record(
    { ...s, [entity]: s[entity].filter((x) => x.id !== id) },
    "Removed unreferenced " + (entity === "clients" ? "client" : "item"),
  );
}
export type DocInput = {
  clientId: string;
  date: string;
  due: string;
  lines: Line[];
  notes: string;
};
export function createOrder(s: State, d: DocInput): State {
  validateLines(s, d.clientId, d.lines, d.date, d.due);
  const n = s.sequence.order + 1;
  const number = "SO-" + String(n).padStart(3, "0");
  return record(
    {
      ...s,
      sequence: { ...s.sequence, order: n },
      orders: [{ ...d, id: uid(), number, status: "Draft" }, ...s.orders],
    },
    "Created " + number,
  );
}
export function editDraft(
  s: State,
  kind: "sales" | "invoices",
  id: string,
  d: DocInput,
): State {
  const doc = (kind === "sales" ? s.orders : s.invoices).find(
    (o) => o.id === id,
  );
  if (!doc || doc.status !== "Draft")
    throw Error("Only draft documents can be edited.");
  if (kind === "invoices" && (doc as Invoice).orderId)
    throw Error("Order-linked invoices preserve the original order lines.");
  validateLines(s, d.clientId, d.lines, d.date, d.due);
  return record(
    kind === "sales"
      ? {
          ...s,
          orders: s.orders.map((o) => (o.id === id ? { ...o, ...d } : o)),
        }
      : {
          ...s,
          invoices: s.invoices.map((i) => (i.id === id ? { ...i, ...d } : i)),
        },
    "Updated draft " + doc.number,
  );
}
export function orderStep(
  s: State,
  id: string,
  target: Order["status"],
): State {
  const order = s.orders.find((o) => o.id === id);
  if (!order) throw Error("Order not found.");
  const allowed: Record<Order["status"], Order["status"][]> = {
    Draft: ["Confirmed", "Cancelled"],
    Confirmed: ["Processing", "Cancelled"],
    Processing: ["Delivered", "Cancelled"],
    Delivered: [],
    Cancelled: [],
  };
  if (!allowed[order.status].includes(target))
    throw Error("Invalid order transition.");
  if (
    target === "Cancelled" &&
    s.invoices.some((i) => i.orderId === id && i.status !== "Void")
  )
    throw Error("Void the linked invoice before cancelling this order.");
  let items = s.items;
  if (
    target === "Confirmed" ||
    (target === "Cancelled" && order.status !== "Draft")
  ) {
    const qty = new Map<string, number>();
    for (const l of order.lines)
      qty.set(l.itemId, (qty.get(l.itemId) || 0) + l.quantity);
    items = s.items.map((i) => {
      const change = (qty.get(i.id) || 0) * (target === "Confirmed" ? -1 : 1);
      if (i.stock + change < 0) throw Error("Insufficient stock for " + i.name);
      return { ...i, stock: cents(i.stock + change) };
    });
  }
  return record(
    {
      ...s,
      items,
      orders: s.orders.map((o) => (o.id === id ? { ...o, status: target } : o)),
    },
    order.number + " → " + target,
  );
}
export function createInvoice(s: State, d: DocInput, orderId?: string): State {
  if (orderId) {
    const o = s.orders.find((x) => x.id === orderId);
    if (!o || !["Confirmed", "Processing", "Delivered"].includes(o.status))
      throw Error("Confirm the order first.");
    if (s.invoices.some((i) => i.orderId === orderId && i.status !== "Void"))
      throw Error("Order already invoiced.");
    d = { ...d, clientId: o.clientId, lines: o.lines.map((l) => ({ ...l })) };
  }
  validateLines(s, d.clientId, d.lines, d.date, d.due);
  const n = s.sequence.invoice + 1;
  const number = "INV-" + String(n).padStart(3, "0");
  return record(
    {
      ...s,
      sequence: { ...s.sequence, invoice: n },
      invoices: [
        { ...d, id: uid(), number, status: "Draft", orderId },
        ...s.invoices,
      ],
    },
    "Created " + number,
  );
}
export function invoiceStep(
  s: State,
  id: string,
  target: Invoice["status"],
): State {
  const inv = s.invoices.find((i) => i.id === id);
  if (!inv) throw Error("Invoice not found.");
  const allowed: Record<Invoice["status"], Invoice["status"][]> = {
    Draft: ["Pending", "Void"],
    Pending: ["Paid", "Void"],
    Paid: [],
    Void: [],
  };
  if (!allowed[inv.status].includes(target))
    throw Error("Invalid invoice transition.");
  return record(
    {
      ...s,
      invoices: s.invoices.map((i) =>
        i.id === id ? { ...i, status: target } : i,
      ),
    },
    inv.number + " → " + target,
  );
}
export function summary(s: State) {
  const issued = s.invoices.filter(
    (i) => i.status === "Pending" || i.status === "Paid",
  );
  return {
    billed: issued.reduce((t, i) => t + totals(i.lines).total, 0),
    receivables: issued
      .filter((i) => i.status === "Pending")
      .reduce((t, i) => t + totals(i.lines).total, 0),
    paid: issued
      .filter((i) => i.status === "Paid")
      .reduce((t, i) => t + totals(i.lines).total, 0),
    openOrders: s.orders.filter((o) =>
      ["Confirmed", "Processing"].includes(o.status),
    ).length,
    lowStock: s.items.filter((i) => i.stock <= i.reorder).length,
  };
}
export function csv(rows: (string | number)[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          let a = String(v);
          if (typeof v === "string" && /^[=+@\-\t\r]/.test(a)) a = "'" + a;
          return '"' + a.replace(/"/g, '""') + '"';
        })
        .join(","),
    )
    .join("\n");
}

export type LeadInput = Omit<Lead, "clientId" | "history">;
export function saveLead(s: State, input: LeadInput): State {
  if (
    !input.company.trim() ||
    !Number.isFinite(input.value) ||
    input.value < 0 ||
    !stages.includes(input.stage)
  )
    throw Error(
      "Provide a company, valid stage and non-negative potential value.",
    );
  if (input.email && !/^\S+@\S+\.\S+$/.test(input.email))
    throw Error("Enter a valid email.");
  const old = s.leads.find((l) => l.id === input.id);
  if (old?.clientId && input.stage !== "Won")
    throw Error("Converted leads must remain won.");
  const lead: Lead = {
    ...input,
    company: input.company.trim(),
    clientId: old?.clientId,
    history: [
      {
        id: uid(),
        date: today(),
        text: old ? "Updated lead (" + input.stage + ")" : "Lead created",
      },
      ...(old?.history || []),
    ],
  };
  return record(
    { ...s, leads: [lead, ...s.leads.filter((l) => l.id !== lead.id)] },
    "Saved lead " + lead.company,
  );
}
export function logFollowUp(
  s: State,
  id: string,
  text: string,
  nextFollowUp: string,
): State {
  const lead = s.leads.find((l) => l.id === id);
  if (!lead) throw Error("Lead not found.");
  if (!text.trim()) throw Error("Describe the follow-up.");
  const update = {
    ...lead,
    nextFollowUp,
    history: [{ id: uid(), date: today(), text: text.trim() }, ...lead.history],
  };
  return record(
    { ...s, leads: s.leads.map((l) => (l.id === id ? update : l)) },
    "Follow-up logged: " + lead.company,
  );
}
export function convertLead(s: State, id: string): State {
  const lead = s.leads.find((l) => l.id === id);
  if (!lead || lead.stage !== "Won")
    throw Error("Mark the lead as won before conversion.");
  if (lead.clientId) throw Error("Lead already converted.");
  const existing = s.clients.find(
    (c) => c.name.trim().toLowerCase() === lead.company.trim().toLowerCase(),
  );
  const clientId = existing?.id || uid();
  const next = existing
    ? s
    : saveClient(s, {
        id: clientId,
        name: lead.company,
        contact: lead.contact,
        email: lead.email,
        phone: lead.phone,
        city: "",
        notes: lead.notes,
      });
  return record(
    {
      ...next,
      leads: next.leads.map((l) =>
        l.id === id
          ? {
              ...l,
              clientId,
              history: [
                { id: uid(), date: today(), text: "Converted to client" },
                ...l.history,
              ],
            }
          : l,
      ),
    },
    "Converted lead " + lead.company,
  );
}
export const pipelineTotal = (s: State) =>
  s.leads
    .filter((l) => !["Won", "Lost"].includes(l.stage))
    .reduce((a, l) => a + l.value, 0);
export const dueFollowUps = (s: State) =>
  s.leads.filter(
    (l) =>
      !["Won", "Lost"].includes(l.stage) &&
      l.nextFollowUp &&
      l.nextFollowUp <= today(),
  );
export function emptyState(): State {
  return {
    company: "Ajjun Tex",
    clients: [],
    items: [],
    orders: [],
    invoices: [],
    leads: [],
    events: [],
    sequence: { order: 0, invoice: 0 },
  };
}
