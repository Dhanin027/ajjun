import {
  HashRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
  useParams,
  Link,
} from "react-router-dom";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  useMemo,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  FileText,
  Users,
  BarChart3,
  Settings,
  Menu,
  X,
  Plus,
  Search,
  Download,
  CheckCircle,
  Layers,
  Target,
  ShieldCheck,
  LogOut,
  List,
  Columns3,
  Clock3,
  ArrowRight,
} from "lucide-react";
import {
  type State,
  type Item,
  type Client,
  type Line,
  type Order,
  type Invoice,
  STORE,
  seed,
  uid,
  today,
  dateAfter,
  totals,
  money,
  invoiceStatus,
  summary,
  csv,
  stages,
  type Lead,
  type LeadStage,
  pipelineTotal,
  dueFollowUps,
  emptyState,
} from "./domain";
import { clientInsights } from "./record-insights";
import type { Action, Role } from "./actions";
import "./crm.css";
const secureMode = import.meta.env.VITE_SECURE_MODE === "true";
type Session = {
  username: string;
  role: Role;
  csrf: string;
  state: State;
  revision: number;
};
async function api(path: string, options: RequestInit = {}) {
  const response = await fetch("/api/" + path, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) {
    const e = new Error(result.error || "Request failed") as Error & {
      status: number;
    };
    e.status = response.status;
    throw e;
  }
  return result;
}

