import { NextResponse } from 'next/server';
import { chamarApi, COOKIE_ACESSO, COOKIE_REFRESH, opcoesCookie, REFRESH_SEGUNDOS, type Tokens } from '@/lib/sessao';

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
  const origem = req.headers.get('origin');
  if (origem && !mesmoSite(origem, req)) return NextResponse.json({ mensagem: 'Origem não permitida.' }, { status: 403 });
  let corpo: { cpf?: string; senha?: string };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ mensagem: 'Pedido inválido.' }, { status: 400 });
  }
  try {
    const r = await chamarApi('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ cpf: corpo.cpf ?? '', senha: corpo.senha ?? '', dispositivo: { plataforma: 'web' } }),
    });
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) {
      const campo = Array.isArray(dados.errors) ? dados.errors[0]?.mensagem : undefined;
      const mensagem = r.status === 401 ? 'CPF ou senha incorretos. Depois de 5 erros seguidos, o acesso fica bloqueado por 15 minutos.' : campo || ([400, 422, 429].includes(r.status) ? dados.detail || dados.title : undefined) || 'Não foi possível entrar.';
      const resp = NextResponse.json({ mensagem }, { status: r.status === 401 ? 401 : r.status });
      const espera = r.headers.get('retry-after');
      if (espera) resp.headers.set('Retry-After', espera);
      return resp;
    }
    const t = dados as Tokens;
    const resp = NextResponse.json({ ok: true });
    resp.cookies.set(COOKIE_ACESSO, t.access_token, opcoesCookie(t.expira_em));
    resp.cookies.set(COOKIE_REFRESH, t.refresh_token, opcoesCookie(REFRESH_SEGUNDOS));
    return resp;
  } catch {
    return NextResponse.json({ mensagem: 'O servidor demorou a responder. Espere um minuto e tente de novo.' }, { status: 504 });
  }
}
