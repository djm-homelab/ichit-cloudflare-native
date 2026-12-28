import { Hono } from "hono";
import type { Child, FC } from "hono/jsx";
import type { Context } from "hono";
import {
  findBillingBalance,
  findBillingRun,
  getBillingActivity,
  generateBillingSnapshot,
  getBillingBalances,
} from "./domain/billing";
import { recordFortnightlySubscriptions } from "./domain/subscriptions";
import { getProductMargins } from "./domain/reports";
import {
  DomainError,
  recordPayment,
  recordRestock,
  recordSale,
} from "./domain/finance";
import { recordStocktake, recordWriteOff } from "./domain/inventory";
import { formText, formatMoney, parseMoneyToCents, positiveInteger } from "./lib/money";
import {
  csrfProtection,
  requireAccessIdentity,
  requireAdmin,
} from "./lib/security";
import type { AppBindings, AppUser } from "./types";

interface MemberRow {
  m_id: number;
  first_name: string;
  last_name: string;
  rank_id: number | null;
  rank_abbrev: string | null;
  rank_full: string | null;
  active: number;
  ara: number;
  balance_cents: number;
}

interface ProductRow {
  prod_id: number;
  name: string;
  category: number;
  cat_name: string;
  active: number;
  price_cents: number;
  stock: number;
  stocktaken: number;
}

interface ProductOption {
  prod_id: number;
  name: string;
  cat_name: string;
  price_cents: number;
}

interface RankRow {
  rank_id: number;
  rank_abbrev: string;
  rank_full: string;
}

interface CategoryRow {
  cat_id: number;
  cat_name: string;
  default_price_cents: number;
}

interface SettingRow {
  title: string;
  value: number;
}

interface JournalRow {
  timestamp: string;
  event_description: string;
  comment: string | null;
  member_name: string | null;
  product_name: string | null;
}

interface UserRow extends AppUser {
  created_at: string;
}

interface PageProps {
  title: string;
  user: AppUser;
  csrf: string;
  children: Child;
  notice?: string;
  error?: string;
}

const Page: FC<PageProps> = ({ title, user, csrf, notice, error, children }) => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="color-scheme" content="light" />
      <title>{title} | iChit</title>
      <link rel="stylesheet" href="/app.css" />
    </head>
    <body>
      <div class="app-shell">
        <aside class="sidebar">
          <a class="brand" href="/app">
            <span class="brand-mark">i</span>
            <span>iChit<small>Club operations</small></span>
          </a>
          <nav aria-label="Main navigation">
            <a href="/app" class="nav-link">Overview</a>
            <a href="/app/members" class="nav-link">Members</a>
            <a href="/app/products" class="nav-link">Inventory</a>
            <a href="/app/stocktake" class="nav-link">Stocktake</a>
            <a href="/app/sales" class="nav-link">Record a sale</a>
            <a href="/app/reports" class="nav-link">Reports</a>
            {user.role === "admin" ? (
              <>
                <span class="nav-label">Administration</span>
                <a href="/app/users" class="nav-link">Users</a>
                <a href="/app/billing" class="nav-link">Billing</a>
                <a href="/app/settings" class="nav-link">Settings</a>
              </>
            ) : null}
          </nav>
          <div class="sidebar-user">
            <span class="avatar">{user.display_name.slice(0, 1).toUpperCase()}</span>
            <span class="user-details">
              <strong>{user.display_name}</strong>
              <small>{user.role === "admin" ? "Administrator" : "Operator"}</small>
            </span>
          </div>
        </aside>
        <main class="main-content">
          <header class="page-header">
            <div>
              <p class="eyebrow">iChit operations</p>
              <h1>{title}</h1>
            </div>
            <form method="post" action="/app/sign-out">
              <input type="hidden" name="_csrf" value={csrf} />
              <button class="button button-quiet" type="submit">Sign out</button>
            </form>
          </header>
          {notice ? <div class="notice" role="status">{notice}</div> : null}
          {error ? <div class="alert" role="alert">{error}</div> : null}
          {children}
        </main>
      </div>
      <script type="module" src="/app.js"></script>
    </body>
  </html>
);

const app = new Hono<AppBindings>();

const privateResponseHeaders = async (
  context: Context<AppBindings>,
  next: () => Promise<void>,
) => {
  await next();
  context.header("Cache-Control", "no-store, private");
  context.header("X-Content-Type-Options", "nosniff");
  context.header("Referrer-Policy", "strict-origin-when-cross-origin");
  context.header("X-Frame-Options", "DENY");
  context.header(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'self'",
  );
};

app.use("/app", privateResponseHeaders);
app.use("/app/*", privateResponseHeaders);
app.use("/app", requireAccessIdentity);
app.use("/app/*", requireAccessIdentity);
app.use("/app", csrfProtection);
app.use("/app/*", csrfProtection);

app.use("*", async (context, next) => {
  await next();
  context.header("X-Content-Type-Options", "nosniff");
});

app.get("/", (context) => context.redirect("/app", 302));
app.get("/healthz", (context) => context.text("ok"));
app.get("/app", dashboard);

app.get("/app/members", members);
app.get("/app/members/new", async (context) => {
  const ranks = await context.env.DB.prepare(
    "SELECT rank_id, rank_abbrev, rank_full FROM rank ORDER BY rank_id",
  ).all<RankRow>();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page title="Add member" user={context.get("user")} csrf={csrf}>
      <section class="panel narrow">
        <h2>Member details</h2>
        <form method="post" action="/app/members" class="form-grid">
          <CsrfField token={csrf} />
          <label>First name<input name="first_name" maxlength={32} required /></label>
          <label>Last name<input name="last_name" maxlength={32} required /></label>
          <label>
            Rank
            <select name="rank_id">
              <option value="">No rank</option>
              {ranks.results.map((rank) => (
                <option value={rank.rank_id}>{rank.rank_abbrev} - {rank.rank_full}</option>
              ))}
            </select>
          </label>
          <label class="inline-check">
            <input type="checkbox" name="ara" value="1" />
            ARA member
          </label>
          <div class="form-actions">
            <a class="button button-quiet" href="/app/members">Cancel</a>
            <button class="button button-primary" type="submit">Create member</button>
          </div>
        </form>
      </section>
    </Page>,
  );
});

