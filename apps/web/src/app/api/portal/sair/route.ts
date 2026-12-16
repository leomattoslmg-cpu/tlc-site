import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { chamarApi, COOKIE_ACESSO, COOKIE_REFRESH } from '@/lib/sessao';

/** A origem do pedido precisa ser o próprio site (compara o endereço, sem depender de http/https internos). */
function mesmoSite(origem: string, req: Request): boolean {
  try {
    return new URL(origem).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  } catch {
    return false;
  }
}

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  // Pedido vindo de outro site não pode deslogar a pessoa.
  const origem = req.headers.get('origin');
  if (origem && !mesmoSite(origem, req)) return NextResponse.json({ mensagem: 'Origem não permitida.' }, { status: 403 });
  let token = cookies().get(COOKIE_ACESSO)?.value;
  // Se o acesso (15 min) já expirou, renova só para poder encerrar a sessão de verdade no servidor.
  const refresh = cookies().get(COOKIE_REFRESH)?.value;
  if (!token && refresh) {
    try {
      const r = await chamarApi('/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh_token: refresh }) });
      if (r.ok) token = ((await r.json()) as { access_token: string }).access_token;
    } catch {
      /* segue: o cookie é apagado abaixo */
    }
  }
  if (token) {
    try {
      await chamarApi('/auth/logout', { method: 'POST' }, token);
    } catch {
      /* mesmo sem resposta da API, o cookie é apagado abaixo */
    }
  }
  const resp = NextResponse.redirect(new URL('/portal/entrar', req.url), 303);
  resp.cookies.delete(COOKIE_ACESSO);
  resp.cookies.delete(COOKIE_REFRESH);
  return resp;
}
