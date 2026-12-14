import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminNav, SemAcesso } from '@/components/admin/admin-nav';
import { AcoesChamada, SituacaoInscricao, type Chamada } from '@/components/equipe';
import { formatarTelefone } from '@/lib/telefone';
import { apiAutenticada } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Inscritos da equipe', robots: { index: false } };
export const dynamic = 'force-dynamic';

interface Inscrito { id: string; nome: string; tlc: string; comunidade: string; cidade: string; areas: string[]; observacoes: string | null; status: string; criado_em: string; telefone: string | null; setores_ja_serviu: string | null; ultimo_setor: string | null; ja_coordenou: boolean | null; coordenou_detalhe: string | null; disponivel_3_dias: boolean | null }
interface Detalhe { chamada: { id: string; titulo: string; areas: string[]; status: 'aberta' | 'encerrada' }; data: Inscrito[] }

export default async function InscritosEquipe({ params, searchParams }: { params: { id: string }; searchParams: { area?: string; situacao?: string; disp?: string } }) {
  const id = /^[0-9a-f-]{36}$/i.test(params.id) ? params.id : '';
  const [d, lista] = await Promise.all([
    id ? apiAutenticada<Detalhe>(`/equipe/chamadas/${id}/inscricoes`) : Promise.resolve(null),
    apiAutenticada<{ data: Chamada[] }>('/equipe'),
  ]);
  if (!d) return <div className="container-tlc py-8 sm:py-12"><AdminNav atual="/portal/admin/equipe" /><SemAcesso /></div>;
  const completa = lista?.data.find((c) => c.id === id);
  // As áreas são as que as próprias pessoas escreveram (agrupadas sem diferenciar maiúsculas).
  const chaves = new Map<string, string>();
  for (const i of d.data) for (const a of i.areas) if (!chaves.has(a.toLowerCase())) chaves.set(a.toLowerCase(), a);
  const areasLista = Array.from(chaves.entries()).sort((x, y) => x[1].localeCompare(y[1], 'pt-BR'));
  const area = chaves.has((searchParams.area ?? '').toLowerCase()) ? (searchParams.area ?? '').toLowerCase() : undefined;
  const tem = (i: Inscrito, a: string) => i.areas.some((x) => x.toLowerCase() === a);
  const sit = ['pendente', 'confirmado', 'recusado'].includes(searchParams.situacao ?? '') ? searchParams.situacao : undefined;
  const disp = searchParams.disp === 'sim' || searchParams.disp === 'nao' ? searchParams.disp : undefined;
  const linhas = d.data.filter((i) => (!area || tem(i, area)) && (!sit || i.status === sit) && (!disp || (disp === 'sim') === (i.disponivel_3_dias === true)));
  const por = (s: string) => d.data.filter((i) => i.status === s).length;
  const href = (e: { area?: string; situacao?: string; disp?: string }) => {
    const q = new URLSearchParams();
    const a = 'area' in e ? e.area : area;
    const s = 'situacao' in e ? e.situacao : sit;
    if (a) q.set('area', a);
    if (s) q.set('situacao', s);
    const dp = 'disp' in e ? e.disp : disp;
    if (dp) q.set('disp', dp);
    return `/portal/admin/equipe/${id}${q.toString() ? `?${q}` : ''}`;
  };
  const chip = (ativo: boolean) => `inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-bold ${ativo ? 'bg-primaria text-primaria-sobre' : 'border border-borda hover:bg-superficie'}`;

  return (
    <div className="container-tlc py-8 sm:py-12">
      <AdminNav atual="/portal/admin/equipe" />
      <Link href="/portal/admin/equipe" className="mb-3 inline-block font-semibold text-primaria underline">← Todas as chamadas</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl">{d.chamada.titulo}</h1>
          <p className="mt-1 text-texto-apoio">{d.chamada.status === 'aberta' ? 'Inscrições abertas' : 'Inscrições encerradas'} · {d.data.length} inscrito(s): {por('confirmado')} confirmado(s), {por('pendente')} pendente(s), {por('recusado')} recusado(s)</p>
        </div>
        <AcoesChamada id={id} titulo={d.chamada.titulo} status={d.chamada.status} descricao={completa?.descricao ?? null} />
      </div>

      <div className="mt-6 space-y-3">
        {areasLista.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Filtrar por área">
            <Link href={href({ area: undefined })} className={chip(!area)}>Todas as áreas</Link>
            {areasLista.map(([k, nome]) => <Link key={k} href={href({ area: k })} className={chip(area === k)}>{nome} ({d.data.filter((i) => tem(i, k)).length})</Link>)}
          </div>
        )}
        <div className="flex flex-wrap gap-2" aria-label="Filtrar por situação">
          <Link href={href({ situacao: undefined })} className={chip(!sit)}>Todas</Link>
          {(['pendente', 'confirmado', 'recusado'] as const).map((s) => <Link key={s} href={href({ situacao: s })} className={chip(sit === s)}>{s === 'pendente' ? 'Pendentes' : s === 'confirmado' ? 'Confirmados' : 'Recusados'}</Link>)}
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Filtrar por disponibilidade">
          <Link href={href({ disp: undefined })} className={chip(!disp)}>Qualquer disponibilidade</Link>
          <Link href={href({ disp: 'sim' })} className={chip(disp === 'sim')}>Podem os 3 dias ({d.data.filter((i) => i.disponivel_3_dias === true).length})</Link>
          <Link href={href({ disp: 'nao' })} className={chip(disp === 'nao')}>Não podem os 3 dias</Link>
        </div>
      </div>

      <div className="cartao mt-6 overflow-x-auto p-4">
        {linhas.length === 0 ? (
          <p className="p-6 text-center text-texto-apoio">Nenhum inscrito com estes filtros.</p>
        ) : (
          <table className="w-full min-w-[900px] text-left">
            <thead>
              <tr className="border-b border-borda text-xs uppercase tracking-wide text-texto-apoio">
                <th className="py-2 pr-3 font-bold">Nome / telefone</th><th className="py-2 pr-3 font-bold">TLC / comunidade</th><th className="py-2 pr-3 font-bold">Áreas</th><th className="py-2 pr-3 font-bold">Experiência</th><th className="py-2 pr-3 font-bold">3 dias</th><th className="py-2 pr-3 font-bold">Observações</th><th className="py-2 font-bold">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda">
              {linhas.map((i) => (
                <tr key={i.id} className="align-top">
                  <td className="py-2.5 pr-3 font-semibold">{i.nome}<span className="block text-sm font-normal text-texto-apoio">{i.telefone ? formatarTelefone(i.telefone) : '—'} · {i.cidade}</span></td>
                  <td className="py-2.5 pr-3">{i.tlc}<span className="block text-sm text-texto-apoio">{i.comunidade}</span></td>
                  <td className="py-2.5 pr-3">{i.areas.length ? i.areas.join(', ') : '—'}</td>
                  <td className="max-w-[240px] py-2.5 pr-3 text-sm">
                    <span className="block">Já serviu: {i.setores_ja_serviu || '—'}</span>
                    <span className="block">Último: {i.ultimo_setor || '—'}</span>
                    <span className="block">Já coordenou: {i.ja_coordenou === null ? '—' : i.ja_coordenou ? `sim${i.coordenou_detalhe ? ` (${i.coordenou_detalhe})` : ''}` : 'não'}</span>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold">{i.disponivel_3_dias === null ? '—' : i.disponivel_3_dias ? 'Sim' : 'Não'}</td>
                  <td className="max-w-[260px] py-2.5 pr-3 text-sm text-texto-apoio">{i.observacoes ?? '—'}</td>
                  <td className="py-2.5"><SituacaoInscricao id={i.id} atual={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
