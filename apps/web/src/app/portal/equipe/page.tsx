import type { Metadata } from 'next';
import Link from 'next/link';
import { InscricaoEquipe, type Chamada } from '@/components/equipe';
import { paragrafos } from '@/lib/format';
import { apiAutenticada } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Inscrição da equipe', robots: { index: false } };
export const dynamic = 'force-dynamic';

const SITUACAO: Record<string, string> = { pendente: 'Aguardando confirmação da coordenação', confirmado: 'Confirmado(a) na equipe', recusado: 'Não foi possível encaixar desta vez' };

export default async function EquipePagina() {
  const r = await apiAutenticada<{ data: Chamada[]; pode_gerenciar: boolean; membro_ativo: boolean; meu_telefone: string | null }>('/equipe');
  const abertas = r?.data.filter((c) => c.status === 'aberta') ?? [];
  return (
    <div className="container-tlc max-w-3xl py-8 sm:py-12">
      <Link href="/portal" className="mb-4 inline-block font-semibold text-primaria underline">← Meu portal</Link>
      <h1 className="text-3xl">Inscrição da equipe</h1>
      <p className="mt-1 text-texto-apoio">Quando houver um TLC ou retiro, as inscrições para servir abrem aqui.</p>
      {r?.pode_gerenciar && <p className="mt-3"><Link href="/portal/admin/equipe" className="font-semibold text-primaria underline">Gerenciar chamadas e inscritos</Link></p>}

      <div className="mt-6 space-y-6">
        {!r ? (
          <p role="alert">Não foi possível carregar agora. Tente de novo em instantes.</p>
        ) : abertas.length === 0 ? (
          <div className="cartao p-8 text-center text-texto-apoio">No momento não há inscrições abertas. Quando a coordenação abrir, você recebe um aviso no celular e a chamada aparece aqui.</div>
        ) : !r.membro_ativo ? (
          <div className="cartao p-6">Não encontramos um cadastro de membro aprovado ligado ao seu acesso. Se você acabou de se cadastrar, aguarde a aprovação da coordenação; se já é membro, avise a Secretaria.</div>
        ) : (
          abertas.map((c) => (
            <section key={c.id} className="cartao p-5 sm:p-6">
              <h2 className="text-xl font-bold">{c.titulo}</h2>
              {c.descricao && <div className="mt-2 space-y-2 text-texto-apoio">{paragrafos(c.descricao).map((p, i) => <p key={i}>{p}</p>)}</div>}
              {c.inscrito && c.minha_situacao && (
                <p className="mt-3 rounded-cartao border border-destaque p-3 text-sm font-semibold">Você está inscrito(a). {SITUACAO[c.minha_situacao]}.</p>
              )}
              <InscricaoEquipe chamada={c} telefoneInicial={r.meu_telefone} />
            </section>
          ))
        )}
      </div>
    </div>
  );
}
