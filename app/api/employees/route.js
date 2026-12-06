import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { guard, bad } from '@/lib/auth';

// Sem parâmetro: só funcionários (usado em escala, relatórios e cores).
// Com ?all=1: todos os usuários, inclusive admins (usado na aba Equipe).
export const GET = guard(async req => {
  const all = new URL(req.url).searchParams.get('all') === '1';
  const employees = all
    ? await sql`select id, name, username, active, role from users order by active desc, role, name`
    : await sql`select id, name, username, active, role from users where role = 'employee' order by active desc, name`;
  return Response.json({ employees });
}, true);

export const POST = guard(async req => {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || '').trim(), un = String(b.username || '').trim().toLowerCase(), pw = String(b.password || '');
  const role = b.role === 'admin' ? 'admin' : 'employee';
  if (!name || !/^[a-z0-9._-]{3,30}$/.test(un) || pw.length < 6)
    return bad('Informe o nome, um usuário (3 a 30 caracteres: letras minúsculas, números, ponto, hífen) e uma senha de pelo menos 6 caracteres.');
  try {
    await sql`insert into users(username, name, password_hash, role) values(${un}, ${name}, ${await bcrypt.hash(pw, 10)}, ${role})`;
  } catch (e) {
    if (e.code === '23505') return bad('Esse usuário já existe.', 409);
    throw e;
  }
  return Response.json({ ok: true });
}, true);