app.post("/app/members", async (context) => {
  const form = await context.req.parseBody();
  const firstName = formText(form.first_name);
  const lastName = formText(form.last_name);
  const rankIdText = formText(form.rank_id);
  const rankId = rankIdText === "" ? null : positiveInteger(rankIdText);
  if (
    firstName === "" ||
    firstName.length > 32 ||
    lastName === "" ||
    lastName.length > 32 ||
    (rankIdText !== "" && rankId === null)
  ) {
    return context.redirect("/app/members/new?error=Check%20the%20member%20details", 303);
  }

  try {
    await context.env.DB.batch([
      context.env.DB.prepare(
        `INSERT INTO members (first_name, last_name, rank_id, ara)
         VALUES (?, ?, ?, ?)`,
      ).bind(firstName, lastName, rankId, form.ara === "1" ? 1 : 0),
      context.env.DB.prepare(
        `INSERT INTO journal (event_type, member_id, comment)
         VALUES (100, last_insert_rowid(), 'Member created')`,
      ),
    ]);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: members.last_name")
    ) {
      return context.redirect(
        "/app/members/new?error=That%20member%20already%20exists",
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/members?notice=Member%20created", 303);
});

app.get("/app/members/:id/edit", requireAdmin(), async (context) => {
  const memberId = positiveInteger(context.req.param("id"));
  if (memberId === null) return context.notFound();
  const [member, ranks] = await Promise.all([
    context.env.DB.prepare(
      `SELECT m_id, first_name, last_name, rank_id, active, ara
       FROM members WHERE m_id = ?`,
    )
      .bind(memberId)
      .first<Pick<MemberRow, "m_id" | "first_name" | "last_name" | "rank_id" | "active" | "ara">>(),
    context.env.DB.prepare(
      "SELECT rank_id, rank_abbrev, rank_full FROM rank ORDER BY rank_id",
    ).all<RankRow>(),
  ]);
  if (!member) return context.notFound();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Edit member"
      user={context.get("user")}
      csrf={csrf}
      error={context.req.query("error")}
    >
      <section class="panel narrow">
        <h2>Member details</h2>
        <form method="post" action={`/app/members/${memberId}/edit`} class="form-grid">
          <CsrfField token={csrf} />
          <label>First name<input name="first_name" value={member.first_name} maxlength={32} required /></label>
          <label>Last name<input name="last_name" value={member.last_name} maxlength={32} required /></label>
          <label>
            Rank
            <select name="rank_id">
              <option value="">No rank</option>
              {ranks.results.map((rank) => (
                <option value={rank.rank_id} selected={rank.rank_id === member.rank_id}>
                  {rank.rank_abbrev} - {rank.rank_full}
                </option>
              ))}
            </select>
          </label>
          <label class="inline-check">
            <input type="checkbox" name="ara" value="1" checked={member.ara === 1} />
            ARA member
          </label>
          <label class="inline-check">
            <input type="checkbox" name="active" value="1" checked={member.active === 1} />
            Active
          </label>
          <p class="subtle">Account balance is managed by payments and purchases, not edited here.</p>
          <div class="form-actions">
            <a class="button button-quiet" href={`/app/members/${memberId}`}>Cancel</a>
            <button class="button button-primary" type="submit">Save member</button>
          </div>
        </form>
      </section>
    </Page>,
  );
});

app.post("/app/members/:id/edit", requireAdmin(), async (context) => {
  const memberId = positiveInteger(context.req.param("id"));
  if (memberId === null) return context.notFound();
  const form = await context.req.parseBody();
  const firstName = formText(form.first_name);
  const lastName = formText(form.last_name);
  const rankIdText = formText(form.rank_id);
  const rankId = rankIdText === "" ? null : positiveInteger(rankIdText);
  if (
    firstName === "" ||
    firstName.length > 32 ||
    lastName === "" ||
    lastName.length > 32 ||
    (rankIdText !== "" && rankId === null)
  ) {
    return context.redirect(
      `/app/members/${memberId}/edit?error=Check%20the%20member%20details`,
      303,
    );
  }
  if (
    rankId !== null &&
    !(await context.env.DB.prepare("SELECT 1 FROM rank WHERE rank_id = ?")
      .bind(rankId)
      .first())
  ) {
    return context.redirect(
      `/app/members/${memberId}/edit?error=Choose%20a%20valid%20rank`,
      303,
    );
  }

  try {
    const [update] = await context.env.DB.batch([
      context.env.DB.prepare(
        `UPDATE members
         SET first_name = ?, last_name = ?, rank_id = ?, ara = ?, active = ?
         WHERE m_id = ? RETURNING m_id`,
      ).bind(
        firstName,
        lastName,
        rankId,
        form.ara === "1" ? 1 : 0,
        form.active === "1" ? 1 : 0,
        memberId,
      ),
      context.env.DB.prepare(
        `INSERT INTO journal (event_type, member_id, comment)
         SELECT 101, m_id, 'Member details updated'
         FROM members WHERE m_id = ?`,
      ).bind(memberId),
    ]);
    if (!update.results?.length) return context.notFound();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: members.last_name")
    ) {
      return context.redirect(
        `/app/members/${memberId}/edit?error=That%20member%20already%20exists`,
        303,
      );
    }
    throw error;
  }
  return context.redirect(`/app/members/${memberId}?notice=Member%20updated`, 303);
});

app.get("/app/members/:id", async (context) => {
  const memberId = positiveInteger(context.req.param("id"));
  if (memberId === null) return context.notFound();
  const member = await context.env.DB.prepare(
    `SELECT m.m_id, m.first_name, m.last_name, m.rank_id, r.rank_abbrev,
            r.rank_full, m.active, m.ara, m.balance_cents
     FROM members m LEFT JOIN rank r ON r.rank_id = m.rank_id
     WHERE m.m_id = ?`,
  )
    .bind(memberId)
    .first<MemberRow>();
  if (!member) return context.notFound();

  const [payments, purchases, products] = await Promise.all([
    context.env.DB.prepare(
      `SELECT created_at, amount_cents, method, comment
       FROM payment WHERE m_id = ? ORDER BY created_at DESC LIMIT 20`,
    )
      .bind(memberId)
      .all<{ created_at: string; amount_cents: number; method: string; comment: string | null }>(),
    context.env.DB.prepare(
      `SELECT p.created_at, p.quantity, p.total_cents, p.sale_type, i.name
       FROM purchase p JOIN item i ON i.prod_id = p.prod_id
       WHERE p.m_id = ? ORDER BY p.created_at DESC LIMIT 20`,
    )
      .bind(memberId)
      .all<{ created_at: string; quantity: number; total_cents: number; sale_type: string; name: string }>(),
    context.env.DB.prepare(
      `SELECT i.prod_id, i.name, c.cat_name, i.price_cents, i.stock
       FROM item i JOIN category c ON c.cat_id = i.category
       WHERE i.active = 1 ORDER BY c.cat_name, i.name`,
    ).all<{ prod_id: number; name: string; cat_name: string; price_cents: number; stock: number }>(),
  ]);
  const user = context.get("user");
  const csrf = context.get("csrfToken");
  const name = `${member.rank_abbrev ? `${member.rank_abbrev} ` : ""}${member.first_name} ${member.last_name}`;

  return context.html(
    <Page
      title={name}
      user={user}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
    {user.role === "admin" ? (
      <div class="report-toolbar">
        <span class="status">{member.active ? "Active member" : "Inactive member"}</span>
        <a class="button button-quiet" href={`/app/members/${memberId}/edit`}>Edit member</a>
      </div>
    ) : null}
      <div class="summary-row">
        <section class="metric-card">
          <span>Current balance</span>
          <strong>{formatMoney(member.balance_cents)}</strong>
        </section>
        <section class="metric-card">
          <span>Membership</span>
          <strong>{member.active ? "Active" : "Inactive"}</strong>
          <small>{member.ara ? "ARA member" : "Other member"}</small>
        </section>
      </div>
      <section class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">Account activity</p><h2>Record a payment</h2></div>
        </div>
        <form method="post" action={`/app/members/${memberId}/payments`} class="inline-form">
          <CsrfField token={csrf} />
          <input type="hidden" name="request_id" value={crypto.randomUUID()} />
          <label>Amount<input name="amount" inputmode="decimal" placeholder="0.00" required /></label>
          <label>
            Method
            <select name="method">
              <option value="cash">Cash</option>
              <option value="eft">EFT</option>
              <option value="recredit">Recredit</option>
            </select>
          </label>
          <label>Comment<input name="comment" maxlength={128} /></label>
          <button class="button button-primary" type="submit">Record payment</button>
        </form>
      </section>
      {member.active ? (
        <section class="panel">
          <div class="section-heading">
            <div><p class="eyebrow">Charge to account</p><h2>Record a member sale</h2></div>
          </div>
          <form method="post" action="/app/sales" class="inline-form">
            <CsrfField token={csrf} />
            <input type="hidden" name="sale_type" value="member" />
            <input type="hidden" name="member_id" value={memberId} />
            <input type="hidden" name="request_id" value={crypto.randomUUID()} />
            <label>
              Product
              <select name="product_id" required>
                {products.results.map((product) => (
                  <option value={product.prod_id}>
                    {product.cat_name} - {product.name} ({formatMoney(product.price_cents)})
                  </option>
                ))}
              </select>
            </label>
            <label>Quantity<input name="quantity" type="number" min="1" max="1000000" value="1" required /></label>
            <button class="button button-primary" type="submit">Add to account</button>
          </form>
        </section>
      ) : <p class="subtle">This inactive member can still make payments but cannot be charged for new sales.</p>}
      <div class="two-column">
        <section class="panel">
          <h2>Recent payments</h2>
          <DataTable
            headings={["Date", "Amount", "Method", "Comment"]}
            rows={payments.results.map((payment) => [
              payment.created_at,
              formatMoney(payment.amount_cents),
              payment.method,
              payment.comment ?? "-",
            ])}
          />
        </section>
        <section class="panel">
          <h2>Recent purchases</h2>
          <DataTable
            headings={["Date", "Product", "Qty", "Total"]}
            rows={purchases.results.map((purchase) => [
              purchase.created_at,
              purchase.name,
              String(purchase.quantity),
              formatMoney(purchase.total_cents),
            ])}
          />
        </section>
      </div>
    </Page>,
  );
});

