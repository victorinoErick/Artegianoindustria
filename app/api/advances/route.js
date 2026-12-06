import { sql } from '@/lib/db';
import { guard, bad } from '@/lib/auth';
import { DATE_RE, spDay } from '@/lib/time';
import { round2 } from '@/lib/work';

const balanceOf = async uid => {
  const [r] = await sql`select (coalesce((select sum(amount) from advances where user_id = ${uid}), 0)
    - coalesce((select sum(discount) from payments where user_id = ${uid}), 0))::float as b`;
  return Math.max(0, round2(r.b));
};

// Admin: saldo de cada funcionário + histórico. Funcionário: só o próprio saldo.
export const GET = guard(async (req, u) => {
  if (u.role !== 'admin') return Response.json({ balance: await balanceOf(u.id) });
  const people = await sql`select u.id, u.name, u.active,
      coalesce((select sum(amount) from advances where user_id = u.id), 0)::float as given,
      coalesce((select sum(discount) from payments where user_id = u.id), 0)::float as discounted
    from users u where u.role = 'employee' order by u.active desc, u.name`;
  const items = await sql`select a.id, a.user_id as "userId", u.name, a.amount::float as amount, a.day::text as day, a.note
    from advances a join users u on u.id = a.user_id order by a.day desc, a.id desc limit 60`;
  return Response.json({
    people: people.map(p => ({ id: p.id, name: p.name, active: p.active, given: round2(p.given), discounted: round2(p.discounted), balance: Math.max(0, round2(p.given - p.discounted)) }))
      .filter(p => p.active || p.balance > 0),
    items,
  });
});

// Registra um adiantamento: ele entra no saldo e é descontado nos próximos pagamentos de dias trabalhados.
export const POST = guard(async (req, u) => {
  const b = await req.json().catch(() => ({})), uid = parseInt(b.userId, 10);
  const amount = round2(Number(String(b.amount).replace(',', '.')));
  const day = DATE_RE.test(b.day || '') ? b.day : spDay();
  const note = String(b.note || '').trim().slice(0, 200) || null;
  if (!uid) return bad('Escolha o funcionário.');
  if (!(amount > 0) || amount > 100000) return bad('Informe um valor de adiantamento válido.');
  const [emp] = await sql`select id from users where id = ${uid} and role = 'employee' and active`;
  if (!emp) return bad('Funcionário inválido.');
  await sql`insert into advances(user_id, amount, day, note, created_by) values(${uid}, ${amount}, ${day}, ${note}, ${u.id})`;
  return Response.json({ ok: true });
}, true);

// Só dá para excluir um adiantamento se o saldo continuar >= 0 (ou seja, se o que já foi descontado ainda está coberto).
export const DELETE = guard(async req => {
  const id = parseInt(new URL(req.url).searchParams.get('id'), 10);
  if (!id) return bad('Adiantamento inválido.');
  const [a] = await sql`select user_id, amount::float as amount from advances where id = ${id}`;
  if (!a) return bad('Adiantamento não encontrado.', 404);
  const [r] = await sql`select (coalesce((select sum(amount) from advances where user_id = ${a.user_id}), 0)
    - coalesce((select sum(discount) from payments where user_id = ${a.user_id}), 0))::float as b`;
  if (round2(r.b - a.amount) < 0) return bad('Esse adiantamento já foi descontado em pagamentos. Desfaça os pagamentos antes de excluí-lo.', 409);
  await sql`delete from advances where id = ${id}`;
  return Response.json({ ok: true });
}, true);
