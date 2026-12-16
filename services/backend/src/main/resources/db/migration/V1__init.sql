-- SmartCart AI backend — initial schema (Phase 03)
-- Coordinates follow the frontend layout contract: meters, origin at the
-- store corner, x→east, y→south.

create extension if not exists pg_trgm;

create table roles (
    id          uuid primary key default gen_random_uuid(),
    name        varchar(30) not null unique
);

create table users (
    id              uuid primary key default gen_random_uuid(),
    name            varchar(120) not null,
    email           varchar(190) not null unique,
    password_hash   varchar(100) not null,
    phone           varchar(30),
    account_status  varchar(20) not null default 'ACTIVE',
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

create table user_roles (
    user_id uuid not null references users(id) on delete cascade,
    role_id uuid not null references roles(id) on delete cascade,
    primary key (user_id, role_id)
);

create table stores (
    id          uuid primary key default gen_random_uuid(),
    store_code  varchar(40) not null unique,
    store_name  varchar(160) not null,
    address     text,
    status      varchar(20) not null default 'ACTIVE',
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table trolleys (
    id                  uuid primary key default gen_random_uuid(),
    trolley_code        varchar(40) not null,
    store_id            uuid not null references stores(id),
    status              varchar(20) not null default 'AVAILABLE',
    hardware_identifier varchar(120),
    last_seen_at        timestamptz,
    position_x          double precision,
    position_y          double precision,
    position_z          double precision,
    heading             double precision,
    movement_status     varchar(20),
    position_updated_at timestamptz,
    created_at          timestamptz not null default now(),
    updated_at          timestamptz not null default now(),
    constraint uq_trolleys_store_code unique (store_id, trolley_code)
);
create index idx_trolleys_store on trolleys(store_id);

create table shopping_sessions (
    id          uuid primary key default gen_random_uuid(),
    trolley_id  uuid not null references trolleys(id),
    store_id    uuid not null references stores(id),
    customer_id uuid references users(id),
    status      varchar(20) not null default 'ACTIVE',
    started_at  timestamptz not null default now(),
    ended_at    timestamptz,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);
create index idx_sessions_trolley_status on shopping_sessions(trolley_id, status);
create index idx_sessions_customer on shopping_sessions(customer_id);
create index idx_sessions_store on shopping_sessions(store_id);

create table categories (
    id          uuid primary key default gen_random_uuid(),
    name        varchar(120) not null,
    description text,
    image_url   varchar(500),
    icon        varchar(60),
    sort_order  integer not null default 0,
    status      varchar(20) not null default 'ACTIVE',
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table products (
    id              uuid primary key default gen_random_uuid(),
    product_name    varchar(200) not null,
    description     text,
    sku             varchar(60) not null unique,
    barcode         varchar(60) unique,
    category_id     uuid not null references categories(id),
    brand           varchar(120),
    price           numeric(12,2) not null check (price >= 0),
    discount_price  numeric(12,2) check (discount_price >= 0),
    image_url       varchar(500),
    calories        numeric(10,2) check (calories >= 0),
    protein         numeric(10,2) check (protein >= 0),
    carbohydrates   numeric(10,2) check (carbohydrates >= 0),
    sugar           numeric(10,2) check (sugar >= 0),
    fat             numeric(10,2) check (fat >= 0),
    serving_size    varchar(60),
    tags            jsonb not null default '[]',
    status          varchar(20) not null default 'ACTIVE',
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);
create index idx_products_category on products(category_id);
create index idx_products_status on products(status);
create index idx_products_name_trgm on products using gin (lower(product_name) gin_trgm_ops);

create table inventory (
    id                  uuid primary key default gen_random_uuid(),
    store_id            uuid not null references stores(id),
    product_id          uuid not null references products(id),
    available_quantity  integer not null default 0 check (available_quantity >= 0),
    reserved_quantity   integer not null default 0 check (reserved_quantity >= 0),
    reorder_level       integer not null default 0 check (reorder_level >= 0),
    version             bigint not null default 0,
    updated_at          timestamptz not null default now(),
    constraint uq_inventory_store_product unique (store_id, product_id)
);
create index idx_inventory_product on inventory(product_id);

create table inventory_adjustments (
    id           uuid primary key default gen_random_uuid(),
    inventory_id uuid not null references inventory(id) on delete cascade,
    delta        integer not null,
    reason       varchar(40) not null,
    created_by   varchar(190),
    created_at   timestamptz not null default now()
);
create index idx_inv_adj_inventory on inventory_adjustments(inventory_id);

create table shopping_carts (
    id                  uuid primary key default gen_random_uuid(),
    shopping_session_id uuid not null unique references shopping_sessions(id),
    status              varchar(20) not null default 'ACTIVE',
    created_at          timestamptz not null default now(),
    updated_at          timestamptz not null default now()
);

create table cart_items (
    id          uuid primary key default gen_random_uuid(),
    cart_id     uuid not null references shopping_carts(id) on delete cascade,
    product_id  uuid not null references products(id),
    quantity    integer not null check (quantity > 0),
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    constraint uq_cart_item_product unique (cart_id, product_id)
);
create index idx_cart_items_cart on cart_items(cart_id);

create table orders (
    id                  uuid primary key default gen_random_uuid(),
    order_number        varchar(30) not null unique,
    shopping_session_id uuid references shopping_sessions(id),
    customer_id         uuid references users(id),
    store_id            uuid not null references stores(id),
    subtotal            numeric(12,2) not null default 0,
    discount            numeric(12,2) not null default 0,
    tax                 numeric(12,2) not null default 0,
    total               numeric(12,2) not null default 0,
    status              varchar(20) not null default 'PENDING',
    created_at          timestamptz not null default now(),
    updated_at          timestamptz not null default now()
);
create index idx_orders_customer on orders(customer_id);
create index idx_orders_store on orders(store_id);
create index idx_orders_session on orders(shopping_session_id);

create table order_items (
    id                    uuid primary key default gen_random_uuid(),
    order_id              uuid not null references orders(id) on delete cascade,
    product_id            uuid references products(id),
    product_name_snapshot varchar(200) not null,
    unit_price_snapshot   numeric(12,2) not null,
    quantity              integer not null check (quantity > 0),
    line_total            numeric(12,2) not null,
    created_at            timestamptz not null default now(),
    updated_at            timestamptz not null default now()
);
create index idx_order_items_order on order_items(order_id);

-- ---------------------------------------------------------------------------
-- Store layout (isometric map / store editor)
-- ---------------------------------------------------------------------------

create table store_layouts (
    id                 uuid primary key default gen_random_uuid(),
    store_id           uuid not null references stores(id),
    layout_name        varchar(160) not null,
    version            integer not null default 1,
    width              double precision not null,
    length             double precision not null,
    floor_configuration jsonb not null default '{}',
    is_published       boolean not null default false,
    created_at         timestamptz not null default now(),
    updated_at         timestamptz not null default now(),
    constraint uq_layout_store_name unique (store_id, layout_name)
);
-- At most one published layout per store.
create unique index uq_one_published_layout on store_layouts(store_id) where is_published;
create index idx_layouts_store on store_layouts(store_id);

create table aisles (
    id          uuid primary key default gen_random_uuid(),
    layout_id   uuid not null references store_layouts(id) on delete cascade,
    aisle_code  varchar(40) not null,
    name        varchar(160) not null,
    orientation varchar(12) not null,
    offset      double precision not null,
    length      double precision not null,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    constraint uq_aisle_layout_code unique (layout_id, aisle_code)
);
create index idx_aisles_layout on aisles(layout_id);

create table shelves (
    id             uuid primary key default gen_random_uuid(),
    aisle_id       uuid not null references aisles(id) on delete cascade,
    shelf_code     varchar(40) not null,
    name           varchar(160),
    position_along double precision not null,
    facing         varchar(10) not null,
    width          double precision not null default 2.4,
    height         double precision not null default 1.6,
    depth          double precision not null default 0.9,
    rotation       double precision not null default 0,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now(),
    constraint uq_shelf_aisle_code unique (aisle_id, shelf_code)
);
create index idx_shelves_aisle on shelves(aisle_id);

create table product_locations (
    id             uuid primary key default gen_random_uuid(),
    product_id     uuid not null references products(id) on delete cascade,
    shelf_id       uuid not null references shelves(id) on delete cascade,
    shelf_position integer not null default 0,
    position_x     double precision,
    position_y     double precision,
    position_z     double precision,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now(),
    constraint uq_product_location unique (shelf_id, product_id, shelf_position)
);
create index idx_pl_shelf on product_locations(shelf_id);
create index idx_pl_product on product_locations(product_id);

-- ---------------------------------------------------------------------------
-- Auth tokens
-- ---------------------------------------------------------------------------

create table refresh_tokens (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null references users(id) on delete cascade,
    token_hash varchar(64) not null unique,
    expires_at timestamptz not null,
    revoked    boolean not null default false,
    revoked_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index idx_refresh_user on refresh_tokens(user_id);
