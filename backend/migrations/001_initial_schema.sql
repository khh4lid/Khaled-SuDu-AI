-- STRICT tables make SQLite enforce column types. The CHECKs repeat the API's rules
-- as a last line of defence, so no other writer can store an impossible order.

CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL
) STRICT;

CREATE TABLE orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 2 AND 120),
  quantity     INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
  due_date     TEXT    NOT NULL CHECK (due_date IS date(due_date)),
  status       TEXT    NOT NULL DEFAULT 'Pending'
                       CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  -- Due date minus days of work, as a day number. Sorting by it gives the same order as the
  -- priority score, but it never goes stale as days pass. See src/orders/orderPriority.ts.
  start_by_day REAL    NOT NULL,
  created_at   TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL,
  is_completed INTEGER NOT NULL GENERATED ALWAYS AS (status = 'Completed') VIRTUAL
) STRICT;

-- Order numbers start at 1001.
INSERT INTO sqlite_sequence (name, seq) VALUES ('orders', 1000);

-- Each index serves one view of the list, in the order it is shown, so that no page needs a sort.
-- They all end in `id`, which lets paging continue from the last row seen.
CREATE INDEX orders_by_priority        ON orders (is_completed, start_by_day, id);
CREATE INDEX orders_by_due_date        ON orders (is_completed, due_date, id);
CREATE INDEX orders_by_quantity        ON orders (is_completed, quantity, id);
CREATE INDEX orders_by_status_priority ON orders (status, start_by_day, id);
CREATE INDEX orders_by_status_updated  ON orders (status, updated_at, id);

-- One row per change, written in the same transaction as the change itself. It is the audit
-- trail, the replay log for live updates, and the outbox a message broker would read from.
CREATE TABLE order_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders (id),
  type       TEXT    NOT NULL CHECK (type IN ('order.created', 'order.status_changed')),
  status     TEXT    NOT NULL,
  actor      TEXT    NOT NULL,
  created_at TEXT    NOT NULL
) STRICT;

CREATE INDEX order_events_by_order ON order_events (order_id, id);
