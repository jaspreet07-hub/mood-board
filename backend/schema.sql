create table if not exists users (
  id            serial primary key,
  email         text not null unique,
  password_hash text not null,
  created_at    timestamptz not null default now()
);

create table if not exists boards (
  id          serial primary key,
  user_id     integer not null references users(id) on delete cascade,
  title       text not null,
  description text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists idx_boards_user on boards(user_id);

create table if not exists pins (
  id          serial primary key,
  board_id    integer not null references boards(id) on delete cascade,
  external_id integer not null,
  title       text not null,
  artist      text not null default '',
  image_url   text,
  note        text not null default '',
  created_at  timestamptz not null default now(),
  unique (board_id, external_id)
);
create index if not exists idx_pins_board on pins(board_id);
