import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminNav, SemAcesso } from '@/components/admin/admin-nav';
import { NovaChamada, type Chamada } from '@/components/equipe';
import { apiAutenticada } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Equipe de serviço', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminEquipe() {
  const r = await apiAutenticada<{ data: Chamada[]; pode_gerenciar: boolean }>('/equipe');
  if (!r || !r.pode_gerenciar) {
    return <div className="container-tlc py-8 sm:py-12"><AdminNav atual="/portal/admin/equipe" /><SemAcesso /></div>;
  }
  return (
    <div className="container-tlc py-8 sm:py-12">
      <AdminNav atual="/portal/admin/equipe" />
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-destaque">Coordenação</p>
      <h1 className="mt-1 text-3xl sm:text-4xl">Equipe de serviço</h1>
      <p className="mt-1 text-texto-apoio">Abra as inscrições quando for ter um TLC ou retiro. Cada pessoa informa onde quer servir, e você encerra quando quiser.</p>

      <p className="mt-3 text-sm text-texto-apoio">Quem tem cargo também pode se inscrever para servir, como qualquer membro: <Link href="/portal/equipe" className="font-semibold text-primaria underline">abrir a minha inscrição</Link>.</p>

      <section className="cartao mt-6 p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">Abrir nova chamada</h2>
        <NovaChamada />
      </section>

      <h2 className="mb-3 mt-8 text-lg font-bold">Chamadas</h2>
      {r.data.length === 0 ? (
        <div className="cartao p-6 text-center text-texto-apoio">Nenhuma chamada ainda.</div>
      ) : (
        <ul className="space-y-3">
          {r.data.map((c) => (
            <li key={c.id}>
              <Link href={`/portal/admin/equipe/${c.id}`} className="cartao flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-primaria">
                <span className="min-w-0">
                  <span className="block truncate text-lg font-bold">{c.titulo}</span>
                  <span className="text-sm text-texto-apoio">Aberta em {new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(c.criado_em))}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${c.status === 'aberta' ? 'bg-cat-eventos/15 text-cat-eventos' : 'bg-borda/60 text-texto-apoio'}`}>{c.status === 'aberta' ? 'Aberta' : 'Encerrada'}</span>
                  <span className="text-xl font-extrabold">{c.total}<span className="ml-1 text-sm font-normal text-texto-apoio">inscrito(s)</span></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