app.post("/app/members/:id/payments", async (context) => {
  const memberId = positiveInteger(context.req.param("id"));
  if (memberId === null) return context.notFound();
  const form = await context.req.parseBody();
  const amountCents = parseMoneyToCents(formText(form.amount));
  const method = formText(form.method);
  if (
    amountCents === null ||
    !["cash", "eft", "recredit"].includes(method)
  ) {
    return context.redirect(
      `/app/members/${memberId}?error=Enter%20a%20valid%20payment`,
      303,
    );
  }

  try {
    await recordPayment(context.env.DB, {
      requestId: formText(form.request_id),
      memberId,
      amountCents,
      method: method as "cash" | "eft" | "recredit",
      comment: formText(form.comment).slice(0, 128) || null,
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(
        `/app/members/${memberId}?error=${encodeURIComponent(error.message)}`,
        303,
      );
    }
    throw error;
  }
  return context.redirect(`/app/members/${memberId}?notice=Payment%20recorded`, 303);
});

app.get("/app/products", products);
app.get("/app/products/new", requireAdmin(), async (context) => {
  const categories = await context.env.DB.prepare(
    "SELECT cat_id, cat_name, default_price_cents FROM category ORDER BY cat_name",
  ).all<CategoryRow>();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page title="Add product" user={context.get("user")} csrf={csrf}>
      <section class="panel narrow">
        <h2>Product details</h2>
        {categories.results.length === 0 ? (
          <p class="empty-state">Create a category before adding products.</p>
        ) : (
          <form method="post" action="/app/products" class="form-grid">
            <CsrfField token={csrf} />
            <label>Product name<input name="name" maxlength={32} required /></label>
            <label>
              Category
              <select name="category" required>
                {categories.results.map((category) => (
                  <option value={category.cat_id}>{category.cat_name}</option>
                ))}
              </select>
            </label>
            <label>Price (AUD)<input name="price" inputmode="decimal" placeholder="0.00" required /></label>
            <label>Opening stock<input name="stock" type="number" value="0" required /></label>
            <div class="form-actions">
              <a class="button button-quiet" href="/app/products">Cancel</a>
              <button class="button button-primary" type="submit">Create product</button>
            </div>
          </form>
        )}
      </section>
    </Page>,
  );
});

