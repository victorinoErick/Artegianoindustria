// Atualiza um banco que já existe, sem mexer em senhas. Pode rodar quantas vezes quiser.
import postgres from 'postgres';
const sql = postgres(process.env.DATABASE_URL);

await sql`alter table payments add column if not exists discount numeric(10,2) not null default 0`;
await sql`create table if not exists advances(
  id serial primary key,
  user_id int not null references users(id),
  amount numeric(10,2) not null check (amount > 0),
  day date not null,
  note text,
  created_by int references users(id),
  created_at timestamptz not null default now())`;
await sql`create index if not exists advances_user_idx on advances(user_id)`;
console.log('Banco atualizado: adiantamentos e desconto nos pagamentos ativos.');
await sql.end();
