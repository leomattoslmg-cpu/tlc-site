'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { chamarPortal } from '@/lib/cliente';
import { paragrafos } from '@/lib/format';
import { formatarTelefone } from '@/lib/telefone';

export interface Chamada {
  id: string;
  titulo: string;
  descricao: string | null;
  condicoes: string | null;
  areas: string[];
  status: 'aberta' | 'encerrada';
  criado_em: string;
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

/**
 * Setores que aparecem como caixas de seleção na inscrição da equipe.
 * Para mudar a lista, edite aqui (a ordem da lista é a ordem na tela).
 */
export const SETORES_EQUIPE = [
  'Artes',
  'Camisetas',
  'Lojinha',
  'Cantina',
  'Secretaria',
  'Farmácia',
  'Cozinha',
  'Casa de Maria',
  'Limpeza',
  'Vai e Vem',
  'Música',
  'Severino',
  'Organização',
  'EPD',
  'OTA',
  'Guadá',
  'Capela',
  'Imagem e ação',
  'Pontas de mesa',
  'Coordenação de Edição',
];
const NUNCA_SERVI = 'Nunca servi';

/** Lê o texto guardado ("Cozinha, Artes, Outro setor") de volta para as caixas marcadas e o campo "Outro". */
function lerSetores(texto: string | null) {
  const marcados: string[] = [];
  const outros: string[] = [];
  let nunca = false;
  for (const parte of (texto ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
    const conhecido = SETORES_EQUIPE.find((s) => s.toLowerCase() === parte.toLowerCase());
    if (conhecido) marcados.push(conhecido);
    else if (parte.toLowerCase() === NUNCA_SERVI.toLowerCase()) nunca = true;
    else outros.push(parte);
  }
  return { marcados, outro: outros.join(', '), nunca };
}

const Erro = ({ t }: { t: string }) => (t ? <p role="alert" className="rounded-cartao border border-cat-importante p-3 text-sm font-semibold text-cat-importante">{t}</p> : null);

/** Formulário do membro: preenche e envia a inscrição (uma única vez por chamada). */
export function InscricaoEquipe({ chamada, telefoneInicial }: { chamada: Chamada; telefoneInicial?: string | null }) {
  const router = useRouter();
  const [obs, setObs] = useState(chamada.minhas_observacoes ?? '');
  const [tel, setTel] = useState(formatarTelefone(chamada.minha_telefone ?? telefoneInicial));
  const inicial = lerSetores(chamada.meus_setores);
  const [marcados, setMarcados] = useState<string[]>(inicial.marcados);
  const [outro, setOutro] = useState(inicial.outro);
  const [nunca, setNunca] = useState(inicial.nunca);
  const [ultimo, setUltimo] = useState(chamada.meu_ultimo_setor ?? '');
  const [coord, setCoord] = useState<boolean | null>(chamada.meu_ja_coordenou);
  const [coordDet, setCoordDet] = useState(chamada.meu_coordenou_detalhe ?? '');
  const [disp, setDisp] = useState<boolean | null>(chamada.minha_disponibilidade);
  const [leu, setLeu] = useState(false);
  const [liberado, setLiberado] = useState(!chamada.condicoes || chamada.inscrito);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro('');
    setOk('');
    const lista = nunca ? [NUNCA_SERVI] : [...SETORES_EQUIPE.filter((s) => marcados.includes(s)), ...(outro.trim() ? [outro.trim()] : [])];
    if (lista.length === 0) return setErro('Marque os setores em que você já serviu (ou "Nunca servi").');
    const setores = lista.join(', ');
    if (setores.length > 300) return setErro('O texto em "Outro" ficou muito longo. Resuma um pouco.');
    const digitos = tel.replace(/\D/g, '');
    if (digitos.length < 10 || digitos.length > 11) return setErro('Informe o telefone com DDD, por exemplo (67) 99999-9999.');
    if (coord === null) return setErro('Informe se você já foi coordenador(a) em alguma edição do TLC.');
    if (disp === null) return setErro('Informe se você tem disponibilidade para servir os 3 dias de curso.');
    setEnviando(true);
    const r = await chamarPortal(`equipe/chamadas/${chamada.id}/inscrever`, 'POST', {
      telefone: digitos,
      setores_ja_serviu: setores,
      ultimo_setor: ultimo.trim() || undefined,
      ja_coordenou: coord,
      coordenou_detalhe: coord ? coordDet.trim() || undefined : undefined,
      disponivel_3_dias: disp,
      observacoes: obs.trim() || undefined,
      ciente: true,
    });
    setEnviando(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível enviar.');
    setOk('Inscrição enviada! A coordenação vai confirmar.');
    router.refresh();
  }

  // Cada pessoa se inscreve uma vez: depois de enviada, a inscrição aparece só para conferência.
  if (chamada.inscrito) {
    return (
      <div className="mt-4 space-y-2 rounded-cartao border border-borda p-4">
        <p className="font-semibold">Sua inscrição foi registrada. Ela não pode ser repetida nem alterada por aqui.</p>
        <dl className="space-y-1 text-sm">
          <div><dt className="inline font-semibold">Telefone: </dt><dd className="inline">{formatarTelefone(chamada.minha_telefone) || '—'}</dd></div>
          <div><dt className="inline font-semibold">Setores em que já serviu: </dt><dd className="inline">{chamada.meus_setores || '—'}</dd></div>
          <div><dt className="inline font-semibold">Último setor: </dt><dd className="inline">{chamada.meu_ultimo_setor || '—'}</dd></div>
          <div><dt className="inline font-semibold">Já foi coordenador(a): </dt><dd className="inline">{chamada.meu_ja_coordenou === null ? '—' : chamada.meu_ja_coordenou ? 'Sim' : 'Não'}</dd></div>
          <div><dt className="inline font-semibold">Disponível os 3 dias: </dt><dd className="inline">{chamada.minha_disponibilidade === null ? '—' : chamada.minha_disponibilidade ? 'Sim' : 'Não'}</dd></div>
        </dl>
        <p className="text-sm text-texto-apoio">Se algum dado estiver errado, fale com a coordenação.</p>
      </div>
    );
  }

  if (!liberado && chamada.condicoes) {
    return (
      <div className="mt-4 space-y-4">
        <div className="rounded-cartao border border-destaque p-4">
          <h3 className="mb-2 text-lg font-bold">Antes de se inscrever, leia com atenção</h3>
          <div className="space-y-2">{paragrafos(chamada.condicoes).map((p, i) => <p key={i}>{p}</p>)}</div>
        </div>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={leu} onChange={(e) => setLeu(e.target.checked)} />
          <span className="font-semibold">Li e estou ciente das condições acima.</span>
        </label>
        <button type="button" disabled={!leu} onClick={() => setLiberado(true)} className="btn-primario disabled:opacity-50">Continuar para a inscrição</button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="mt-4 space-y-4">
      <div>
        <label htmlFor={`tel-${chamada.id}`} className="mb-1 block font-semibold">Telefone (WhatsApp)</label>
        <input id={`tel-${chamada.id}`} type="tel" inputMode="tel" autoComplete="tel" placeholder="(67) 99999-9999" className="campo" value={tel} onChange={(e) => setTel(formatarTelefone(e.target.value))} />
      </div>
      <fieldset>
        <legend className="mb-1 font-semibold">Setor(es) em que você já serviu</legend>
        <p className="mb-2 text-sm">Marque todos em que você já serviu.</p>
        <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {SETORES_EQUIPE.map((s) => (
            <label key={s} className={`flex min-h-[44px] items-center gap-3 ${nunca ? 'opacity-50' : ''}`}>
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0"
                disabled={nunca}
                checked={!nunca && marcados.includes(s)}
                onChange={(e) => setMarcados(e.target.checked ? [...marcados, s] : marcados.filter((m) => m !== s))}
              />
              <span>{s}</span>
            </label>
          ))}
        </div>
        <label htmlFor={`outro-${chamada.id}`} className={`mt-2 block text-sm font-semibold ${nunca ? 'opacity-50' : ''}`}>Outro setor (opcional)</label>
        <input id={`outro-${chamada.id}`} maxLength={80} disabled={nunca} className="campo mt-1 disabled:opacity-50" value={nunca ? '' : outro} onChange={(e) => setOutro(e.target.value)} placeholder="Se serviu em um setor que não está na lista, escreva aqui" />
        <label className="mt-3 flex min-h-[44px] items-center gap-3 border-t pt-3">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={nunca} onChange={(e) => setNunca(e.target.checked)} />
          <span className="font-semibold">Nunca servi</span>
        </label>
      </fieldset>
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
        <button type="submit" disabled={enviando} className="btn-primario disabled:opacity-60">{enviando ? 'Enviando…' : 'Enviar inscrição'}</button>
      </div>
    </form>
  );
}

/** Coordenação: abre uma nova chamada (as áreas vêm uma por linha). */
export function NovaChamada() {
  const router = useRouter();
  const [v, setV] = useState({ titulo: '', descricao: '', condicoes: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro('');
    if (v.titulo.trim().length < 3) return setErro('Informe o título (ex.: Equipe de serviço do 90º TLC).');
    setEnviando(true);
    const r = await chamarPortal('equipe/chamadas', 'POST', { titulo: v.titulo.trim(), descricao: v.descricao.trim() || undefined, condicoes: v.condicoes.trim() || undefined });
    setEnviando(false);
    if (!r.ok) return setErro(r.mensagem ?? 'Não foi possível abrir.');
    setV({ titulo: '', descricao: '', condicoes: '' });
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
        <label htmlFor="ch-cond" className="mb-1 block font-semibold">Condições e avisos (opcional)</label>
        <textarea id="ch-cond" rows={6} maxLength={5000} className="campo py-3" value={v.condicoes} onChange={(e) => setV({ ...v, condicoes: e.target.value })} placeholder="Se preencher, a pessoa lê este texto e marca que está ciente antes de ver o formulário de inscrição." />
      </div>
      <Erro t={erro} />
      <button type="submit" disabled={enviando} className="btn-primario w-full disabled:opacity-60 sm:w-auto">{enviando ? 'Abrindo…' : 'Abrir inscrições e avisar no celular'}</button>
    </form>
  );
}

/** Coordenação: encerra, reabre ou exclui a chamada. */
export function AcoesChamada({ id, titulo, status, descricao, condicoes }: { id: string; titulo: string; status: 'aberta' | 'encerrada'; descricao: string | null; condicoes: string | null }) {
  const router = useRouter();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function mudar(novo: 'aberta' | 'encerrada') {
    setOcupado(true);
    setErro('');
    const r = await chamarPortal(`equipe/chamadas/${id}`, 'PATCH', { titulo, descricao: descricao ?? undefined, condicoes: condicoes ?? undefined, status: novo });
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
