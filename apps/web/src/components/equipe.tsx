'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { chamarPortal } from '@/lib/cliente';
import { formatarTelefone } from '@/lib/telefone';

export interface Chamada {
  id: string;
  titulo: string;
  descricao: string | null;
  areas: string[];
  status: 'aberta' | 'encerrada';
  total: number;
  inscrito: boolean;
  minhas_areas: string[] | null;
  minhas_observacoes: string | null;
  minha_situacao: 'pendente' | 'confirmado' | 'recusado' | null;
  minha_telefone: string | null;
  meus_setores: string | null;
  meu_ultimo_setor: string | null;
  meu_ja_coordenou: boolean | null;
  meu_coordenou_detalhe: string | null;
  minha_disponibilidade: boolean | null;
}

const Sim = ({ nome, valor, onChange }: { nome: string; valor: boolean | null; onChange: (v: boolean) => void }) => (
  <div className="flex gap-6">
    {[true, false].map((b) => (
      <label key={String(b)} className="flex min-h-[44px] items-center gap-2">
        <input type="radio" name={nome} className="h-5 w-5" checked={valor === b} onChange={() => onChange(b)} />
        <span>{b ? 'Sim' : 'Não'}</span>
      </label>
    ))}
  </div>
);

const Erro = ({ t }: { t: string }) => (t ? <p role="alert" className="rounded-cartao border border-cat-importante p-3 text-sm font-semibold text-cat-importante">{t}</p> : null);