type Store = {
  state: State;
  apply: (action: Action) => Promise<boolean>;
  role: Role;
  secure: boolean;
  logout: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
function useCRM() {
  const c = useContext(Context);
  if (!c) throw Error("No CRM context");
  return c;
}
function initial() {
  try {
    const data = localStorage.getItem(STORE);
    if (data) {
      const p = JSON.parse(data);
      if (
        Array.isArray(p.clients) &&
        Array.isArray(p.items) &&
        Array.isArray(p.orders) &&
        Array.isArray(p.invoices) &&
        p.sequence
      )
        return {
          ...p,
          leads: Array.isArray(p.leads) ? p.leads : seed().leads,
        } as State;
    }
  } catch {
    /* recover default */
  }
  return seed();
}
const navigation = [
  ["/", "Overview", LayoutDashboard],
  ["/leads", "Lead pipeline", Target],
  ["/clients", "Clients", Users],
  ["/items", "Inventory", Package],
  ["/sales", "Sales orders", ShoppingCart],
  ["/invoices", "Invoices", FileText],
  ["/reports", "Reports", BarChart3],
  ["/settings", "Settings", Settings],
] as const;

type SearchResult = {
  label: string;
  detail: string;
  section: string;
  path: string;
};
function RecordSearch({ state }: { state: State }) {
  const [q, Q] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const nav = useNavigate();
  const entries = useMemo<SearchResult[]>(() => {
    const names = new Map(state.clients.map((c) => [c.id, c.name]));
    return [
      ...state.leads.map((l) => ({
        label: l.company,
        detail: l.stage,
        section: "Leads",
        path: "/leads/" + l.id,
      })),
      ...state.clients.map((c) => ({
        label: c.name,
        detail: c.contact,
        section: "Clients",
        path: "/clients/" + c.id,
      })),
      ...state.items.map((i) => ({
        label: i.name,
        detail: i.sku,
        section: "Inventory",
        path: "/items/" + i.id + "/edit",
      })),
      ...state.orders.map((o) => ({
        label: o.number,
        detail: names.get(o.clientId) || "",
        section: "Orders",
        path: "/sales/" + o.id,
      })),
      ...state.invoices.map((i) => ({
        label: i.number,
        detail: names.get(i.clientId) || "",
        section: "Invoices",
        path: "/invoices/" + i.id,
      })),
    ];
  }, [state]);
  const open = () => {
    Q("");
    ref.current?.showModal();
  };
  const close = () => ref.current?.close();
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!ref.current?.open) {
          Q("");
          ref.current?.showModal();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  const matches = q.trim()
    ? entries.filter((x) => match(q, x.label, x.detail, x.section)).slice(0, 12)
    : [];
  const select = (path: string) => {
    close();
    nav(path);
  };
  return (
    <>
      <button
        className="quick-search"
        type="button"
        onClick={open}
        aria-label="Search all records"
      >
        <Search size={17} />
        <span>Search records</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        className="search-dialog"
        ref={ref}
        aria-label="Search all records"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="search-dialog-inner">
          <div className="dialog-head">
            <Search size={19} />
            <input
              autoFocus
              aria-label="Search workspace"
              placeholder="Name, SKU, order or invoice…"
              value={q}
              onChange={(e) => Q(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches.length === 1)
                  select(matches[0].path);
              }}
            />
            <button
              className="icon-btn"
              onClick={close}
              aria-label="Close search"
            >
              <X size={18} />
            </button>
          </div>
          <div className="search-results">
            {!q.trim() ? (
              <p>Find a lead, client, item, order or invoice.</p>
            ) : matches.length ? (
              matches.map((r) => (
                <button
                  className="search-result"
                  key={r.path}
                  onClick={() => select(r.path)}
                >
                  <div>
                    <b>{r.label}</b>
                    <small>{r.detail}</small>
                  </div>
                  <span>{r.section}</span>
                  <ArrowRight size={15} />
                </button>
              ))
            ) : (
              <p>No records match “{q}”. Try a different name or reference.</p>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
function Shell({ children }: { children: ReactNode }) {
  const { state, secure, role, logout } = useCRM();
  const [open, setOpen] = useState(false);
  const renderNav = ([path, name, Icon]: (typeof navigation)[number]) => (
    <NavLink
      end={path === "/"}
      key={path}
      to={path}
      onClick={() => setOpen(false)}
    >
      <Icon size={17} />
      <span>{name}</span>
      {path === "/leads" && dueFollowUps(state).length > 0 && (
        <span
          className="nav-count"
          aria-label={countText(dueFollowUps(state).length,"follow-up")+" due"}
        >
          {dueFollowUps(state).length}
        </span>
      )}
    </NavLink>
  );
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);
  return (
    <div className="shell">
      {open && (
        <button
          className="overlay"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={open ? "rail open" : "rail"}>
        <Link className="brand" to="/" onClick={() => setOpen(false)}>
          <div className="brand-icon">
            <Layers size={19} />
          </div>
          <strong>{state.company}</strong>
        </Link>
        <nav aria-label="Main navigation">
          {renderNav(navigation[0])}
          <div className="nav-group">Sales</div>
          {navigation.slice(1, 3).map(renderNav)}
          {renderNav(navigation[4])}
          <div className="nav-group">Operations</div>
          {renderNav(navigation[3])}
          {renderNav(navigation[5])}
          {renderNav(navigation[6])}
          <div className="nav-group">Workspace</div>
          {renderNav(navigation[7])}
          {secure && role === "admin" && (
            <NavLink to="/audit" onClick={() => setOpen(false)}>
              <ShieldCheck size={17} />
              Audit trail
            </NavLink>
          )}
        </nav>
        <div className="rail-bottom">
          <b>{secure ? "Authenticated workspace" : "Demo workspace"}</b>
          <small>
            {secure ? "Data stored on the server" : "Synthetic records only"}
          </small>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            aria-label="Open navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <RecordSearch state={state} />
          <span className="demo">
            {secure ? role + " access" : "Demo data"}
          </span>
          {secure && (
            <button
              className="btn small"
              onClick={() => void logout()}
              aria-label="Sign out"
            >
              <LogOut size={16} /> Sign out
            </button>
          )}
        </header>
        <main>
          {secure && role === "viewer" && (
            <div className="notice">
              Read-only access. Contact your administrator to request edit
              privileges.
            </div>
          )}
          {children}
        </main>
        <footer>
          {secure
            ? "Ajjun Tex CRM · Server workspace"
            : "Synthetic demo. Changes are saved in this browser."}
        </footer>
      </div>
    </div>
  );
}
function Heading({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {desc && <p className="muted">{desc}</p>}
      </div>
      {action}
    </div>
  );
}
function Primary({ to, label }: { to: string; label: string }) {
  const { role, secure } = useCRM();
  if (secure && role === "viewer") return null;
  return (
    <Link className="btn primary" to={to}>
      <Plus size={17} />
      {label}
    </Link>
  );
}
function Badge({ value }: { value: string }) {
  return (
    <span className={"badge " + value.toLowerCase().replace(/ /g, "-")}>
      {value}
    </span>
  );
}
function Card({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Table({
  heads,
  children,
  empty,
  emptyText = "No matching records.",
  numeric = [],
}: {
  heads: string[];
  children: ReactNode;
  empty?: boolean;
  emptyText?: string;
  numeric?: number[];
}) {
  const rows = Children.map(children, (row) => {
    if (!isValidElement(row) || row.type !== "tr") return row;
    const el = row as ReactElement<{ children: ReactNode }>;
    return cloneElement(
      el,
      { role: "row" } as Record<string, unknown>,
      Children.map(el.props.children, (cell, i) => {
        if (!isValidElement(cell) || cell.type !== "td") return cell;
        return cloneElement(cell as ReactElement<Record<string, unknown>>, {
          "data-label": heads[i] || "Action",
          role: "cell",
          className:
            numeric.includes(i) ||
            /^(Value|Total|Amount|Outstanding|Paid|Overdue|Unit price|Quantity|Rate|Tax|Stock)/.test(
              heads[i] || "",
            )
              ? "numeric"
              : undefined,
        });
      }),
    );
  });
  return (
    <div className="table-scroll">
      <table className="records" role="table">
        <thead>
          <tr role="row">
            {heads.map((h, i) => (
              <th
                key={h || i}
                scope="col"
                role="columnheader"
                className={
                  numeric.includes(i) ||
                  /^(Value|Total|Amount|Outstanding|Paid|Overdue|Unit price|Quantity|Rate|Tax|Stock)/.test(
                    h,
                  )
                    ? "numeric"
                    : undefined
                }
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td colSpan={heads.length} className="empty">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows
          )}
        </tbody>
      </table>
    </div>
  );
}
function Searchbar({
  query,
  setQuery,
  filter,
  setFilter,
  options,
  placeholder,
}: {
  query: string;
  setQuery: (s: string) => void;
  filter: string;
  setFilter: (s: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <div className="filters">
      <label className="search">
        <Search size={16} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Clear search"
            onClick={() => setQuery("")}
          >
            <X size={14} />
          </button>
        )}
      </label>
      <label className="filter">
        <span>Filter</span>
        <select
          aria-label="Filter records"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option>All</option>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {(query || filter !== "All") && (
        <button
          className="text-btn"
          type="button"
          onClick={() => {
            setQuery("");
            setFilter("All");
          }}
        >
          Reset filters
        </button>
      )}
    </div>
  );
}
const dateFormatter=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric"});
const formatDate=(value:string)=>{const date=new Date(value+"T00:00:00");return value&&Number.isFinite(+date)?dateFormatter.format(date):value||"—";};
const countText=(n:number,word:string)=>n+" "+word+(n===1?"":"s");
const match = (q: string, ...fields: string[]) =>
  fields.join(" ").toLowerCase().includes(q.toLowerCase().trim());
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Dashboard() {
  const { state: s } = useCRM();
  const m = summary(s);
  const follow = dueFollowUps(s).sort((a, b) =>
    a.nextFollowUp.localeCompare(b.nextFollowUp),
  );
  const overdue = s.invoices
    .filter((i) => invoiceStatus(i) === "Overdue")
    .sort((a, b) => a.due.localeCompare(b.due));
  const low = s.items.filter((i) => i.stock <= i.reorder);
  const orders = s.orders.filter((o) =>
    ["Draft", "Confirmed", "Processing"].includes(o.status),
  );
  const tasks = [
    ...follow.map((x) => ({
      id: "l" + x.id,
      type: "Follow-up",
      name: x.company,
      detail: formatDate(x.nextFollowUp),
      link: "/leads/" + x.id,
      status: x.nextFollowUp < today() ? "Overdue" : "Due today",
    })),
    ...overdue.map((x) => ({
      id: "v" + x.id,
      type: "Invoice",
      name:
        x.number +
        " / " +
        (s.clients.find((c) => c.id === x.clientId)?.name || ""),
      detail: money(totals(x.lines).total),
      link: "/invoices/" + x.id,
      status: "Overdue",
    })),
    ...low.map((x) => ({
      id: "i" + x.id,
      type: "Stock",
      name: x.name,
      detail: x.stock + " " + x.unit + " available",
      link: "/items/" + x.id + "/edit",
      status: "Low stock",
    })),
  ];
  return (
    <>
      <Heading
        title="Overview"
        action={<Primary to="/sales/new" label="New sales order" />}
      />
      <section className="ledger-summary" aria-label="Workspace totals">
        {[
          {
            label: "Receivables",
            value: money(m.receivables),
            note:
              overdue.length +
              " overdue invoice" +
              (overdue.length === 1 ? "" : "s"),
            to: "/invoices",
          },
          {
            label: "Open sales orders",
            value: String(m.openOrders),
            note: countText(orders.filter((o) => o.status === "Draft").length,"draft"),
            to: "/sales",
          },
          {
            label: "Open pipeline",
            value: money(pipelineTotal(s)),
            note: countText(follow.length,"follow-up")+" due",
            to: "/leads",
          },
        ].map((x) => (
          <Link className="ledger-metric" key={x.label} to={x.to}>
            <span>{x.label}</span>
            <strong>{x.value}</strong>
            <small>{x.note}</small>
          </Link>
        ))}
      </section>
      <div className="work-columns">
        <section className="card work-queue">
          <div className="card-head">
            <h2>
              Needs attention <span className="count">{tasks.length}</span>
            </h2>
            <span className="subtle">{formatDate(today())}</span>
          </div>
          {tasks.length ? (
            <Table heads={["Record", "Reason", "Details", ""]}>
              {tasks.slice(0, 12).map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link className="record-link" to={t.link}>
                      {t.name}
                    </Link>
                    <small>{t.type}</small>
                  </td>
                  <td>
                    <Badge value={t.status} />
                  </td>
                  <td>{t.detail}</td>
                  <td>
                    <Link to={t.link} className="btn small">
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <div className="empty-state">
              <CheckCircle size={20} />
              <b>You're caught up</b>
              <p>No overdue follow-ups, invoices or low-stock items.</p>
            </div>
          )}
          {tasks.length > 12 && (
            <div className="result-count">
              Showing 12 of {tasks.length} tasks. <Link to="/leads">Leads</Link>{" "}
              · <Link to="/invoices">Invoices</Link> ·{" "}
              <Link to="/items">Inventory</Link>
            </div>
          )}
        </section>
        <section className="card finance-panel">
          <div className="card-head">
            <h2>Invoicing</h2>
            <Link to="/reports">
              Reports <ArrowRight size={14} />
            </Link>
          </div>
          <div className="finance-total">
            <span>Total invoiced</span>
            <strong>{money(m.billed)}</strong>
          </div>
          <div
            className="collection-bar"
            aria-label={
              "Collected " +
              money(m.paid) +
              ", outstanding " +
              money(m.receivables)
            }
          >
            <div
              style={{
                width: (m.billed ? (m.paid / m.billed) * 100 : 0) + "%",
              }}
            />
          </div>
          <div className="finance-rows">
            <div>
              <span>
                <span className="legend paid-legend" />
                Collected
              </span>
              <b>{money(m.paid)}</b>
            </div>
            <div>
              <span>
                <span className="legend pending-legend" />
                Outstanding
              </span>
              <b>{money(m.receivables)}</b>
            </div>
          </div>
        </section>
      </div>
      <div className="work-columns">
        <Card
          title="Sales orders"
          action={
            <Link to="/sales">
              All orders <ArrowRight size={14} />
            </Link>
          }
        >
          <Table
            heads={["Order", "Client", "Status", "Total"]}
            empty={!orders.length}
            emptyText="No open orders. Create a sales order to get started."
          >
            {orders.slice(0, 6).map((o) => (
              <tr key={o.id}>
                <td>
                  <Link className="record-link" to={"/sales/" + o.id}>
                    {o.number}
                  </Link>
                  <small>{formatDate(o.date)}</small>
                </td>
                <td>{s.clients.find((c) => c.id === o.clientId)?.name}</td>
                <td>
                  <Badge value={o.status} />
                </td>
                <td>{money(totals(o.lines).total)}</td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Activity">
          <div className="activity-list">
            {s.events.length ? (
              s.events.slice(0, 5).map((e) => (
                <div key={e.id} className="activity-row">
                  <Clock3 size={15} />
                  <div>
                    <b>{e.text}</b>
                    <small>{formatDate(e.date)}</small>
                  </div>
                </div>
              ))
            ) : (
              <p className="empty">
                Recent activity appears here when records change.
              </p>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
function Masters({ kind }: { kind: "clients" | "items" }) {
  const { state: s, apply } = useCRM();
  const [q, Q] = useState(""),
    [filter, F] = useState("All");
  const client = kind === "clients";
  const cs = s.clients.filter(
    (c) =>
      match(q, c.name, c.contact, c.email, c.city) &&
      (filter === "All" ||
        s.invoices.some((i) => i.clientId === c.id && i.status === "Pending")),
  );
  const is = s.items.filter(
    (i) =>
      match(q, i.name, i.sku, i.category) &&
      (filter === "All" ||
        (filter === "Low stock"
          ? i.stock <= i.reorder
          : i.category === filter)),
  );
  return (
    <>
      <Heading
        title={client ? "Clients" : "Inventory"}
        action={
          <Primary
            to={"/" + kind + "/new"}
            label={client ? "Add client" : "Add item"}
          />
        }
      />
      <Card title={client ? "Customer directory" : "Product catalogue"}>
        <Searchbar
          query={q}
          setQuery={Q}
          filter={filter}
          setFilter={F}
          options={
            client
              ? ["Outstanding invoices"]
              : ["Low stock", ...new Set(s.items.map((i) => i.category))]
          }
          placeholder={client ? "Search clients" : "Search inventory"}
        />
        {client ? (
          <Table
            heads={["Company", "Contact", "City", "Outstanding", "Actions"]}
            empty={!cs.length}
          >
            {cs.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link className="record-link" to={"/clients/" + c.id}>{c.name}</Link>
                  <small>{c.email || "No email"}</small>
                </td>
                <td>
                  {c.contact || "—"}
                  <small>{c.phone}</small>
                </td>
                <td>{c.city || "—"}</td>
                <td>
                  {money(
                    s.invoices
                      .filter(
                        (i) => i.clientId === c.id && i.status === "Pending",
                      )
                      .reduce((v, i) => v + totals(i.lines).total, 0),
                  )}
                </td>
                <td>
                  <Link className="btn small" to={"/clients/" + c.id + "/edit"}>
                    Edit
                  </Link>{" "}
                  <button
                    className="btn small danger"
                    onClick={() =>
                      confirm("Remove " + c.name + "?") &&
                      apply({
                        type: "deleteMaster",
                        entity: "clients",
                        id: c.id,
                      })
                    }
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Table
            heads={["Item / SKU", "Category", "Unit price", "Stock", "Actions"]}
            empty={!is.length}
          >
            {is.map((i) => (
              <tr key={i.id}>
                <td>
                  <b>{i.name}</b>
                  <small>{i.sku}</small>
                </td>
                <td>{i.category}</td>
                <td>
                  {money(i.rate)}/{i.unit}
                </td>
                <td>
                  {i.stock} {i.unit}{" "}
                  {i.stock <= i.reorder && <Badge value="Low stock" />}
                </td>
                <td>
                  <Link className="btn small" to={"/items/" + i.id + "/edit"}>
                    Edit
                  </Link>{" "}
                  <button
                    className="btn small danger"
                    onClick={() =>
                      confirm("Remove " + i.name + "?") &&
                      apply({ type: "deleteMaster", entity: "items", id: i.id })
                    }
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
function ClientDetail() {
  const { state, secure, role } = useCRM();
  const { id } = useParams();
  const client = state.clients.find(c => c.id === id);
  const [tab, setTab] = useState<"Activity" | "Orders" | "Invoices" | "Leads">("Activity");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All");
  if (!client) return <Navigate to="/clients" replace />;
  const data = clientInsights(state, client.id);
  const canEdit = !secure || role !== "viewer";
  const queryParam = "?client=" + encodeURIComponent(client.id);
  const events = data.timeline.filter(e => (type === "All" || e.kind === type) && match(query, e.title, e.detail, e.kind, e.status));
  return <>
    <Heading title={client.name} desc={client.city || "Client profile"} action={<Link to="/clients" className="btn">Back to clients</Link>} />
    <section className="ledger-summary" aria-label="Client totals">
      <div className="ledger-metric"><span>Outstanding invoices</span><strong>{money(data.receivables)}</strong><small>{countText(data.invoices.filter(i => i.status === "Pending").length, "invoice")}</small></div>
      <div className="ledger-metric"><span>Collected</span><strong>{money(data.collected)}</strong><small>Paid invoices only</small></div>
      <div className="ledger-metric"><span>Open orders</span><strong>{data.openOrders}</strong><small>{countText(data.orders.length, "order")} in total</small></div>
    </section>
    <div className="client-layout">
      <Card title="Company details" action={canEdit ? <Link to={"/clients/"+client.id+"/edit"}>Edit profile</Link> : undefined}>
        <dl className="record-properties">
          <div><dt>Contact</dt><dd>{client.contact || "—"}</dd></div>
          <div><dt>Email</dt><dd>{client.email || "—"}</dd></div>
          <div><dt>Telephone</dt><dd>{client.phone || "—"}</dd></div>
          <div><dt>Location</dt><dd>{client.city || "—"}</dd></div>
          <div><dt>Notes</dt><dd>{client.notes || "No notes recorded."}</dd></div>
        </dl>
        {canEdit && <div className="record-quick-actions"><Primary to={"/sales/new"+queryParam} label="New order"/><Primary to={"/invoices/new"+queryParam} label="New invoice"/></div>}
      </Card>
      <section className="card client-related">
        <div className="record-tabs" aria-label="Related records">
          {(["Activity","Orders","Invoices","Leads"] as const).map(t => <button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}<span>{t==="Activity"?data.timeline.length:t==="Orders"?data.orders.length:t==="Invoices"?data.invoices.length:data.leads.length}</span></button>)}
        </div>
        <div className="tab-content" key={tab}>
          {tab==="Activity" ? <>
            <Searchbar query={query} setQuery={setQuery} filter={type} setFilter={setType} options={["Order","Invoice","Lead activity"]} placeholder="Search activity"/>
            {events.length ? <ol className="record-timeline">
              {events.map(e=><li key={e.id}><span className="timeline-dot"><Clock3 size={14}/></span><div><div className="timeline-meta">{e.kind} · {formatDate(e.date)}</div><Link className="record-link" to={e.path}>{e.title}</Link><p>{e.detail}</p></div>{e.status && <Badge value={e.status}/>}</li>)}
            </ol> : <p className="empty">No recorded activity matches this view.</p>}
          </> : tab==="Leads" ? <Table heads={["Opportunity","Stage","Value"]} empty={!data.leads.length} emptyText="No linked opportunities.">{data.leads.map(l=><tr key={l.id}><td><Link className="record-link" to={"/leads/"+l.id}>{l.company}</Link></td><td><Badge value={l.stage}/></td><td>{money(l.value)}</td></tr>)}</Table>
          : <Table heads={["Reference","Date","Status","Total"]} empty={!(tab==="Orders"?data.orders:data.invoices).length}>
            {(tab==="Orders"?data.orders:data.invoices).map(d=><tr key={d.id}><td><Link className="record-link" to={(tab==="Orders"?"/sales/":"/invoices/")+d.id}>{d.number}</Link></td><td>{formatDate(d.date)}</td><td><Badge value={tab==="Orders"?d.status:invoiceStatus(d as Invoice)}/></td><td>{money(totals(d.lines).total)}</td></tr>)}
          </Table>}
        </div>
      </section>
    </div>
  </>;
}
function MasterForm({ kind }: { kind: "clients" | "items" }) {
  const { state: s, apply } = useCRM();
  const { id } = useParams();
  const nav = useNavigate();
  const client = kind === "clients";
  const original = client
    ? s.clients.find((c) => c.id === id)
    : s.items.find((i) => i.id === id);
  if (id && !original) return <Navigate to={"/" + kind} />;
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      v = (k: string) => String(f.get(k) || "");
    const recordId = id || uid();
    const success = client
      ? await apply({
          type: "saveClient",
          data: {
            id: recordId,
            name: v("name"),
            contact: v("contact"),
            email: v("email"),
            phone: v("phone"),
            city: v("city"),
            notes: v("notes"),
          },
        })
      : await apply({
          type: "saveItem",
          data: {
            id: recordId,
            name: v("name"),
            sku: v("sku"),
            category: v("category"),
            unit: v("unit"),
            rate: Number(v("rate")),
            stock: Number(v("stock")),
            reorder: Number(v("reorder")),
          },
        });
    if (success) nav("/" + kind);
  };
  const c = original as Client | undefined,
    i = original as Item | undefined;
  return (
    <>
      <Heading title={(id ? "Edit " : "Add ") + (client ? "client" : "item")} />
      <form className="card form" onSubmit={onSubmit}>
        <div className="field-grid">
          <Field label={client ? "Company name *" : "Item name *"}>
            <input required name="name" defaultValue={original?.name} />
          </Field>
          {client ? (
            <>
              <Field label="Contact person">
                <input name="contact" defaultValue={c?.contact} />
              </Field>
              <Field label="Email">
                <input type="email" name="email" defaultValue={c?.email} />
              </Field>
              <Field label="Phone">
                <input name="phone" type="tel" defaultValue={c?.phone} />
              </Field>
              <Field label="City">
                <input name="city" defaultValue={c?.city} />
              </Field>
              <Field label="Notes">
                <textarea name="notes" defaultValue={c?.notes} />
              </Field>
            </>
          ) : (
            <>
              <Field label="SKU *">
                <input required name="sku" defaultValue={i?.sku} />
              </Field>
              <Field label="Category">
                <input
                  required
                  name="category"
                  defaultValue={i?.category || "Fabric"}
                />
              </Field>
              <Field label="Unit">
                <input required name="unit" defaultValue={i?.unit || "m"} />
              </Field>
              <Field label="Unit price (₹)">
                <input
                  name="rate"
                  required
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={i?.rate || 0}
                />
              </Field>
              <Field label="Available stock">
                <input
                  name="stock"
                  required
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={i?.stock || 0}
                />
              </Field>
              <Field label="Reorder level">
                <input
                  name="reorder"
                  required
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={i?.reorder || 0}
                />
              </Field>
            </>
          )}
        </div>
        <div className="actions">
          <Link className="btn" to={"/" + kind}>
            Cancel
          </Link>
          <button className="btn primary" type="submit">
            Save {client ? "client" : "item"}
          </button>
        </div>
      </form>
    </>
  );
}
function Documents({ kind }: { kind: "sales" | "invoices" }) {
  const { state: s } = useCRM();
  const [q, Q] = useState(""),
    [filter, F] = useState("All");
  const sale = kind === "sales";
  const docs = sale ? s.orders : s.invoices;
  const rows = docs.filter(
    (d) =>
      match(
        q,
        d.number,
        s.clients.find((c) => c.id === d.clientId)?.name || "",
      ) &&
      (filter === "All" ||
        (sale ? d.status : invoiceStatus(d as Invoice)) === filter),
  );
  return (
    <>
      <Heading
        title={sale ? "Sales orders" : "Invoices"}
        action={
          <Primary
            to={"/" + kind + "/new"}
            label={sale ? "Create order" : "Create invoice"}
          />
        }
      />
      <Card title={sale ? "All sales orders" : "All invoices"}>
        <Searchbar
          query={q}
          setQuery={Q}
          filter={filter}
          setFilter={F}
          options={
            sale
              ? ["Draft", "Confirmed", "Processing", "Delivered", "Cancelled"]
              : ["Draft", "Pending", "Overdue", "Paid", "Void"]
          }
          placeholder={sale ? "Search orders" : "Search invoices"}
        />
        <Table
          heads={[
            "Reference",
            "Client",
            "Status",
            "Created",
            "Due",
            "Total",
            "",
          ]}
          empty={!rows.length}
        >
          {rows.map((d) => (
            <tr key={d.id}>
              <td>
                <b>{d.number}</b>
              </td>
              <td>{s.clients.find((c) => c.id === d.clientId)?.name}</td>
              <td>
                <Badge value={sale ? d.status : invoiceStatus(d as Invoice)} />
              </td>
              <td>{formatDate(d.date)}</td>
              <td>{formatDate(d.due)}</td>
              <td>{money(totals(d.lines).total)}</td>
              <td>
                <Link className="btn small" to={"/" + kind + "/" + d.id}>
                  View
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
const blank = (): Line => ({
  itemId: "",
  name: "",
  unit: "",
  quantity: 1,
  rate: 0,
  tax: 0,
});
function DocForm({ kind }: { kind: "sales" | "invoices" }) {
  const { state: s, apply } = useCRM();
  const nav = useNavigate();
  const sale = kind === "sales";
  const { id } = useParams();
  const old = (sale ? s.orders : s.invoices).find((d) => d.id === id);
  const prefill = new URLSearchParams(useLocation().search).get("client");
  const [client, C] = useState(old?.clientId || (s.clients.some(c=>c.id===prefill) ? prefill! : "")),
    [date, D] = useState(old?.date || today()),
    [due, U] = useState(old?.due || dateAfter(14)),
    [lines, L] = useState<Line[]>(
      old?.lines.map((l) => ({ ...l })) || [blank()],
    ),
    [notes, N] = useState(old?.notes || "");
  const total = totals(lines);
  const update = (n: number, change: Partial<Line>) =>
    L((xs) => xs.map((l, i) => (i === n ? { ...l, ...change } : l)));
  if (
    id &&
    (!old || old.status !== "Draft" || (!sale && (old as Invoice).orderId))
  )
    return <Navigate to={"/" + kind + "/" + id} />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const d = { clientId: client, date, due, lines, notes };
    if (
      await apply(
        id
          ? { type: "editDraft", kind, id, data: d }
          : sale
            ? { type: "createOrder", data: d }
            : { type: "createInvoice", data: d },
      )
    )
      nav(id ? "/" + kind + "/" + id : "/" + kind);
  };
  return (
    <>
      <Heading
        title={
          id ? "Edit draft" : sale ? "Create sales order" : "Create invoice"
        }
        desc="Saves as a draft until confirmed."
      />
      <form className="card form" onSubmit={submit}>
        <div className="field-grid">
          <Field label="Client *">
            <select required value={client} onChange={(e) => C(e.target.value)}>
              <option value="">Select client</option>
              {s.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Document date">
            <input
              required
              type="date"
              value={date}
              onChange={(e) => D(e.target.value)}
            />
          </Field>
          <Field label="Due date">
            <input
              required
              type="date"
              min={date}
              value={due}
              onChange={(e) => U(e.target.value)}
            />
          </Field>
        </div>
        <h2>Line items</h2>
        <div className="table-scroll">
          <table className="lines">
            <thead>
              <tr>
                {["Item", "Quantity", "Rate (₹)", "Tax %", "Amount", ""].map(
                  (h, i) => (
                    <th key={i}>{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {lines.map((l, n) => (
                <tr key={n}>
                  <td>
                    <select
                      aria-label={"Item " + (n + 1)}
                      required
                      value={l.itemId}
                      onChange={(e) => {
                        const item = s.items.find(
                          (i) => i.id === e.target.value,
                        );
                        update(
                          n,
                          item
                            ? {
                                itemId: item.id,
                                name: item.name,
                                unit: item.unit,
                                rate: item.rate,
                              }
                            : { itemId: "", name: "", unit: "", rate: 0 },
                        );
                      }}
                    >
                      <option value="">Choose item</option>
                      {s.items.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.unit})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      aria-label={"Quantity " + (n + 1)}
                      required
                      type="number"
                      min=".01"
                      step=".01"
                      value={l.quantity}
                      onChange={(e) =>
                        update(n, { quantity: Number(e.target.value) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={"Rate " + (n + 1)}
                      required
                      type="number"
                      min="0"
                      step=".01"
                      value={l.rate}
                      onChange={(e) =>
                        update(n, { rate: Number(e.target.value) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={"Tax " + (n + 1)}
                      required
                      type="number"
                      min="0"
                      max="100"
                      step=".01"
                      value={l.tax}
                      onChange={(e) =>
                        update(n, { tax: Number(e.target.value) })
                      }
                    />
                  </td>
                  <td>{money(totals([l]).total)}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={"Remove line " + (n + 1)}
                      className="btn small"
                      disabled={lines.length === 1}
                      onClick={() => L((xs) => xs.filter((_, i) => i !== n))}
                    >
                      <X size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => L((xs) => [...xs, blank()])}
        >
          <Plus size={16} /> Add line
        </button>
        <Field label="Notes">
          <textarea value={notes} onChange={(e) => N(e.target.value)} />
        </Field>
        <div className="total-box">
          <div>
            Subtotal <b>{money(total.subtotal)}</b>
          </div>
          <div>
            Tax <b>{money(total.tax)}</b>
          </div>
          <div>
            Total <strong>{money(total.total)}</strong>
          </div>
        </div>
        <div className="actions">
          <Link className="btn" to={"/" + kind}>
            Cancel
          </Link>
          <button className="btn primary" type="submit">
            Save draft
          </button>
        </div>
      </form>
    </>
  );
}
function DocDetail({ kind }: { kind: "sales" | "invoices" }) {
  const { state: s, apply } = useCRM();
  const { id } = useParams();
  const nav = useNavigate();
  const sale = kind === "sales";
  const d = (sale ? s.orders : s.invoices).find((x) => x.id === id);
  if (!d) return <Navigate to={"/" + kind} />;
  const o = d as Order,
    inv = d as Invoice;
  const t = totals(d.lines);
  const targets = sale
    ? (
        {
          Draft: ["Confirmed", "Cancelled"],
          Confirmed: ["Processing", "Cancelled"],
          Processing: ["Delivered", "Cancelled"],
          Delivered: [],
          Cancelled: [],
        } as Record<Order["status"], Order["status"][]>
      )[o.status]
    : (
        {
          Draft: ["Pending", "Void"],
          Pending: ["Paid", "Void"],
          Paid: [],
          Void: [],
        } as Record<Invoice["status"], Invoice["status"][]>
      )[inv.status];
  return (
    <>
      <Heading
        title={d.number}
        desc={s.clients.find((c) => c.id === d.clientId)?.name || "Client"}
        action={
          <Link className="btn" to={"/" + kind}>
            Back to list
          </Link>
        }
      />
      <Card
        title="Document summary"
        action={<Badge value={sale ? o.status : invoiceStatus(inv)} />}
      >
        <div className="detail">
          <p><b>Client:</b> <Link className="record-link" to={"/clients/"+d.clientId}>{s.clients.find(c=>c.id===d.clientId)?.name || "Client"}</Link></p>
          <p>
            <b>Issued:</b> {formatDate(d.date)} · <b>Due:</b> {formatDate(d.due)}
          </p>
          {d.notes && <p>{d.notes}</p>}
        </div>
        <Table heads={["Item", "Quantity", "Rate", "Tax", "Total"]}>
          {d.lines.map((l, i) => (
            <tr key={i}>
              <td>{l.name}</td>
              <td>
                {l.quantity} {l.unit}
              </td>
              <td>{money(l.rate)}</td>
              <td>{l.tax}%</td>
              <td>{money(totals([l]).total)}</td>
            </tr>
          ))}
        </Table>
        <div className="total-box">
          <div>
            Subtotal <b>{money(t.subtotal)}</b>
          </div>
          <div>
            Tax <b>{money(t.tax)}</b>
          </div>
          <div>
            Total <strong>{money(t.total)}</strong>
          </div>
        </div>
        <div className="actions detail-actions">
          {d.status === "Draft" && (sale || !inv.orderId) && (
            <Link className="btn" to={"/" + kind + "/" + d.id + "/edit"}>
              Edit draft
            </Link>
          )}
          {targets.map((target) => (
            <button
              key={target}
              className={
                "btn " +
                (["Cancelled", "Void"].includes(target) ? "danger" : "primary")
              }
              onClick={() => {
                if (
                  ["Cancelled", "Void"].includes(target) &&
                  !confirm("Confirm this action?")
                )
                  return;
                void apply(
                  sale
                    ? {
                        type: "orderStep",
                        id: d.id,
                        target: target as Order["status"],
                      }
                    : {
                        type: "invoiceStep",
                        id: d.id,
                        target: target as Invoice["status"],
                      },
                );
              }}
            >
              {target === "Pending"
                ? "Issue invoice"
                : target === "Paid"
                  ? "Record payment"
                  : target === "Confirmed"
                    ? "Confirm order"
                    : target}
            </button>
          ))}
          {sale &&
            ["Confirmed", "Processing", "Delivered"].includes(o.status) &&
            !s.invoices.some(
              (i) => i.orderId === o.id && i.status !== "Void",
            ) && (
              <button
                className="btn"
                onClick={async () => {
                  if (
                    await apply({
                      type: "createInvoice",
                      data: {
                        clientId: o.clientId,
                        date: today(),
                        due: dateAfter(14),
                        lines: o.lines,
                        notes: "From " + o.number,
                      },
                      orderId: o.id,
                    })
                  )
                    nav("/invoices");
                }}
              >
                Create invoice from order
              </button>
            )}
          {!sale && (
            <button className="btn" onClick={() => window.print()}>
              Print invoice
            </button>
          )}
        </div>
        {sale && (
          <div className="detail muted">
            Confirming an order reserves available stock. Cancelling releases
            stock if it has been reserved.
          </div>
        )}
      </Card>
    </>
  );
}
function download(name: string, data: string, mime: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Reports() {
  const { state: s } = useCRM();
  const m = summary(s);
  return (
    <>
      <Heading
        title="Reports"
        action={
          <button
            className="btn primary"
            onClick={() =>
              download(
                "ajjun-invoices.csv",
                csv([
                  ["Invoice", "Client", "Date", "Due", "Status", "Total INR"],
                  ...s.invoices.map((i) => [
                    i.number,
                    s.clients.find((c) => c.id === i.clientId)?.name || "",
                    i.date,
                    i.due,
                    invoiceStatus(i),
                    totals(i.lines).total,
                  ]),
                ]),
                "text/csv",
              )
            }
          >
            <Download size={16} /> Export invoices CSV
          </button>
        }
      />
      <div className="stats">
        {[
          ["Invoiced", m.billed],
          ["Collected", m.paid],
          ["Outstanding", m.receivables],
        ].map(([l, v]) => (
          <div className="stat" key={l}>
            <span>{l}</span>
            <strong>{money(Number(v))}</strong>
            <small>Excludes drafts and voids</small>
          </div>
        ))}
      </div>
      <Card title="Receivables by client">
        <Table heads={["Client", "Outstanding", "Overdue", "Paid"]}>
          {s.clients.map((c) => {
            const invoices = s.invoices.filter((i) => i.clientId === c.id);
            const sum = (test: (i: Invoice) => boolean) =>
              money(
                invoices
                  .filter(test)
                  .reduce((v, i) => v + totals(i.lines).total, 0),
              );
            return (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{sum((i) => i.status === "Pending")}</td>
                <td>{sum((i) => invoiceStatus(i) === "Overdue")}</td>
                <td>{sum((i) => i.status === "Paid")}</td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
function Preferences() {
  const { state: s, apply, secure, role } = useCRM();
  const [name, N] = useState(s.company);
  return (
    <>
      <Heading
        title="Settings"
        desc={
          secure
            ? "Manage your authenticated workspace."
            : "Manage the local demonstration workspace."
        }
      />
      <Card title="Business identity">
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void apply({ type: "company", name: name.trim() });
          }}
        >
          <Field label="Company name">
            <input required value={name} onChange={(e) => N(e.target.value)} />
          </Field>
          <button
            className="btn primary"
            type="submit"
            disabled={secure && role !== "admin"}
          >
            Save settings
          </button>
        </form>
      </Card>
      <Card title="Data & privacy">
        <div className="form">
          <p>
            {secure
              ? "Server mode stores records in the configured SQLite database. User accounts are managed by the local administrator."
              : "Demo mode stores synthetic records in this browser. Do not enter sensitive customer data."}
          </p>
          <div className="actions">
            <button
              className="btn"
              onClick={() =>
                download(
                  "ajjun-demo-backup.json",
                  JSON.stringify(s, null, 2),
                  "application/json",
                )
              }
            >
              <Download size={16} /> Export JSON
            </button>
            {!secure && (
              <button
                className="btn danger"
                onClick={() => {
                  if (
                    confirm(
                      "Replace this browser’s demo records with sample records? Export first if needed.",
                    )
                  ) {
                    void apply({ type: "resetDemo" });
                    N("Ajjun Tex");
                  }
                }}
              >
                Reset demo data
              </button>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}

function Leads() {
  const { state: s } = useCRM();
  const [q, Q] = useState(""),
    [filter, F] = useState("All"),
    [view, V] = useState<"list" | "board">("list");
  const dueIds = new Set(dueFollowUps(s).map((l) => l.id));
  const filtered = s.leads.filter(
    (l) =>
      match(q, l.company, l.contact, l.owner, l.source) &&
      (filter === "All" ||
        (filter === "Follow-ups due" ? dueIds.has(l.id) :
          filter === "Upcoming follow-ups" ? !["Won","Lost"].includes(l.stage) && l.nextFollowUp > today() :
          filter === "No follow-up scheduled" ? !["Won","Lost"].includes(l.stage) && !l.nextFollowUp :
          l.stage === filter)),
  );
  const moneyByStage = (stage: LeadStage) =>
    filtered.filter((x) => x.stage === stage).reduce((v, l) => v + l.value, 0);
  return (
    <>
      <Heading
        title="Lead pipeline"
        action={<Primary to="/leads/new" label="New lead" />}
      />
      <section className="ledger-summary" aria-label="Pipeline totals">
        <div className="ledger-metric">
          <span>Open pipeline</span>
          <strong>{money(pipelineTotal(s))}</strong>
          <small>
            {s.leads.filter((l) => !["Won", "Lost"].includes(l.stage)).length}{" "}
            active leads
          </small>
        </div>
        <button className="ledger-metric" onClick={() => F("Follow-ups due")}>
          <span>Follow-ups due</span>
          <strong>{dueIds.size}</strong>
          <small>Today and overdue</small>
        </button>
        <button className="ledger-metric" onClick={() => F("Won")}>
          <span>Won</span>
          <strong>{s.leads.filter((l) => l.stage === "Won").length}</strong>
          <small>
            {money(
              s.leads
                .filter((l) => l.stage === "Won")
                .reduce((a, l) => a + l.value, 0),
            )}{" "}
            total
          </small>
        </button>
      </section>
      <Card
        title={view === "list" ? "Lead directory" : "Pipeline board"}
        action={
          <div className="view-switch" aria-label="Lead view">
            <button aria-pressed={view === "list"} onClick={() => V("list")}>
              <List size={16} /> List
            </button>
            <button aria-pressed={view === "board"} onClick={() => V("board")}>
              <Columns3 size={16} /> Board
            </button>
          </div>
        }
      >
        <Searchbar
          query={q}
          setQuery={Q}
          filter={filter}
          setFilter={F}
          options={["Follow-ups due", "Upcoming follow-ups", "No follow-up scheduled", ...stages]}
          placeholder="Search leads"
        />
        <p className="result-count">
          {filtered.length} of {s.leads.length} leads
        </p>
        {view === "board" ? (
          <div className="pipeline">
            {stages.map((stage) => (
              <div className="pipeline-col" key={stage}>
                <div className="stage-head">
                  <div>
                    <b>{stage}</b>
                    <small>{money(moneyByStage(stage))}</small>
                  </div>
                  <span>
                    {filtered.filter((l) => l.stage === stage).length}
                  </span>
                </div>
                {filtered
                  .filter((l) => l.stage === stage)
                  .map((l) => (
                    <Link
                      className="lead-card"
                      key={l.id}
                      to={"/leads/" + l.id}
                    >
                      <b>{l.company}</b>
                      <strong>{money(l.value)}</strong>
                      <small>{l.owner || "Unassigned"}</small>
                      {l.nextFollowUp && (
                        <small className={dueIds.has(l.id) ? "follow-due" : ""}>
                          {dueIds.has(l.id) ? "Due: " : ""}
                          {formatDate(l.nextFollowUp)}
                        </small>
                      )}
                    </Link>
                  ))}
                {!filtered.some((l) => l.stage === stage) && (
                  <p className="column-empty">No leads</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Table
            heads={[
              "Company",
              "Stage",
              "Owner",
              "Value",
              "Next follow-up",
              "Action",
            ]}
            empty={!filtered.length}
            emptyText="No leads match these filters. Try resetting the filters or adding a lead."
          >
            {filtered.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link className="record-link" to={"/leads/" + l.id}>
                    {l.company}
                  </Link>
                  <small>{l.contact || l.source}</small>
                </td>
                <td>
                  <Badge value={l.stage} />
                </td>
                <td>{l.owner || "Unassigned"}</td>
                <td>{money(l.value)}</td>
                <td>
                  {l.nextFollowUp ? (
                    <span className={dueIds.has(l.id) ? "follow-due" : ""}>
                      {formatDate(l.nextFollowUp)}
                      {dueIds.has(l.id) && " · Due"}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <Link className="btn small" to={"/leads/" + l.id}>
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
function LeadForm() {
  const { state: s, apply } = useCRM();
  const { id } = useParams();
  const nav = useNavigate();
  const old = s.leads.find((x) => x.id === id);
  if (id && !old) return <Navigate to="/leads" />;
  return (
    <>
      <Heading title={id ? "Edit lead" : "Add lead"} />
      <form
        className="card form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            v = (k: string) => String(f.get(k) || "");
          if (
            await apply({
              type: "saveLead",
              data: {
                id: id || uid(),
                company: v("company"),
                contact: v("contact"),
                email: v("email"),
                phone: v("phone"),
                source: v("source"),
                owner: v("owner"),
                value: Number(v("value")),
                stage: v("stage") as LeadStage,
                nextFollowUp: v("follow"),
                notes: v("notes"),
              },
            })
          )
            nav("/leads");
        }}
      >
        <div className="field-grid">
          <Field label="Company *">
            <input required name="company" defaultValue={old?.company} />
          </Field>
          <Field label="Contact">
            <input name="contact" defaultValue={old?.contact} />
          </Field>
          <Field label="Email">
            <input name="email" type="email" defaultValue={old?.email} />
          </Field>
          <Field label="Phone">
            <input type="tel" name="phone" defaultValue={old?.phone} />
          </Field>
          <Field label="Lead source">
            <input name="source" defaultValue={old?.source} />
          </Field>
          <Field label="Owner">
            <input name="owner" defaultValue={old?.owner} />
          </Field>
          <Field label="Potential value (₹)">
            <input
              required
              type="number"
              min="0"
              step=".01"
              name="value"
              defaultValue={old?.value || 0}
            />
          </Field>
          <Field label="Stage">
            <select name="stage" defaultValue={old?.stage || "New"}>
              {stages
                .filter((x) => !old?.clientId || x === "Won")
                .map((stage) => (
                  <option key={stage}>{stage}</option>
                ))}
            </select>
          </Field>
          <Field label="Next follow-up">
            <input type="date" name="follow" defaultValue={old?.nextFollowUp} />
          </Field>
          <Field label="Notes">
            <textarea name="notes" defaultValue={old?.notes} />
          </Field>
        </div>
        <div className="actions">
          <Link className="btn" to="/leads">
            Cancel
          </Link>
          <button className="btn primary" type="submit">
            Save lead
          </button>
        </div>
      </form>
    </>
  );
}
function LeadDetail() {
  const { state: s, apply } = useCRM();
  const { id } = useParams();
  const lead = s.leads.find((l) => l.id === id);
  if (!lead) return <Navigate to="/leads" />;
  const { history, clientId, ...data } = lead as Lead;
  return (
    <>
      <Heading
        title={lead.company}
        desc={lead.contact || "Prospect details"}
        action={
          <Link className="btn" to="/leads">
            Back to pipeline
          </Link>
        }
      />
      <div className="dashboard-grid">
        <Card title="Opportunity" action={<Badge value={lead.stage} />}>
          <div className="form">
            <p>
              <b>Potential value:</b> {money(lead.value)}
            </p>
            <p>
              <b>Owner:</b> {lead.owner || "Unassigned"}
            </p>
            <p>
              <b>Source:</b> {lead.source || "—"}
            </p>
            <p>
              <b>Next follow-up:</b> {lead.nextFollowUp ? formatDate(lead.nextFollowUp) : "Not scheduled"}
            </p>
            <p>
              <b>Notes:</b> {lead.notes || "—"}
            </p>
            <Field label="Change stage">
              <select
                value={lead.stage}
                onChange={(e) =>
                  void apply({
                    type: "saveLead",
                    data: { ...data, stage: e.target.value as LeadStage },
                  })
                }
                disabled={!!clientId}
              >
                {stages.map((stage) => (
                  <option key={stage}>{stage}</option>
                ))}
              </select>
            </Field>
            <div className="actions">
              <Link className="btn" to={"/leads/" + lead.id + "/edit"}>
                Edit opportunity
              </Link>
              {lead.stage === "Won" && !clientId && (
                <button
                  className="btn primary"
                  onClick={() =>
                    void apply({ type: "convertLead", id: lead.id })
                  }
                >
                  Convert to client
                </button>
              )}
              {clientId && (
                <Link className="btn" to={"/clients/" + clientId}>
                  View linked client
                </Link>
              )}
            </div>
          </div>
        </Card>
        <Card title="Log follow-up">
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form);
              if (
                await apply({
                  type: "followUp",
                  id: lead.id,
                  text: String(f.get("text") || ""),
                  nextFollowUp: String(f.get("next") || ""),
                })
              )
                form.reset();
            }}
          >
            <Field label="Call / meeting / note">
              <textarea required name="text" placeholder="What happened?" />
            </Field>
            <Field label="Next follow-up date">
              <input type="date" name="next" defaultValue={lead.nextFollowUp} />
            </Field>
            <button className="btn primary" type="submit">
              Log follow-up
            </button>
            <p className="muted">
              Records the result only. No calls or messages are sent.
            </p>
          </form>
        </Card>
      </div>
      <Card title="Lead history">
        <div className="stack">
          {history.length ? (
            history.map((e) => (
              <div className="row" key={e.id}>
                <CheckCircle size={17} />
                <div>
                  <b>{e.text}</b>
                  <small>{formatDate(e.date)}</small>
                </div>
              </div>
            ))
          ) : (
            <p className="muted">No activity yet.</p>
          )}
        </div>
      </Card>
    </>
  );
}
function Audit() {
  const { secure, role } = useCRM();
  const [entries, E] = useState<
      { id: number; actor: string | null; event: string; created: string }[]
    >([]),
    [error, R] = useState("");
  useEffect(() => {
    if (secure && role === "admin")
      api("audit")
        .then((x) => E(x.entries))
        .catch((e) => R(e.message));
  }, [secure, role]);
  if (!secure || role !== "admin") return <Navigate to="/" />;
  return (
    <>
      <Heading
        title="Audit trail"
        desc="Server-recorded actions and access events. Not editable from the app."
      />
      <Card title="Recent events">
        {error ? (
          <p role="alert" className="detail">
            {error}
          </p>
        ) : (
          <Table
            heads={["Time (UTC)", "Actor", "Event"]}
            empty={!entries.length}
          >
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{e.created}</td>
                <td>{e.actor || "System"}</td>
                <td>{e.event}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [error, E] = useState(""),
    [busy, B] = useState(false);
  return (
    <div className="auth-page">
      <form
        className="card form auth-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget);
          B(true);
          E("");
          try {
            onLogin(
              await api("login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  username: String(f.get("username")),
                  password: String(f.get("password")),
                }),
              }),
            );
          } catch (err) {
            E(err instanceof Error ? err.message : "Sign-in failed");
          } finally {
            B(false);
          }
        }}
      >
        <div className="brand-icon">
          <ShieldCheck size={24} />
        </div>
        <h1>Sign in to Ajjun Tex</h1>
        <p className="muted">
          Private business workspace. Ask your administrator for an account.
        </p>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <Field label="Username">
          <input required autoComplete="username" name="username" />
        </Field>
        <Field label="Password">
          <input
            type="password"
            required
            autoComplete="current-password"
            name="password"
          />
        </Field>
        <button className="btn primary" disabled={busy} type="submit">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
function PageStage({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const key = pathname + search;
  useEffect(() => {
    window.scrollTo(0, 0);
    const root = ref.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    // Animate visible content once per page; never hide a section awaiting JS.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("motion-reveal");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.06 });
    root.querySelectorAll(":scope > .card, :scope > .ledger-summary, :scope > .work-columns > .card, :scope > .dashboard-grid > .card, :scope > .client-layout > .card").forEach(el=>observer.observe(el));
    return () => observer.disconnect();
  }, [key]);
  return <div key={key} ref={ref} className="route-stage">{children}</div>;
}
function App() {
  const [state, S] = useState<State>(() =>
    secureMode ? emptyState() : initial(),
  );
  const [session, U] = useState<Session | null>(null);
  const [loading, L] = useState(secureMode);
  const [notice, T] = useState<{ text: string; error: boolean } | null>(null);
  const pending = useRef(false);
  const signIn = (s: Session) => {
    U(s);
    S(s.state);
    T(null);
  };
  useEffect(() => {
    if (!secureMode) return;
    let mounted = true;
    api("session")
      .then((s) => {
        if (mounted) {
          U(s);
          S(s.state);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) L(false);
      });
    return () => {
      mounted = false;
    };
  }, []);
  const logout = async () => {
    if (!session) return;
    try {
      await api("logout", {
        method: "POST",
        headers: { "X-CSRF-Token": session.csrf },
      });
      U(null);
      S(emptyState());
      T(null);
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        U(null);
        S(emptyState());
      } else T({ text: "Sign out failed. Retry.", error: true });
    }
  };
  const apply = async (action: Action) => {
    if (pending.current) return false;
    pending.current = true;
    try {
      let next: State;
      if (secureMode) {
        if (!session) throw Error("Sign in required.");
        const result = await api("action", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": session.csrf,
          },
          body: JSON.stringify({ revision: session.revision, action }),
        });
        next = result.state;
        U({ ...session, state: next, revision: result.revision });
      } else {
        const { execute } = await import("./actions");
        next = execute(state, action);
        localStorage.setItem(STORE, JSON.stringify(next));
      }
      S(next);
      T({ text: "Saved to this workspace.", error: false });
      return true;
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401) {
        U(null);
        S(emptyState());
      } else if (status === 409) {
        try {
          const fresh = await api("session");
          U(fresh);
          S(fresh.state);
        } catch {
          /* remain on existing screen */
        }
      }
      T({
        text: e instanceof Error ? e.message : "Unable to save",
        error: true,
      });
      return false;
    } finally {
      pending.current = false;
    }
  };
  if (loading)
    return (
      <div className="auth-page">
        <p>Loading secure workspace…</p>
      </div>
    );
  if (secureMode && !session) return <Login onLogin={signIn} />;
  return (
    <Context.Provider
      value={{
        state,
        apply,
        role: session?.role || "admin",
        secure: secureMode,
        logout,
      }}
    >
      <HashRouter>
        <Shell>
          {notice && (
            <div
              role={notice.error ? "alert" : "status"}
              className={"notice " + (notice.error ? "error" : "")}
            >
              <span>{notice.text}</span>
              <button aria-label="Dismiss notification" onClick={() => T(null)}>
                <X size={18} />
              </button>
            </div>
          )}
          <PageStage>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/leads/new" element={<LeadForm key="new" />} />
            <Route path="/leads/:id" element={<LeadDetail />} />
            <Route path="/leads/:id/edit" element={<LeadForm key="edit" />} />
            <Route path="/audit" element={<Audit />} />
            <Route
              path="/clients"
              element={<Masters key="clients" kind="clients" />}
            />
            <Route
              path="/clients/new"
              element={<MasterForm key="newclient" kind="clients" />}
            />
            <Route path="/clients/:id" element={<ClientDetail />} />
            <Route
              path="/clients/:id/edit"
              element={<MasterForm kind="clients" />}
            />
            <Route
              path="/items"
              element={<Masters key="items" kind="items" />}
            />
            <Route
              path="/items/new"
              element={<MasterForm key="newitem" kind="items" />}
            />
            <Route
              path="/items/:id/edit"
              element={<MasterForm kind="items" />}
            />
            <Route
              path="/sales"
              element={<Documents key="sales" kind="sales" />}
            />
            <Route
              path="/sales/new"
              element={<DocForm key="newsales" kind="sales" />}
            />
            <Route
              path="/sales/:id/edit"
              element={<DocForm key="editsales" kind="sales" />}
            />
            <Route path="/sales/:id" element={<DocDetail kind="sales" />} />
            <Route
              path="/invoices"
              element={<Documents key="invoices" kind="invoices" />}
            />
            <Route
              path="/invoices/new"
              element={<DocForm key="newinvoice" kind="invoices" />}
            />
            <Route
              path="/invoices/:id/edit"
              element={<DocForm key="editinvoice" kind="invoices" />}
            />
            <Route
              path="/invoices/:id"
              element={<DocDetail kind="invoices" />}
            />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Preferences />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </PageStage>
        </Shell>
      </HashRouter>
    </Context.Provider>
  );
}
export default App;