app.post("/app/products", requireAdmin(), async (context) => {
  const form = await context.req.parseBody();
  const name = formText(form.name);
  const categoryId = positiveInteger(formText(form.category));
  const priceCents = parseMoneyToCents(formText(form.price));
  const stockText = formText(form.stock);
  const stock = /^-?\d+$/.test(stockText) ? Number(stockText) : NaN;
  if (
    name === "" ||
    name.length > 32 ||
    categoryId === null ||
    priceCents === null ||
    !Number.isSafeInteger(stock)
  ) {
    return context.redirect("/app/products/new?error=Check%20the%20product%20details", 303);
  }

  try {
    await context.env.DB.batch([
      context.env.DB.prepare(
        `INSERT INTO item (name, category, price_cents, stock)
         VALUES (?, ?, ?, ?)`,
      ).bind(name, categoryId, priceCents, stock),
      context.env.DB.prepare(
        `INSERT INTO journal (event_type, product_id, comment)
         VALUES (200, last_insert_rowid(), 'Product created')`,
      ),
    ]);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: item.name")
    ) {
      return context.redirect(
        "/app/products/new?error=That%20product%20already%20exists",
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/products?notice=Product%20created", 303);
});

app.get("/app/products/:id/edit", requireAdmin(), async (context) => {
  const productId = positiveInteger(context.req.param("id"));
  if (productId === null) return context.notFound();
  const [product, categories] = await Promise.all([
    context.env.DB.prepare(
      `SELECT prod_id, name, category, active, price_cents, stocktaken
       FROM item WHERE prod_id = ?`,
    )
      .bind(productId)
      .first<Pick<ProductRow, "prod_id" | "name" | "category" | "active" | "price_cents" | "stocktaken">>(),
    context.env.DB.prepare(
      "SELECT cat_id, cat_name, default_price_cents FROM category ORDER BY cat_name",
    ).all<CategoryRow>(),
  ]);
  if (!product) return context.notFound();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page title="Edit product" user={context.get("user")} csrf={csrf}>
      <section class="panel narrow">
        <h2>Product details</h2>
        <form method="post" action={`/app/products/${productId}/edit`} class="form-grid">
          <CsrfField token={csrf} />
          <label>Product name<input name="name" value={product.name} maxlength={32} required /></label>
          <label>
            Category
            <select name="category" required>
              {categories.results.map((category) => (
                <option value={category.cat_id} selected={category.cat_id === product.category}>
                  {category.cat_name}
                </option>
              ))}
            </select>
          </label>
          <label>Price (AUD)<input name="price" value={(product.price_cents / 100).toFixed(2)} inputmode="decimal" required /></label>
          <label class="inline-check">
            <input type="checkbox" name="active" value="1" checked={product.active === 1} />
            Active and available for sale
          </label>
          <label class="inline-check">
            <input type="checkbox" name="stocktaken" value="1" checked={product.stocktaken === 1} />
            Include in stocktake
          </label>
          <p class="subtle">Stock quantity is changed through restocking, write-offs, and stocktakes.</p>
          <div class="form-actions">
            <a class="button button-quiet" href="/app/products">Cancel</a>
            <button class="button button-primary" type="submit">Save product</button>
          </div>
        </form>
      </section>
    </Page>,
  );
});

app.post("/app/products/:id/edit", requireAdmin(), async (context) => {
  const productId = positiveInteger(context.req.param("id"));
  if (productId === null) return context.notFound();
  const form = await context.req.parseBody();
  const name = formText(form.name);
  const categoryId = positiveInteger(formText(form.category));
  const priceCents = parseMoneyToCents(formText(form.price));
  if (
    name === "" ||
    name.length > 32 ||
    categoryId === null ||
    priceCents === null
  ) {
    return context.redirect(
      `/app/products/${productId}/edit?error=Check%20the%20product%20details`,
      303,
    );
  }
  if (
    !(await context.env.DB.prepare("SELECT 1 FROM category WHERE cat_id = ?")
      .bind(categoryId)
      .first())
  ) {
    return context.redirect(
      `/app/products/${productId}/edit?error=Choose%20a%20valid%20category`,
      303,
    );
  }

  try {
    const [update] = await context.env.DB.batch([
      context.env.DB.prepare(
        `UPDATE item
         SET name = ?, category = ?, active = ?, stocktaken = ?, price_cents = ?
         WHERE prod_id = ? RETURNING prod_id`,
      ).bind(
        name,
        categoryId,
        form.active === "1" ? 1 : 0,
        form.stocktaken === "1" ? 1 : 0,
        priceCents,
        productId,
      ),
      context.env.DB.prepare(
        `INSERT INTO journal (event_type, product_id, comment)
         SELECT 201, prod_id, 'Product details updated'
         FROM item WHERE prod_id = ?`,
      ).bind(productId),
    ]);
    if (!update.results?.length) return context.notFound();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: item.name")
    ) {
      return context.redirect(
        `/app/products/${productId}/edit?error=That%20product%20already%20exists`,
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/products?notice=Product%20updated", 303);
});

app.post("/app/products/:id/restock", async (context) => {
  const productId = positiveInteger(context.req.param("id"));
  if (productId === null) return context.notFound();
  const form = await context.req.parseBody();
  const quantity = positiveInteger(formText(form.quantity));
  const unitCostCents = parseMoneyToCents(formText(form.unit_cost));
  if (quantity === null || unitCostCents === null) {
    return context.redirect("/app/products?error=Enter%20a%20valid%20restock", 303);
  }
  try {
    await recordRestock(context.env.DB, {
      requestId: formText(form.request_id),
      productId,
      quantity,
      unitCostCents,
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(
        `/app/products?error=${encodeURIComponent(error.message)}`,
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/products?notice=Stock%20updated", 303);
});

app.post("/app/products/:id/writeoff", async (context) => {
  const productId = positiveInteger(context.req.param("id"));
  if (productId === null) return context.notFound();
  const form = await context.req.parseBody();
  const quantity = positiveInteger(formText(form.quantity));
  const comment = formText(form.comment);
  if (quantity === null || comment.length > 128) {
    return context.redirect("/app/products?error=Enter%20a%20valid%20write-off", 303);
  }
  try {
    await recordWriteOff(context.env.DB, {
      requestId: formText(form.request_id),
      productId,
      quantity,
      comment: comment || null,
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(
        `/app/products?error=${encodeURIComponent(error.message)}`,
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/products?notice=Stock%20written%20off", 303);
});

app.get("/app/stocktake", async (context) => {
  const products = await context.env.DB.prepare(
    `SELECT i.prod_id, i.name, c.cat_name, i.stock
     FROM item i JOIN category c ON c.cat_id = i.category
     WHERE i.stocktaken = 1 ORDER BY c.cat_name, i.name LIMIT 100`,
  ).all<{ prod_id: number; name: string; cat_name: string; stock: number }>();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Stocktake"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <section class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Inventory control</p>
            <h2>Enter counted quantities</h2>
          </div>
          <a class="button button-quiet" href="/app/products">Back to inventory</a>
        </div>
        {products.results.length === 0 ? (
          <p class="empty-state">No products are configured for stocktake.</p>
        ) : (
          <form method="post" action="/app/stocktake" data-confirm="Apply these stock counts?">
            <CsrfField token={csrf} />
            <input type="hidden" name="request_id" value={crypto.randomUUID()} />
            <p class="subtle">Leave a count blank to skip that product. Counts are recorded with an audit entry.</p>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Product</th><th>Current stock</th><th>Counted quantity</th></tr></thead>
                <tbody>
                  {products.results.map((product) => (
                    <tr>
                      <td><strong>{product.name}</strong><small class="table-secondary">{product.cat_name}</small></td>
                      <td>{product.stock}</td>
                      <td>
                        <label class="sr-only" for={`count-${product.prod_id}`}>Counted quantity for {product.name}</label>
                        <input
                          id={`count-${product.prod_id}`}
                          name={`count_${product.prod_id}`}
                          type="number"
                          min="0"
                          max="1000000"
                          step="1"
                          inputmode="numeric"
                          placeholder="Skip"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div class="form-actions">
              <button class="button button-primary" type="submit">Apply counts</button>
            </div>
          </form>
        )}
      </section>
    </Page>,
  );
});

app.post("/app/stocktake", async (context) => {
  const form = await context.req.parseBody();
  const products = await context.env.DB.prepare(
    `SELECT prod_id, stock FROM item
     WHERE stocktaken = 1 ORDER BY prod_id LIMIT 100`,
  ).all<{ prod_id: number; stock: number }>();
  const counts: { productId: number; quantity: number }[] = [];
  for (const product of products.results) {
    const quantityText = formText(form[`count_${product.prod_id}`]);
    if (quantityText === "") continue;
    if (!/^(0|[1-9]\d*)$/.test(quantityText)) {
      return context.redirect("/app/stocktake?error=Enter%20whole%20number%20counts", 303);
    }
    const quantity = Number(quantityText);
    if (!Number.isSafeInteger(quantity) || quantity > 1_000_000) {
      return context.redirect("/app/stocktake?error=Enter%20valid%20counts", 303);
    }
    if (quantity !== product.stock) {
      counts.push({ productId: product.prod_id, quantity });
    }
  }
  if (counts.length === 0) {
    return context.redirect("/app/stocktake?notice=No%20stock%20changes%20to%20apply", 303);
  }
  try {
    await recordStocktake(context.env.DB, formText(form.request_id), counts);
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(
        `/app/stocktake?error=${encodeURIComponent(error.message)}`,
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/stocktake?notice=Stocktake%20recorded", 303);
});

app.get("/app/sales", async (context) => {
  const [productsResult, membersResult] = await Promise.all([
    context.env.DB.prepare(
      `SELECT i.prod_id, i.name, i.price_cents, c.cat_name
       FROM item i JOIN category c ON c.cat_id = i.category
       WHERE i.active = 1 ORDER BY c.cat_name, i.name`,
    ).all<ProductOption>(),
    context.env.DB.prepare(
      `SELECT m.m_id, m.first_name, m.last_name, r.rank_abbrev
       FROM members m LEFT JOIN rank r ON r.rank_id = m.rank_id
       WHERE m.active = 1 ORDER BY m.last_name, m.first_name`,
    ).all<MemberRow>(),
  ]);
  const productsResultRows = productsResult.results;
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Record a sale"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <section class="panel">
        <p class="eyebrow">One item per transaction</p>
        <h2>Sale details</h2>
        {productsResultRows.length === 0 ? (
          <p class="empty-state">There are no active products available.</p>
        ) : (
          <form method="post" action="/app/sales" class="form-grid">
            <CsrfField token={csrf} />
            <input type="hidden" name="request_id" value={crypto.randomUUID()} />
            <label>
              Sale type
              <select name="sale_type" id="sale-type">
                <option value="member">Charge a member</option>
                <option value="cash">Cash sale</option>
                <option value="shout">Shout</option>
              </select>
            </label>
            <label>
              Member
              <select name="member_id" required>
                <option value="">Select member</option>
                {membersResult.results.map((member) => (
                  <option value={member.m_id}>
                    {member.rank_abbrev ? `${member.rank_abbrev} ` : ""}
                    {member.last_name}, {member.first_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Product
              <select name="product_id" required>
                {productsResultRows.map((product) => (
                  <option value={product.prod_id}>
                    {product.cat_name} - {product.name} ({formatMoney(product.price_cents)})
                  </option>
                ))}
              </select>
            </label>
            <label>Quantity<input name="quantity" type="number" min="1" max="1000000" value="1" required /></label>
            <div class="form-actions">
              <button class="button button-primary" type="submit">Record sale</button>
            </div>
          </form>
        )}
      </section>
      <p class="subtle">Sales and member balance changes are recorded together. Repeating a submitted form will not charge twice.</p>
    </Page>,
  );
});

app.post("/app/sales", async (context) => {
  const form = await context.req.parseBody();
  const saleType = formText(form.sale_type);
  const productId = positiveInteger(formText(form.product_id));
  const quantity = positiveInteger(formText(form.quantity));
  const memberIdText = formText(form.member_id);
  const memberId = memberIdText === "" ? null : positiveInteger(memberIdText);
  const requestId = formText(form.request_id);
  if (
    productId === null ||
    quantity === null ||
    !["member", "cash", "shout"].includes(saleType) ||
    (memberIdText !== "" && memberId === null) ||
    (saleType === "member" && memberId === null) ||
    (saleType !== "member" && memberId !== null)
  ) {
    return context.redirect("/app/sales?error=Check%20the%20sale%20details", 303);
  }
  try {
    await recordSale(context.env.DB, {
      requestId,
      productId,
      quantity,
      saleType: saleType as "member" | "cash" | "shout",
      memberId,
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(
        `/app/sales?error=${encodeURIComponent(error.message)}`,
        303,
      );
    }
    throw error;
  }
  return context.redirect("/app/sales?notice=Sale%20recorded", 303);
});

app.get("/app/reports", async (context) => {
  const [balances, journal, stock, totals] = await Promise.all([
    context.env.DB.prepare(
      `SELECT m.m_id, m.first_name, m.last_name, r.rank_abbrev, m.balance_cents
       FROM members m LEFT JOIN rank r ON r.rank_id = m.rank_id
       WHERE m.active = 1 ORDER BY m.balance_cents DESC, m.last_name LIMIT 200`,
    ).all<MemberRow>(),
    context.env.DB.prepare(
      `SELECT j.timestamp, e.event_description, j.comment,
              CASE WHEN m.m_id IS NOT NULL THEN m.last_name || ', ' || m.first_name END AS member_name,
              i.name AS product_name
       FROM journal j
       JOIN event_types e ON e.event_type = j.event_type
       LEFT JOIN members m ON m.m_id = j.member_id
       LEFT JOIN item i ON i.prod_id = j.product_id
       ORDER BY j.timestamp DESC, j.event_id DESC LIMIT 50`,
    ).all<JournalRow>(),
    context.env.DB.prepare(
      `SELECT i.prod_id, i.name, c.cat_name, i.stock, i.price_cents
       FROM item i JOIN category c ON c.cat_id = i.category
       WHERE i.active = 1 ORDER BY i.stock, i.name LIMIT 200`,
    ).all<ProductRow>(),
    context.env.DB.prepare(
      `SELECT
         COALESCE((SELECT SUM(balance_cents) FROM members), 0) AS balance_cents,
         COALESCE((SELECT SUM(stock * price_cents) FROM item), 0) AS stock_value_cents`,
    ).first<{ balance_cents: number; stock_value_cents: number }>(),
  ]);
  return context.html(
    <Page title="Reports" user={context.get("user")} csrf={context.get("csrfToken")}>
      <div class="report-toolbar">
        <p class="subtle">Current account totals, stock levels and audit history.</p>
        <div class="button-row">
          <a class="button button-quiet" href="/app/reports/margins">Profit margins</a>
          <a class="button button-quiet" href="/app/reports/journal">Search journal</a>
          <button class="button button-quiet" type="button" data-print>Print report</button>
        </div>
      </div>
      <div class="summary-row">
        <section class="metric-card">
          <span>Member balances</span>
          <strong>{formatMoney(totals?.balance_cents ?? 0)}</strong>
        </section>
        <section class="metric-card">
          <span>Stock at sale price</span>
          <strong>{formatMoney(totals?.stock_value_cents ?? 0)}</strong>
        </section>
      </div>
      <section class="panel">
        <h2>Member balances</h2>
        <DataTable
          headings={["Member", "Balance"]}
          rows={balances.results.map((member) => [
            `${member.rank_abbrev ? `${member.rank_abbrev} ` : ""}${member.last_name}, ${member.first_name}`,
            formatMoney(member.balance_cents),
          ])}
        />
      </section>
      <section class="panel">
        <h2>Inventory overview</h2>
        <DataTable
          headings={["Product", "Category", "In stock", "Price"]}
          rows={stock.results.map((product) => [
            product.name,
            product.cat_name,
            String(product.stock),
            formatMoney(product.price_cents),
          ])}
        />
      </section>
      <section class="panel">
        <h2>Recent journal</h2>
        <DataTable
          headings={["Date", "Event", "Member", "Product", "Details"]}
          rows={journal.results.map((entry) => [
            entry.timestamp,
            entry.event_description,
            entry.member_name ?? "-",
            entry.product_name ?? "-",
            entry.comment ?? "-",
          ])}
        />
      </section>
    </Page>,
  );
});

app.get("/app/reports/margins", async (context) => {
  const products = await getProductMargins(context.env.DB);
  return context.html(
    <Page title="Profit margins" user={context.get("user")} csrf={context.get("csrfToken")}>
      <section class="panel">
        <div class="report-toolbar">
          <div>
            <p class="eyebrow">Weighted restock cost</p>
            <h2>Product margins</h2>
            <p class="subtle">Average unit cost is weighted by recorded restock quantities.</p>
          </div>
          <div class="button-row">
            <a class="button button-quiet" href="/app/reports">Reports</a>
            <button class="button button-primary" type="button" data-print>Print report</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Average unit cost</th>
                <th>Sale price</th>
                <th>Unit margin</th>
                <th>Margin</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const margin = product.average_cost_cents === null
                  ? null
                  : product.sale_price_cents - product.average_cost_cents;
                const percentage = margin === null || product.sale_price_cents === 0
                  ? "-"
                  : `${((margin / product.sale_price_cents) * 100).toFixed(1)}%`;
                return (
                  <tr>
                    <td>
                      <strong>{product.name}</strong>
                      <small class="table-secondary">{product.cat_name}</small>
                    </td>
                    <td>{product.average_cost_cents === null ? "No restock data" : formatMoney(product.average_cost_cents)}</td>
                    <td>{formatMoney(product.sale_price_cents)}</td>
                    <td>{margin === null ? "-" : formatMoney(margin)}</td>
                    <td>{percentage}</td>
                  </tr>
                );
              })}
              {products.length === 0 ? (
                <tr><td class="empty-state" colspan={5}>No products have been added yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </Page>,
  );
});

app.get("/app/reports/journal", async (context) => {
  const today = new Date().toISOString().slice(0, 10);
  const defaultFrom = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const from = context.req.query("from") ?? defaultFrom;
  const to = context.req.query("to") ?? today;
  const eventText = context.req.query("event") ?? "";
  const memberText = context.req.query("member") ?? "";
  const productText = context.req.query("product") ?? "";
  const eventType = eventText === "" ? null : positiveInteger(eventText);
  const memberId = memberText === "" ? null : positiveInteger(memberText);
  const productId = productText === "" ? null : positiveInteger(productText);
  const page = positiveInteger(context.req.query("page") ?? "") ?? 1;
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const timestamp = Date.parse(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(timestamp) &&
      new Date(timestamp).toISOString().slice(0, 10) === value
    );
  };
  const invalidFilters =
    !validDate(from) ||
    !validDate(to) ||
    from > to ||
    (eventText !== "" && eventType === null) ||
    (memberText !== "" && memberId === null) ||
    (productText !== "" && productId === null) ||
    page > 10_000;
  const [eventTypes, members, products] = await Promise.all([
    context.env.DB.prepare(
      "SELECT event_type, event_description FROM event_types ORDER BY event_type",
    ).all<{ event_type: number; event_description: string }>(),
    context.env.DB.prepare(
      `SELECT m_id, first_name, last_name, r.rank_abbrev
       FROM members m LEFT JOIN rank r ON r.rank_id = m.rank_id
       ORDER BY m.last_name, m.first_name LIMIT 250`,
    ).all<{ m_id: number; first_name: string; last_name: string; rank_abbrev: string | null }>(),
    context.env.DB.prepare(
      "SELECT prod_id, name FROM item ORDER BY name LIMIT 250",
    ).all<{ prod_id: number; name: string }>(),
  ]);
  let entries: JournalRow[] = [];
  let hasMore = false;
  if (!invalidFilters) {
    const result = await context.env.DB.prepare(
      `SELECT j.timestamp, e.event_description, j.comment,
              CASE WHEN m.m_id IS NOT NULL THEN m.last_name || ', ' || m.first_name END AS member_name,
              i.name AS product_name
       FROM journal j
       JOIN event_types e ON e.event_type = j.event_type
       LEFT JOIN members m ON m.m_id = j.member_id
       LEFT JOIN item i ON i.prod_id = j.product_id
       WHERE j.timestamp >= ? AND j.timestamp <= ?
         AND (? IS NULL OR j.event_type = ?)
         AND (? IS NULL OR j.member_id = ?)
         AND (? IS NULL OR j.product_id = ?)
       ORDER BY j.timestamp DESC, j.event_id DESC
       LIMIT 101 OFFSET ?`,
    )
      .bind(
        `${from} 00:00:00`,
        `${to} 23:59:59`,
        eventType,
        eventType,
        memberId,
        memberId,
        productId,
        productId,
        (page - 1) * 100,
      )
      .all<JournalRow>();
    entries = result.results.slice(0, 100);
    hasMore = result.results.length > 100;
  }
  const pageQuery = new URLSearchParams({
    from,
    to,
    event: eventText,
    member: memberText,
    product: productText,
  });
  const olderQuery = new URLSearchParams(pageQuery);
  olderQuery.set("page", String(page + 1));
  const newerQuery = new URLSearchParams(pageQuery);
  newerQuery.set("page", String(page - 1));
  return context.html(
    <Page
      title="Journal search"
      user={context.get("user")}
      csrf={context.get("csrfToken")}
      error={invalidFilters ? "Choose valid dates and filters." : context.req.query("error")}
    >
      <section class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">Audit history</p><h2>Search journal entries</h2></div>
          <button class="button button-quiet" type="button" data-print>Print results</button>
        </div>
        <form method="get" action="/app/reports/journal" class="form-grid">
          <label>From<input type="date" name="from" value={from} required /></label>
          <label>To<input type="date" name="to" value={to} required /></label>
          <label>
            Event type
            <select name="event">
              <option value="">Any event</option>
              {eventTypes.results.map((event) => (
                <option value={event.event_type} selected={event.event_type === eventType}>
                  {event.event_description}
                </option>
              ))}
            </select>
          </label>
          <label>
            Member
            <select name="member">
              <option value="">Any member</option>
              {members.results.map((member) => (
                <option value={member.m_id} selected={member.m_id === memberId}>
                  {member.rank_abbrev ? `${member.rank_abbrev} ` : ""}
                  {member.last_name}, {member.first_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Product
            <select name="product">
              <option value="">Any product</option>
              {products.results.map((product) => (
                <option value={product.prod_id} selected={product.prod_id === productId}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
          <div class="form-actions">
            <button class="button button-primary" type="submit">Search journal</button>
          </div>
        </form>
        <DataTable
          headings={["Date", "Event", "Member", "Product", "Details"]}
          rows={entries.map((entry) => [
            entry.timestamp,
            entry.event_description,
            entry.member_name ?? "-",
            entry.product_name ?? "-",
            entry.comment ?? "-",
          ])}
        />
        <nav class="report-toolbar" aria-label="Journal pages">
          {page > 1 ? (
            <a class="text-link" href={`/app/reports/journal?${newerQuery.toString()}`}>
              Newer entries
            </a>
          ) : <span />}
          {hasMore ? (
            <a class="text-link" href={`/app/reports/journal?${olderQuery.toString()}`}>
              Older entries
            </a>
          ) : null}
        </nav>
      </section>
    </Page>,
  );
});

app.get("/app/billing", requireAdmin(), async (context) => {
  const [latest, memberCount, subscriptionAmount] = await Promise.all([
    context.env.DB.prepare(
      `SELECT run_id, created_at, period_start
       FROM billing_run ORDER BY run_id DESC LIMIT 1`,
    ).first<{ run_id: number; created_at: string; period_start: string }>(),
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM members").first<{ count: number }>(),
    context.env.DB.prepare(
      "SELECT value FROM settings WHERE title = 'subs_amount'",
    ).first<{ value: number }>(),
  ]);
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Billing"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <div class="two-column">
        <section class="panel">
          <p class="eyebrow">Account snapshots</p>
          <h2>Generate a balance report</h2>
          <p>
            Create a dated snapshot of all {memberCount?.count ?? 0} member balances.
            This records the balance history without changing member accounts.
          </p>
          {latest ? (
            <p class="subtle">
              Latest snapshot: {latest.created_at} ·{" "}
              <a href={`/app/billing/${latest.run_id}`}>Open report</a>
            </p>
          ) : <p class="subtle">No billing snapshots have been generated yet.</p>}
          <form
            method="post"
            action="/app/billing"
            class="form-actions"
            data-confirm="Generate and record a new balance snapshot?"
          >
            <CsrfField token={csrf} />
            <input type="hidden" name="request_id" value={crypto.randomUUID()} />
            <button class="button button-primary" type="submit">Generate snapshot</button>
          </form>
        </section>
        <section class="panel">
          <p class="eyebrow">Fortnightly accounts</p>
          <h2>Apply subscriptions</h2>
          <p>
            Add {formatMoney(subscriptionAmount?.value ?? 0)} to every ARA member
            account, including inactive accounts. Balances and journal entries
            are updated together.
          </p>
          <form
            method="post"
            action="/app/subscriptions"
            class="form-actions"
            data-confirm="Add fortnightly subscriptions to all ARA member accounts?"
          >
            <CsrfField token={csrf} />
            <input type="hidden" name="request_id" value={crypto.randomUUID()} />
            <button class="button button-primary" type="submit">Apply subscriptions</button>
          </form>
        </section>
      </div>
    </Page>,
  );
});

app.post("/app/subscriptions", requireAdmin(), async (context) => {
  const form = await context.req.parseBody();
  try {
    const run = await recordFortnightlySubscriptions(
      context.env.DB,
      formText(form.request_id),
    );
    const notice = encodeURIComponent(
      `${run.member_count} accounts updated; ${formatMoney(run.total_cents)} added`,
    );
    return context.redirect(`/app/billing?notice=${notice}`, 303);
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(`/app/billing?error=${encodeURIComponent(error.message)}`, 303);
    }
    throw error;
  }
});

app.post("/app/billing", requireAdmin(), async (context) => {
  const form = await context.req.parseBody();
  try {
    const run = await generateBillingSnapshot(
      context.env.DB,
      formText(form.request_id),
    );
    return context.redirect(`/app/billing/${run.run_id}?notice=Snapshot%20generated`, 303);
  } catch (error) {
    if (error instanceof DomainError) {
      return context.redirect(`/app/billing?error=${encodeURIComponent(error.message)}`, 303);
    }
    throw error;
  }
});

app.get("/app/billing/:id", requireAdmin(), async (context) => {
  const runId = positiveInteger(context.req.param("id"));
  if (runId === null) return context.notFound();
  const run = await findBillingRun(context.env.DB, runId);
  if (!run) return context.notFound();
  const balances = await getBillingBalances(context.env.DB, runId);
  const totalCents = balances.reduce((total, row) => total + row.balance_cents, 0);
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Balance snapshot"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
    >
      <section class="panel">
        <div class="report-toolbar">
          <div>
            <p class="eyebrow">Generated {run.created_at}</p>
            <h2>Member account balances</h2>
            <p class="subtle">Previous snapshot: {run.period_start}</p>
          </div>
          <div class="button-row">
            <a class="button button-quiet" href="/app/billing">Billing</a>
            <button class="button button-primary" type="button" data-print>Print / Save PDF</button>
          </div>
        </div>
        <div class="summary-row">
          <section class="metric-card"><span>Accounts</span><strong>{balances.length}</strong></section>
          <section class="metric-card"><span>Total outstanding</span><strong>{formatMoney(totalCents)}</strong></section>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Member</th><th>Balance</th><th>Statement</th></tr></thead>
            <tbody>
              {balances.map((member) => (
                <tr>
                  <td>
                    {member.rank_abbrev ? `${member.rank_abbrev} ` : ""}
                    {member.last_name}, {member.first_name}
                  </td>
                  <td>{formatMoney(member.balance_cents)}</td>
                  <td>
                    <a class="text-link" href={`/app/billing/${runId}/members/${member.member_id}`}>
                      View statement
                    </a>
                  </td>
                </tr>
              ))}
              {balances.length === 0 ? <tr><td class="empty-state" colspan={3}>There are no member balances in this snapshot.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </Page>,
  );
});

app.get("/app/billing/:runId/members/:memberId", requireAdmin(), async (context) => {
  const runId = positiveInteger(context.req.param("runId"));
  const memberId = positiveInteger(context.req.param("memberId"));
  const page = positiveInteger(context.req.query("page") ?? "") ?? 1;
  if (runId === null || memberId === null || page > 10_000) return context.notFound();
  const [run, member] = await Promise.all([
    findBillingRun(context.env.DB, runId),
    findBillingBalance(context.env.DB, runId, memberId),
  ]);
  if (!run || !member) return context.notFound();
  const activity = await getBillingActivity(context.env.DB, run, memberId, page);
  const csrf = context.get("csrfToken");
  const title = `${member.rank_abbrev ? `${member.rank_abbrev} ` : ""}${member.first_name} ${member.last_name}`;
  return context.html(
    <Page title={`${title} statement`} user={context.get("user")} csrf={csrf}>
      <section class="panel">
        <div class="report-toolbar">
          <div>
            <p class="eyebrow">Billing period {run.period_start} to {run.created_at}</p>
            <h2>{title}</h2>
            <p class="subtle">Balance at snapshot: {formatMoney(member.balance_cents)}</p>
          </div>
          <div class="button-row">
            <a class="button button-quiet" href={`/app/billing/${runId}`}>All balances</a>
            <button class="button button-primary" type="button" data-print>Print / Save PDF</button>
          </div>
        </div>
        <DataTable
          headings={["Date", "Activity", "Details", "Amount"]}
          rows={activity.rows.map((entry) => [
            entry.created_at,
            entry.activity_type,
            entry.description,
            entry.amount_cents === null ? "-" : formatMoney(entry.amount_cents),
          ])}
        />
        <nav class="report-toolbar" aria-label="Statement pages">
          {page > 1 ? (
            <a class="text-link" href={`?page=${page - 1}`}>Newer activity</a>
          ) : <span />}
          {activity.hasMore ? (
            <a class="text-link" href={`?page=${page + 1}`}>Older activity</a>
          ) : null}
        </nav>
      </section>
    </Page>,
  );
});

app.get("/app/users", requireAdmin(), async (context) => {
  const users = await context.env.DB.prepare(
    `SELECT user_id, email, display_name, role, active, created_at
     FROM users ORDER BY display_name, email`,
  ).all<UserRow>();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Users"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <section class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">Access control</p><h2>People with app access</h2></div>
        </div>
        <DataTable
          headings={["Name", "Email", "Role", "Status", "Action"]}
          rows={users.results.map((member) => [
            member.display_name,
            member.email,
            member.role,
            member.active ? "Active" : "Disabled",
            member.user_id === context.get("user").user_id ? (
              "Current account"
            ) : (
              <form method="post" action={`/app/users/${member.user_id}/active`}>
                <CsrfField token={csrf} />
                <input type="hidden" name="active" value={member.active ? "0" : "1"} />
                <button class="button button-quiet" type="submit">
                  {member.active ? "Disable" : "Enable"}
                </button>
              </form>
            ),
          ])}
        />
      </section>
      <section class="panel narrow">
        <h2>Add an operator</h2>
        <p class="subtle">The person must also be allowed by your Cloudflare Access application policy.</p>
        <form method="post" action="/app/users" class="form-grid">
          <CsrfField token={csrf} />
          <label>Name<input name="display_name" maxlength={80} required /></label>
          <label>Email<input name="email" type="email" maxlength={254} required /></label>
          <label>
            Role
            <select name="role">
              <option value="operator">Operator</option>
              <option value="admin">Administrator</option>
            </select>
          </label>
          <div class="form-actions">
            <button class="button button-primary" type="submit">Add user</button>
          </div>
        </form>
      </section>
    </Page>,
  );
});

app.post("/app/users", requireAdmin(), async (context) => {
  const form = await context.req.parseBody();
  const email = formText(form.email).toLowerCase();
  const displayName = formText(form.display_name);
  const role = formText(form.role);
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    displayName === "" ||
    displayName.length > 80 ||
    !["admin", "operator"].includes(role)
  ) {
    return context.redirect("/app/users?error=Check%20the%20user%20details", 303);
  }
  try {
    await context.env.DB.batch([
      context.env.DB.prepare(
        "INSERT INTO users (email, display_name, role) VALUES (?, ?, ?)",
      ).bind(email, displayName, role),
      context.env.DB.prepare(
        "INSERT INTO journal (event_type, comment) VALUES (900, ?)",
      ).bind(`Added ${role} account: ${email}`),
    ]);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: users.email")
    ) {
      return context.redirect("/app/users?error=That%20email%20already%20has%20access", 303);
    }
    throw error;
  }
  return context.redirect("/app/users?notice=User%20added", 303);
});

app.post("/app/users/:id/active", requireAdmin(), async (context) => {
  const userId = positiveInteger(context.req.param("id"));
  if (userId === null) return context.notFound();
  const form = await context.req.parseBody();
  const active = formText(form.active);
  if (!["0", "1"].includes(active) || userId === context.get("user").user_id) {
    return context.redirect("/app/users?error=That%20user%20cannot%20be%20changed", 303);
  }
  const [update] = await context.env.DB.batch([
    context.env.DB.prepare(
      `UPDATE users
       SET active = ?
       WHERE user_id = ?
         AND (? = 1 OR role != 'admin' OR (
           SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1
         ) > 1)
       RETURNING email`,
    ).bind(Number(active), userId, Number(active)),
    context.env.DB.prepare(
      `INSERT INTO journal (event_type, comment)
       SELECT 900, ? || ': ' || email
       FROM users WHERE user_id = ? AND active = ?`,
    ).bind(
      `${active === "1" ? "Enabled" : "Disabled"} account`,
      userId,
      Number(active),
    ),
  ]);
  if (!update.results?.length) {
    return context.redirect(
      "/app/users?error=Cannot%20disable%20the%20last%20active%20administrator",
      303,
    );
  }
  return context.redirect("/app/users?notice=User%20access%20updated", 303);
});

app.get("/app/settings", requireAdmin(), async (context) => {
  const [settings, unit] = await Promise.all([
    context.env.DB.prepare("SELECT title, value FROM settings ORDER BY title").all<SettingRow>(),
    context.env.DB.prepare("SELECT name FROM unit_name WHERE id = 1").first<{ name: string }>(),
  ]);
  const moneyKeys = new Set(["member_green", "member_notice", "member_warning", "shout", "subs_amount"]);
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Settings"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <section class="panel narrow">
        <h2>Club settings</h2>
        <form method="post" action="/app/settings" class="form-grid">
          <CsrfField token={csrf} />
          <label>Unit name<input name="unit_name" maxlength={32} value={unit?.name ?? ""} required /></label>
          {settings.results.map((setting) => (
            <label>
              {setting.title.replaceAll("_", " ")}
              <input
                name={setting.title}
                inputmode={moneyKeys.has(setting.title) ? "decimal" : "numeric"}
                value={
                  moneyKeys.has(setting.title)
                    ? `${Math.floor(setting.value / 100)}.${String(setting.value % 100).padStart(2, "0")}`
                    : setting.value
                }
                required
              />
              {moneyKeys.has(setting.title) ? <small>Amount in AUD</small> : null}
            </label>
          ))}
          <div class="form-actions">
            <button class="button button-primary" type="submit">Save settings</button>
          </div>
        </form>
      </section>
    </Page>,
  );
});

app.post("/app/settings", requireAdmin(), async (context) => {
  const form = await context.req.parseBody();
  const allowedSettings = new Set([
    "member_green",
    "member_notice",
    "member_warning",
    "shout",
    "stock_green",
    "stock_notice",
    "stock_warning",
    "subs_amount",
  ]);
  const moneyKeys = new Set(["member_green", "member_notice", "member_warning", "shout", "subs_amount"]);
  const statements: D1PreparedStatement[] = [];
  for (const key of allowedSettings) {
    const value = formText(form[key]);
    const storedValue = moneyKeys.has(key)
      ? parseMoneyToCents(value)
      : /^(0|[1-9]\d*)$/.test(value)
        ? Number(value)
        : null;
    if (storedValue === null || !Number.isSafeInteger(storedValue)) {
      return context.redirect(
        "/app/settings?error=Enter%20valid%20non-negative%20settings",
        303,
      );
    }
    statements.push(
      context.env.DB.prepare("UPDATE settings SET value = ? WHERE title = ?").bind(
        storedValue,
        key,
      ),
    );
  }
  const unitName = formText(form.unit_name);
  if (unitName === "" || unitName.length > 32) {
    return context.redirect("/app/settings?error=Enter%20a%20valid%20unit%20name", 303);
  }
  statements.push(
    context.env.DB.prepare("UPDATE unit_name SET name = ? WHERE id = 1").bind(unitName),
    context.env.DB.prepare("INSERT INTO journal (event_type, comment) VALUES (901, 'Settings updated')"),
  );
  await context.env.DB.batch(statements);
  return context.redirect("/app/settings?notice=Settings%20saved", 303);
});

app.get("/app/categories", requireAdmin(), async (context) => {
  const categories = await context.env.DB.prepare(
    "SELECT cat_id, cat_name, default_price_cents FROM category ORDER BY cat_name",
  ).all<CategoryRow>();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page title="Categories" user={context.get("user")} csrf={csrf}>
      <section class="panel narrow">
        <h2>Product categories</h2>
        <DataTable
          headings={["Category", "Default price"]}
          rows={categories.results.map((category) => [
            category.cat_name,
            formatMoney(category.default_price_cents),
          ])}
        />
        <form method="post" action="/app/categories" class="inline-form">
          <CsrfField token={csrf} />
          <label>Category name<input name="name" maxlength={32} required /></label>
          <label>Default price<input name="default_price" inputmode="decimal" value="0.00" required /></label>
          <button class="button button-primary" type="submit">Add category</button>
        </form>
      </section>
    </Page>,
  );
});

app.post("/app/categories", requireAdmin(), async (context) => {
  const form = await context.req.parseBody();
  const name = formText(form.name);
  const defaultPrice = parseMoneyToCents(formText(form.default_price));
  if (name === "" || name.length > 32 || defaultPrice === null) {
    return context.redirect("/app/categories?error=Check%20the%20category%20details", 303);
  }
  try {
    await context.env.DB.batch([
      context.env.DB.prepare(
        "INSERT INTO category (cat_name, default_price_cents) VALUES (?, ?)",
      ).bind(name, defaultPrice),
      context.env.DB.prepare(
        "INSERT INTO journal (event_type, comment) VALUES (300, 'Category created')",
      ),
    ]);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed: category.cat_name")
    ) {
      return context.redirect("/app/categories?error=That%20category%20already%20exists", 303);
    }
    throw error;
  }
  return context.redirect("/app/categories?notice=Category%20created", 303);
});

app.post("/app/sign-out", (context) =>
  context.redirect("/cdn-cgi/access/logout", 303),
);

app.notFound((context) =>
  context.html(
    <html lang="en">
      <head><title>Not found | iChit</title><link rel="stylesheet" href="/app.css" /></head>
      <body><main class="not-found"><p class="eyebrow">404</p><h1>That page is not here</h1><a href="/app">Return to overview</a></main></body>
    </html>,
    404,
  ),
);

app.onError((error, context) => {
  console.error(error);
  return context.text("Something went wrong. Please try again.", 500);
});

function CsrfField({ token }: { token: string }) {
  return <input type="hidden" name="_csrf" value={token} />;
}

interface DataTableProps {
  headings: string[];
  rows: Array<Array<Child>>;
}

const DataTable: FC<DataTableProps> = ({ headings, rows }) => (
  <div class="table-wrap">
    <table>
      <thead><tr>{headings.map((heading) => <th scope="col">{heading}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 ? (
          <tr><td class="empty-state" colspan={headings.length}>No records to show.</td></tr>
        ) : (
          rows.map((row) => <tr>{row.map((cell) => <td>{cell}</td>)}</tr>)
        )}
      </tbody>
    </table>
  </div>
);

async function dashboard(context: Context<AppBindings>) {
  const [membersCount, activeProducts, stockTotal, todaySales, unit] = await Promise.all([
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM members WHERE active = 1").first<{ count: number }>(),
    context.env.DB.prepare("SELECT COUNT(*) AS count FROM item WHERE active = 1").first<{ count: number }>(),
    context.env.DB.prepare("SELECT COALESCE(SUM(stock), 0) AS count FROM item WHERE active = 1").first<{ count: number }>(),
    context.env.DB.prepare(
      "SELECT COALESCE(SUM(total_cents), 0) AS cents FROM purchase WHERE date(created_at) = date('now')",
    ).first<{ cents: number }>(),
    context.env.DB.prepare("SELECT name FROM unit_name WHERE id = 1").first<{ name: string }>(),
  ]);
  const user = context.get("user");
  const csrf = context.get("csrfToken");
  const unitName = unit?.name ?? "Club";
  return context.html(
    <Page title="Overview" user={user} csrf={csrf}>
      <section class="welcome-card">
        <div>
          <p class="eyebrow">{unitName} Social Club</p>
          <h2>Good to see you, {user.display_name.split(" ")[0]}.</h2>
          <p>Keep member accounts, sales and stock moving from one place.</p>
        </div>
        <a class="button button-light" href="/app/sales">Record a sale</a>
      </section>
      <div class="metric-grid">
        <Metric label="Active members" value={String(membersCount?.count ?? 0)} caption="Member accounts" />
        <Metric label="Active products" value={String(activeProducts?.count ?? 0)} caption="Available to sell" />
        <Metric label="Units in stock" value={String(stockTotal?.count ?? 0)} caption="Across active products" />
        <Metric label="Today's sales" value={formatMoney(todaySales?.cents ?? 0)} caption="Recorded today" />
      </div>
      <div class="dashboard-grid">
        <section class="panel">
          <div class="section-heading">
            <div><p class="eyebrow">Quick actions</p><h2>What would you like to do?</h2></div>
          </div>
          <div class="action-grid">
            <a class="action-card" href="/app/members/new"><span class="action-icon">+</span><strong>Add a member</strong><small>Create an account</small></a>
            <a class="action-card" href="/app/sales"><span class="action-icon">$</span><strong>Record a sale</strong><small>Charge a member or record cash</small></a>
            <a class="action-card" href="/app/products"><span class="action-icon">S</span><strong>Manage stock</strong><small>Review products and restock</small></a>
            <a class="action-card" href="/app/reports"><span class="action-icon">R</span><strong>View reports</strong><small>Balances, inventory and journal</small></a>
          </div>
        </section>
        <section class="panel">
          <div class="section-heading"><div><p class="eyebrow">Safety first</p><h2>Every transaction is traceable</h2></div></div>
          <p class="subtle">Sales, payments and restocks update the related account, stock and journal records as one D1 transaction.</p>
          <a class="text-link" href="/app/reports">Review recent activity <span aria-hidden="true">&gt;</span></a>
        </section>
      </div>
    </Page>,
  );
}

function Metric({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <section class="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{caption}</small>
    </section>
  );
}

async function members(context: Context<AppBindings>) {
  const search = formText(context.req.query("q"));
  const pattern = `%${search.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
  const results = await context.env.DB.prepare(
    `SELECT m.m_id, m.first_name, m.last_name, m.rank_id, r.rank_abbrev,
            r.rank_full, m.active, m.ara, m.balance_cents
     FROM members m LEFT JOIN rank r ON r.rank_id = m.rank_id
     WHERE (? = '' OR m.first_name LIKE ? ESCAPE '\\'
       OR m.last_name LIKE ? ESCAPE '\\')
     ORDER BY m.active DESC, r.rank_id DESC, m.last_name, m.first_name
     LIMIT 250`,
  )
    .bind(search, pattern, pattern)
    .all<MemberRow>();
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Members"
      user={context.get("user")}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <section class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">Member accounts</p><h2>Find a member</h2></div>
          <a class="button button-primary" href="/app/members/new">Add member</a>
        </div>
        <form method="get" action="/app/members" class="search-form">
          <label class="sr-only" for="member-search">Search members</label>
          <input id="member-search" name="q" value={search} placeholder="Search by first or last name" />
          <button class="button button-quiet" type="submit">Search</button>
        </form>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Member</th><th>Status</th><th>Balance</th><th></th></tr></thead>
            <tbody>
              {results.results.map((member) => (
                <tr>
                  <td>
                    <a class="table-primary-link" href={`/app/members/${member.m_id}`}>
                      {member.rank_abbrev ? `${member.rank_abbrev} ` : ""}
                      {member.last_name}, {member.first_name}
                    </a>
                    <small class="table-secondary">{member.ara ? "ARA" : "Other member"}</small>
                  </td>
                  <td><span class={member.active ? "status status-active" : "status"}>{member.active ? "Active" : "Inactive"}</span></td>
                  <td class={member.balance_cents > 10_000 ? "money-warning" : ""}>{formatMoney(member.balance_cents)}</td>
                  <td><a class="text-link" href={`/app/members/${member.m_id}`}>Open account</a></td>
                </tr>
              ))}
              {results.results.length === 0 ? <tr><td class="empty-state" colspan={4}>No members match that search.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </Page>,
  );
}

async function products(context: Context<AppBindings>) {
  const results = await context.env.DB.prepare(
    `SELECT i.prod_id, i.name, i.category, c.cat_name, i.active,
            i.price_cents, i.stock, i.stocktaken
     FROM item i JOIN category c ON c.cat_id = i.category
     ORDER BY i.active DESC, c.cat_name, i.name LIMIT 250`,
  ).all<ProductRow>();
  const user = context.get("user");
  const csrf = context.get("csrfToken");
  return context.html(
    <Page
      title="Inventory"
      user={user}
      csrf={csrf}
      notice={context.req.query("notice")}
      error={context.req.query("error")}
    >
      <section class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">Stock control</p><h2>Products</h2></div>
          <div class="button-row">
            <a class="button button-quiet" href="/app/stocktake">Stocktake</a>
          {user.role === "admin" ? (
            <>
              <a class="button button-quiet" href="/app/categories">Categories</a>
              <a class="button button-primary" href="/app/products/new">Add product</a>
            </>
          ) : null}
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Restock</th><th>Write off</th>{user.role === "admin" ? <th>Edit</th> : null}</tr></thead>
            <tbody>
              {results.results.map((product) => (
                <tr>
                  <td><strong>{product.name}</strong><small class="table-secondary">{product.active ? "Active" : "Inactive"}</small></td>
                  <td>{product.cat_name}</td>
                  <td>{formatMoney(product.price_cents)}</td>
                  <td class={product.stock <= 3 ? "stock-warning" : ""}>{product.stock}</td>
                  <td>
                    <form method="post" action={`/app/products/${product.prod_id}/restock`} class="compact-form">
                      <CsrfField token={csrf} />
                      <input type="hidden" name="request_id" value={crypto.randomUUID()} />
                      <label class="sr-only" for={`qty-${product.prod_id}`}>Quantity to add</label>
                      <input id={`qty-${product.prod_id}`} name="quantity" type="number" min="1" placeholder="Qty" required />
                      <label class="sr-only" for={`cost-${product.prod_id}`}>Unit cost in AUD</label>
                      <input id={`cost-${product.prod_id}`} name="unit_cost" inputmode="decimal" placeholder="Cost" required />
                      <button class="button button-quiet" type="submit">Add stock</button>
                    </form>
                  </td>
                  <td>
                    <form
                      method="post"
                      action={`/app/products/${product.prod_id}/writeoff`}
                      class="compact-form"
                      data-confirm={`Write off stock for ${product.name}?`}
                    >
                      <CsrfField token={csrf} />
                      <input type="hidden" name="request_id" value={crypto.randomUUID()} />
                      <label class="sr-only" for={`writeoff-${product.prod_id}`}>Quantity to write off</label>
                      <input id={`writeoff-${product.prod_id}`} name="quantity" type="number" min={1} max={1_000_000} placeholder="Qty" required />
                      <label class="sr-only" for={`writeoff-comment-${product.prod_id}`}>Write-off comment</label>
                      <input id={`writeoff-comment-${product.prod_id}`} name="comment" maxlength={128} placeholder="Reason" />
                      <button class="button button-quiet" type="submit">Write off</button>
                    </form>
                  </td>
                  {user.role === "admin" ? (
                    <td><a class="text-link" href={`/app/products/${product.prod_id}/edit`}>Edit</a></td>
                  ) : null}
                </tr>
              ))}
              {results.results.length === 0 ? <tr><td class="empty-state" colspan={user.role === "admin" ? 7 : 6}>No products have been added yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </Page>,
  );
}

export default app;
