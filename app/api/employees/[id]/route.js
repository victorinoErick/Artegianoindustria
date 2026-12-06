import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { guard, bad } from '@/lib/auth';

// Vale para funcionários e admins. Ninguém remove o próprio acesso.
export const PATCH = guard(async (req, u, { params }) => {
  const { id: rawId } = await params;
  const id = parseInt(rawId, 10), b = await req.json().catch(() => ({}));
  if (!id) return bad('Usuário inválido.');
  if (b.password !== undefined) {
    if (String(b.password).length < 6) return bad('A senha precisa ter pelo menos 6 caracteres.');
    await sql`update users set password_hash = ${await bcrypt.hash(String(b.password), 10)} where id = ${id}`;
  }
  if (typeof b.active === 'boolean') {
    if (id === u.id && !b.active) return bad('Você não pode remover o seu próprio acesso.');
    await sql`update users set active = ${b.active} where id = ${id}`;
  }
  return Response.json({ ok: true });
}, true);
