import { z } from "zod";
import {
  type State,
  saveClient,
  saveItem,
  deleteMaster,
  createOrder,
  createInvoice,
  orderStep,
  invoiceStep,
  editDraft,
  record,
  seed,
  saveLead,
  logFollowUp,
  convertLead,
  stages,
} from "./domain.ts";
const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/);
const short = z.string().max(200);
const name = short.trim().min(1);
const notes = z.string().max(5000);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((x) => {
    const d = new Date(x + "T00:00:00Z");
    return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === x;
  }, "Invalid date");
const nextDate = z.union([z.literal(""), date]);
const number = z.number().finite().min(0).max(1e9);
const email = z.union([z.literal(""), z.string().email().max(254)]);
const client = z
  .object({ id, name, contact: short, email, phone: short, city: short, notes })
  .strict();
const item = z
  .object({
    id,
    name,
    sku: name,
    category: name,
    unit: name,
    rate: number,
    stock: number,
    reorder: number,
  })
  .strict();
const line = z
  .object({
    itemId: id,
    name: short,
    unit: short,
    quantity: number.positive(),
    rate: number,
    tax: number.max(100),
  })
  .strict();
const doc = z
  .object({
    clientId: id,
    date,
    due: date,
    lines: z.array(line).min(1).max(100),
    notes,
  })
  .strict();
const lead = z
  .object({
    id,
    company: name,
    contact: short,
    email,
    phone: short,
    source: short,
    owner: short,
    value: number,
    stage: z.enum(stages),
    nextFollowUp: nextDate,
    notes,
  })
  .strict();
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("saveClient"), data: client }).strict(),
  z.object({ type: z.literal("saveItem"), data: item }).strict(),
  z
    .object({
      type: z.literal("deleteMaster"),
      entity: z.enum(["clients", "items"]),
      id,
    })
    .strict(),
  z.object({ type: z.literal("createOrder"), data: doc }).strict(),
  z
    .object({
      type: z.literal("createInvoice"),
      data: doc,
      orderId: id.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("editDraft"),
      kind: z.enum(["sales", "invoices"]),
      id,
      data: doc,
    })
    .strict(),
  z
    .object({
      type: z.literal("orderStep"),
      id,
      target: z.enum([
        "Draft",
        "Confirmed",
        "Processing",
        "Delivered",
        "Cancelled",
      ]),
    })
    .strict(),
  z
    .object({
      type: z.literal("invoiceStep"),
      id,
      target: z.enum(["Draft", "Pending", "Paid", "Void"]),
    })
    .strict(),
  z.object({ type: z.literal("saveLead"), data: lead }).strict(),
  z
    .object({
      type: z.literal("followUp"),
      id,
      text: notes.trim().min(1),
      nextFollowUp: nextDate,
    })
    .strict(),
  z.object({ type: z.literal("convertLead"), id }).strict(),
  z.object({ type: z.literal("company"), name }).strict(),
  z.object({ type: z.literal("resetDemo") }).strict(),
]);
export type Action = z.infer<typeof actionSchema>;
export function execute(
  s: State,
  raw: unknown,
  mode: "demo" | "secure" = "demo",
): State {
  const a = actionSchema.parse(raw);
  switch (a.type) {
    case "saveClient":
      return saveClient(s, a.data);
    case "saveItem":
      return saveItem(s, a.data);
    case "deleteMaster":
      return deleteMaster(s, a.entity, a.id);
    case "createOrder":
      return createOrder(s, a.data);
    case "createInvoice":
      return createInvoice(s, a.data, a.orderId);
    case "editDraft":
      return editDraft(s, a.kind, a.id, a.data);
    case "orderStep":
      return orderStep(s, a.id, a.target);
    case "invoiceStep":
      return invoiceStep(s, a.id, a.target);
    case "saveLead":
      return saveLead(s, a.data);
    case "followUp":
      return logFollowUp(s, a.id, a.text, a.nextFollowUp);
    case "convertLead":
      return convertLead(s, a.id);
    case "company":
      return record({ ...s, company: a.name }, "Updated business name");
    case "resetDemo":
      if (mode !== "demo")
        throw Error("Demo reset is unavailable in secure mode.");
      return seed();
  }
}
export type Role = "admin" | "staff" | "viewer";
export function permitted(role: Role, a: Action): boolean {
  if (a.type === "resetDemo") return false;
  if (role === "viewer") return false;
  if (["company", "deleteMaster"].includes(a.type)) return role === "admin";
  return role === "admin" || role === "staff";
}