/** Formulário do membro: escolhe onde quer servir e envia (ou atualiza/cancela) a inscrição. */
export function InscricaoEquipe({ chamada, telefoneInicial }: { chamada: Chamada; telefoneInicial?: string | null }) {
  const router = useRouter();
  const [areas, setAreas] = useState<string[]>(chamada.minhas_areas ?? []);
  const [obs, setObs] = useState(chamada.minhas_observacoes ?? '');
  const [tel, setTel] = useState(formatarTelefone(chamada.minha_telefone ?? telefoneInicial));
  const [setores, setSetores] = useState(chamada.meus_setores ?? '');
  const [ultimo, setUltimo] = useState(chamada.meu_ultimo_setor ?? '');
  const [coord, setCoord] = useState<boolean | null>(chamada.meu_ja_coordenou);
  const [coordDet, setCoordDet] = useState(chamada.meu_coordenou_detalhe ?? '');
  const [disp, setDisp] = useState<boolean | null>(chamada.minha_disponibilidade);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro('');
    setOk('');
    if (chamada.areas.length > 0 && areas.length === 0) return setErro('Escolha ao menos uma área para servir.');
    const digitos = tel.replace(/\D/g, '');
    if (digitos.length < 10 || digitos.length > 11) return setErro('Informe o telefone com DDD, por exemplo (67) 99999-9999.');
    if (coord === null) return setErro('Informe se você já foi coordenador(a) em alguma edição do TLC.');
    if (disp === null) return setErro('Informe se você tem disponibilidade para servir os 3 dias de curso.');
    setEnviando(true);
    const r = await chamarPortal(`equipe/chamadas/${chamada.id}/inscrever`, 'POST', {
      areas,
      telefone: digitos,
      setores_ja_serviu: setores.trim() || undefined,
      ultimo_setor: ultimo.trim() || undefined,
      ja_coordenou: coord,
      coordenou_detalhe: coord ? coordDet.trim() || undefined : undefined,
      disponivel_3_dias: disp,
      observacoes: obs.trim() || undefined,
    });
    setEnviando(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível enviar.');
    setOk(chamada.inscrito ? 'Inscrição atualizada.' : 'Inscrição enviada! A coordenação vai confirmar.');
    router.refresh();
  }

  async function cancelar() {
    if (!window.confirm('Cancelar a sua inscrição?')) return;
    setEnviando(true);
    const r = await chamarPortal(`equipe/chamadas/${chamada.id}/inscricao`, 'DELETE');
    setEnviando(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível cancelar.');
    setAreas([]);
    setObs('');
    router.refresh();
  }

  return (
    <form onSubmit={enviar} noValidate className="mt-4 space-y-4">
      {chamada.areas.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">Onde você quer servir?</legend>
          <div className="grid gap-1 sm:grid-cols-2">
            {chamada.areas.map((a) => (
              <label key={a} className="flex min-h-[44px] items-center gap-3">
                <input type="checkbox" className="h-5 w-5" checked={areas.includes(a)} onChange={(e) => setAreas(e.target.checked ? [...areas, a] : areas.filter((x) => x !== a))} />
                <span>{a}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div>
        <label htmlFor={`tel-${chamada.id}`} className="mb-1 block font-semibold">Telefone (WhatsApp)</label>
        <input id={`tel-${chamada.id}`} type="tel" inputMode="tel" autoComplete="tel" placeholder="(67) 99999-9999" className="campo" value={tel} onChange={(e) => setTel(formatarTelefone(e.target.value))} />
      </div>
      <div>
        <label htmlFor={`set-${chamada.id}`} className="mb-1 block font-semibold">Setores em que você já serviu</label>
        <textarea id={`set-${chamada.id}`} rows={2} maxLength={300} className="campo py-3" value={setores} onChange={(e) => setSetores(e.target.value)} placeholder="Ex.: cozinha, louvor, acolhida" />
      </div>
      <div>
        <label htmlFor={`ult-${chamada.id}`} className="mb-1 block font-semibold">Último setor em que serviu</label>
        <input id={`ult-${chamada.id}`} maxLength={100} className="campo" value={ultimo} onChange={(e) => setUltimo(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-1 font-semibold">Já foi coordenador(a) em alguma edição do TLC?</legend>
        <Sim nome={`coord-${chamada.id}`} valor={coord} onChange={setCoord} />
        {coord && <input aria-label="Qual edição e setor" maxLength={200} className="campo mt-1" value={coordDet} onChange={(e) => setCoordDet(e.target.value)} placeholder="Qual edição e setor? (opcional)" />}
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-semibold">Tem disponibilidade para servir os 3 dias de curso?</legend>
        <Sim nome={`disp-${chamada.id}`} valor={disp} onChange={setDisp} />
      </fieldset>
      <div>
        <label htmlFor={`obs-${chamada.id}`} className="mb-1 block font-semibold">Observações (opcional)</label>
        <textarea id={`obs-${chamada.id}`} rows={3} maxLength={500} className="campo py-3" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: só posso no sábado, restrição alimentar, experiência na área…" />
      </div>
      <Erro t={erro} />
      {ok && <p role="status" className="rounded-cartao border border-cat-eventos p-3 text-sm font-semibold text-cat-eventos">{ok}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enviando} className="btn-primario disabled:opacity-60">{enviando ? 'Enviando…' : chamada.inscrito ? 'Atualizar minha inscrição' : 'Quero servir'}</button>
        {chamada.inscrito && <button type="button" onClick={cancelar} disabled={enviando} className="btn-secundario disabled:opacity-60">Cancelar inscrição</button>}
      </div>
    </form>
  );
}

/** Coordenação: abre uma nova chamada (as áreas vêm uma por linha). */
export function NovaChamada() {
  const router = useRouter();
  const [v, setV] = useState({ titulo: '', descricao: '', areas: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro('');
    if (v.titulo.trim().length < 3) return setErro('Informe o título (ex.: Equipe de serviço do 90º TLC).');
    const areas = v.areas.split('\n').map((a) => a.trim()).filter(Boolean);
    setEnviando(true);
    const r = await chamarPortal('equipe/chamadas', 'POST', { titulo: v.titulo.trim(), descricao: v.descricao.trim() || undefined, areas });
    setEnviando(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível abrir.');
    setV({ titulo: '', descricao: '', areas: '' });
    router.refresh();
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div>
        <label htmlFor="ch-titulo" className="mb-1 block font-semibold">Título</label>
        <input id="ch-titulo" maxLength={120} className="campo" value={v.titulo} onChange={(e) => setV({ ...v, titulo: e.target.value })} placeholder="Ex.: Equipe de serviço do próximo TLC" />
      </div>
      <div>
        <label htmlFor="ch-desc" className="mb-1 block font-semibold">Explicação (data, local, o que levar…)</label>
        <textarea id="ch-desc" rows={4} maxLength={2000} className="campo py-3" value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} />
      </div>
      <div>
        <label htmlFor="ch-areas" className="mb-1 block font-semibold">Áreas de serviço (uma por linha)</label>
        <textarea id="ch-areas" rows={5} className="campo py-3" value={v.areas} onChange={(e) => setV({ ...v, areas: e.target.value })} placeholder={'Cozinha\nLouvor\nAcolhida\nLiturgia\nLimpeza'} />
      </div>
      <Erro t={erro} />
      <button type="submit" disabled={enviando} className="btn-primario w-full disabled:opacity-60 sm:w-auto">{enviando ? 'Abrindo…' : 'Abrir inscrições e avisar no celular'}</button>
    </form>
  );
}

/** Coordenação: encerra, reabre ou exclui a chamada. */
export function AcoesChamada({ id, titulo, status, descricao, areas }: { id: string; titulo: string; status: 'aberta' | 'encerrada'; descricao: string | null; areas: string[] }) {
  const router = useRouter();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function mudar(novo: 'aberta' | 'encerrada') {
    setOcupado(true);
    setErro('');
    const r = await chamarPortal(`equipe/chamadas/${id}`, 'PATCH', { titulo, descricao: descricao ?? undefined, areas, status: novo });
    setOcupado(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível salvar.');
    router.refresh();
  }
  async function excluir() {
    if (!window.confirm('Excluir esta chamada e as inscrições dela? Isso não pode ser desfeito.')) return;
    setOcupado(true);
    const r = await chamarPortal(`equipe/chamadas/${id}`, 'DELETE');
    setOcupado(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível excluir.');
    router.push('/portal/admin/equipe');
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {status === 'aberta'
        ? <button type="button" disabled={ocupado} onClick={() => mudar('encerrada')} className="btn-secundario min-h-[44px] px-4 disabled:opacity-60">Encerrar inscrições</button>
        : <button type="button" disabled={ocupado} onClick={() => mudar('aberta')} className="btn-secundario min-h-[44px] px-4 disabled:opacity-60">Reabrir inscrições</button>}
      <button type="button" disabled={ocupado} onClick={excluir} className="min-h-[44px] rounded-cartao px-4 font-semibold text-cat-importante ring-1 ring-cat-importante disabled:opacity-60">Excluir</button>
      {erro && <span role="alert" className="text-sm font-semibold text-cat-importante">{erro}</span>}
    </div>
  );
}

/** Coordenação: muda a situação de uma inscrição (pendente, confirmado, recusado). */
export function SituacaoInscricao({ id, atual }: { id: string; atual: string }) {
  const router = useRouter();
  const [erro, setErro] = useState('');
  async function mudar(status: string) {
    setErro('');
    const r = await chamarPortal(`equipe/inscricoes/${id}`, 'PATCH', { status });
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível salvar.');
    router.refresh();
  }
  return (
    <span className="inline-flex flex-col">
      <select aria-label="Situação da inscrição" defaultValue={atual} onChange={(e) => mudar(e.target.value)} className="campo min-h-[40px] py-1">
        <option value="pendente">Pendente</option>
        <option value="confirmado">Confirmado</option>
        <option value="recusado">Recusado</option>
      </select>
      {erro && <span role="alert" className="mt-1 text-sm font-semibold text-cat-importante">{erro}</span>}
    </span>
  );
}
