# Artegiano Indústria · Controle de ponto

Cópia do sistema de ponto da Artegiano adaptada para a indústria.
Next.js 16 + Postgres (Neon) + login por usuário e senha validado no servidor.

## O que mudou em relação ao sistema da loja
- **Pagamento:** R$ 120 por 8 horas (R$ 15,00/hora), igual todos os dias, proporcional às horas trabalhadas. Editável em **Ajustes** ("R$ por 8 horas de trabalho"). Sem regra especial por usuário.
- **Perfis:** `admin` e `funcionário`, escolhidos ao criar o usuário na aba **Equipe**.
  - Admin: cria escalas, bate o ponto, cadastra usuários (funcionário ou admin), lança adiantamentos e marca pagamentos.
  - Funcionário: bate o ponto e vê a própria escala e o próprio saldo de adiantamento.
  - O ponto de admin não entra na folha de pagamento nem nos gráficos (só funcionários).
- **Adiantamentos:** nova aba. "Teve algum adiantamento? Sim" → funcionário, valor, data e observação. O valor entra no saldo da pessoa e é **descontado automaticamente ao marcar os dias como pagos** (primeiro os dias mais antigos), até zerar. O desconto nunca passa do valor dos dias pagos; o que sobrar continua como saldo. Desfazer um pagamento devolve o desconto ao saldo.

## Rodar na Vercel (passo a passo)
1. Suba esta pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project** e importe o repositório.
3. Aba **Storage** do projeto: crie/conecte um banco **Neon (Postgres)** novo (não reutilize o da loja). Isso cria `DATABASE_URL` sozinha.
4. Em **Settings → Environment Variables**, adicione `SESSION_SECRET` (valor aleatório longo: `openssl rand -base64 32`).
5. Faça o deploy.
6. Crie as tabelas e o acesso do Fernando (uma vez, no seu computador):
   ```bash
   npm i -g vercel && vercel link && vercel env pull .env.local
   echo 'ADMIN_USERNAME=fernando.artegiano' >> .env.local
   echo 'ADMIN_NAME=Fernando' >> .env.local
   echo 'ADMIN_PASSWORD=uma-senha-forte-aqui' >> .env.local
   npm install && npm run db:setup
   ```
   A senha **não fica no código**: o `db:setup` guarda só o hash (bcrypt). Rodar de novo com outra `ADMIN_PASSWORD` redefine a senha (serve como recuperação). Depois, o Fernando pode trocar a própria senha na aba **Equipe → Trocar senha**.
7. Abra o site, entre como Fernando e crie os demais usuários na aba **Equipe**.

## Atualizando um banco que já existe
```bash
npm run db:migrate
```
Cria a tabela de adiantamentos e a coluna de desconto nos pagamentos (não mexe em senhas).

## Como funciona o acesso
- A senha é guardada com hash (bcrypt); o login é validado em `/api/login`, que cria um cookie de sessão `httpOnly` (12 h).
- Toda rota confere a sessão e o papel no servidor e consulta o banco a cada requisição: quem for removido perde o acesso na hora. Ninguém consegue remover o próprio acesso.
- 5 tentativas erradas em 15 minutos bloqueiam o usuário por um tempo.

## Banco (tabelas)
`users`, `shifts` (escala), `punches` (pontos), `payments` (dias pagos: valor bruto + desconto de adiantamento), `advances` (adiantamentos), `settings` (diária de 8h, localização) e `login_attempts`.
