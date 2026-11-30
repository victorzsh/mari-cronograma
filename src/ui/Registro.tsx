import { useRef, useState } from 'react';
import { useDados, useLoja } from '../data/store';
import type { Estudo } from '../data/model';
import {
  dataCurta, diaCurto, estadoAulas, estudosDaSessao, estudosDe, fmtMin, hhmm, hoje, lerMin, minDe, nomeDisciplina, ordenarEstudos, pct,
  planoDeHoje, restanteMin, rotulo, tarefa,
} from '../data/logica';
import { NOME_MODO } from '../data/montar';
import { comecar } from './Agora';
import { Shell } from './Shell';
import { Celi } from './Turma';
import { ir, link } from './rota';

// Um trecho de estudo na tela: início e fim são opcionais; sem eles vale o tempo.
interface Linha {
  id: number;
  dia: string;
  ini: string;
  fim: string;
  dur: string;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function linhaDe(e: Estudo, id: number): Linha {
  return { id, dia: e.dia, ini: e.hora ?? '', fim: e.hora ? hhmm(Math.min(minDe(e.hora) + e.min, 24 * 60 - 1)) : '', dur: fmtMin(e.min) };
}

function minutosDa(l: Linha): number | null {
  if (HORA.test(l.ini) && HORA.test(l.fim)) {
    const m = minDe(l.fim) - minDe(l.ini);
    return m > 0 ? m : null;
  }
  const m = lerMin(l.dur);
  return m !== null && m > 0 ? m : null;
}

export function Registro({ tarefaKey }: { tarefaKey: string }) {
  const d = useDados();
  const { alterar, desbloquear } = useLoja();
  const t = tarefa(d, tarefaKey);
  const daSessao = d.sessao?.tarefaKey === tarefaKey;
  const mat = t ? d.materias.find((m) => m.id === t.materiaId) : undefined;
  const proxId = useRef(0);

  // O que já estava registrado + o que o cronômetro marcou nesta sessão. Sem
  // cronômetro, numa tarefa ainda não concluída, entra um trecho de hoje.
  const [linhas, setLinhas] = useState<Linha[]>(() => {
    if (!t) return [];
    const es = [...estudosDe(t), ...(daSessao ? estudosDaSessao(d.sessao!) : [])];
    if (!t.feita && !daSessao) es.push({ dia: hoje(), hora: null, min: restanteMin(t) });
    return ordenarEstudos(es).map((e) => linhaDe(e, proxId.current++));
  });
  const [q, setQ] = useState(t?.questoes ?? 0);
  const [a, setA] = useState(t?.acertos ?? 0);

  if (!t) {
    return (
      <Shell secao="agora" noite>
        <div className="miolo"><p>Tarefa não encontrada. <a href={link('')}>Voltar</a></p></div>
      </Shell>
    );
  }

  const mins = linhas.map(minutosDa);
  const valido = linhas.length > 0 && mins.every((m) => m !== null) && linhas.every((l) => !!l.dia);
  const minutos = valido ? mins.reduce<number>((s, m) => s + (m ?? 0), 0) : null;
  const estudos = (): Estudo[] => ordenarEstudos(linhas.map((l, i) => ({ dia: l.dia, hora: HORA.test(l.ini) ? l.ini : null, min: mins[i]! })));
  const p = pct(a, q);
  const estados = estadoAulas(d);
  const proposta = t.chMin;
  // A próxima só se você a planejou para hoje.
  const seguinte = planoDeHoje(d).find((x) => !x.feita && x.key !== t.key);
  const continuarHoje = !!seguinte;

  const mudar = (id: number, campo: 'dia' | 'ini' | 'fim' | 'dur', v: string) =>
    setLinhas((ls) => ls.map((l) => {
      if (l.id !== id) return l;
      const n = { ...l, [campo]: v };
      // Início e fim mandam no tempo; o tempo, com início, empurra o fim.
      if ((campo === 'ini' || campo === 'fim') && HORA.test(n.ini) && HORA.test(n.fim) && minDe(n.fim) > minDe(n.ini)) n.dur = fmtMin(minDe(n.fim) - minDe(n.ini));
      else if (campo === 'ini' && HORA.test(n.ini) && !n.fim && lerMin(n.dur)) n.fim = hhmm(Math.min(minDe(n.ini) + lerMin(n.dur)!, 24 * 60 - 1));
      else if (campo === 'dur' && HORA.test(n.ini) && lerMin(v)) n.fim = hhmm(Math.min(minDe(n.ini) + lerMin(v)!, 24 * 60 - 1));
      return n;
    }));
  const adicionar = () => setLinhas((ls) => [...ls, { id: proxId.current++, dia: hoje(), ini: '', fim: '', dur: fmtMin(t.feita ? 30 : Math.max(15, t.chMin - (minutos ?? 0))) }]);
  const remover = (id: number) => setLinhas((ls) => ls.filter((l) => l.id !== id));

  // Guarda os trechos sem concluir: a tarefa continua pendente e o que falta diminui.
  const guardar = async () => {
    if (minutos === null) return;
    if (!(await desbloquear('Para salvar o registro.'))) return;
    const es = estudos();
    alterar(`${rotulo(t)}: ${fmtMin(minutos)} estudadas, sem concluir`, (x) => {
      const tt = x.tarefas.find((y) => y.key === t.key)!;
      tt.estudos = es;
      if (x.sessao?.tarefaKey === t.key) x.sessao = null;
    });
    ir(daSessao ? '' : 'cronograma/' + t.key);
  };

  const salvar = async (depois: 'seguir' | 'parar') => {
    if (minutos === null) return;
    if (!(await desbloquear('Para salvar o registro.'))) return;
    const resumo = q > 0 ? ` · ${q} questões, ${a} acertos` : '';
    const es = estudos();
    const data = es[es.length - 1].dia;
    alterar(`${rotulo(t)} ${t.feita ? 'registro atualizado' : 'concluída'} · ${fmtMin(minutos)}${resumo}`, (x) => {
      const tt = x.tarefas.find((y) => y.key === t.key)!;
      Object.assign(tt, { feita: true, data, estudos: es, chEfetivaMin: minutos, questoes: q > 0 ? q : null, acertos: q > 0 ? a : null });
      if (x.sessao?.tarefaKey === t.key) x.sessao = null;
      if (depois === 'seguir' && seguinte) x.sessao = { tarefaKey: seguinte.key, acumuladoMs: 0, rodandoDesde: Date.now() };
    });
    ir('');
  };

  const desfazer = () =>
    alterar(`${rotulo(t)} marcada como não feita`, (x) => {
      Object.assign(x.tarefas.find((y) => y.key === t.key)!, { feita: false, data: null, chEfetivaMin: null, questoes: null, acertos: null, estudos: null });
    });

  const passo = (set: (n: number) => void, v: number, dv: number, max?: number) => () => set(Math.max(0, Math.min(max ?? Infinity, v + dv)));

  return (
    <Shell secao="agora" noite semTopo>
      <div className="tela-agora">
        <div className="miolo">
          <header style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
            <span className="rotulo">{rotulo(t)} · {nomeDisciplina(d, t)} · {t.feita ? 'editar registro' : daSessao ? 'concluída' : 'registrar'}</span>
            <a className="btn btn-texto btn-peq" style={{ marginLeft: 'auto' }} href={link(daSessao ? '' : 'cronograma')}>Voltar</a>
          </header>

          {daSessao && <Celi humor="oba" tamanho={150} className="turma-canto" />}
          <main style={{ display: 'flex', flexWrap: 'wrap', gap: '48px 96px', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 440px', display: 'flex', flexDirection: 'column', gap: 36, maxWidth: 620 }}>
              <h1 style={{ fontSize: 44, lineHeight: 1.05 }}>Como foi?</h1>
              <section aria-label="Quando você estudou" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="rotulo">QUANDO VOCÊ ESTUDOU</span>
                <div className="trechos">
                  <span className="rotulo">dia</span><span className="rotulo">início</span><span className="rotulo">fim</span><span className="rotulo">tempo</span><span />
                  {linhas.map((l, i) => (
                    <div key={l.id} className="trecho" style={{ display: 'contents' }}>
                      <input type="date" className="campo" aria-label={`Dia do trecho ${i + 1}`} value={l.dia} max={hoje()} onChange={(e) => mudar(l.id, 'dia', e.target.value)} aria-invalid={!l.dia} />
                      <input type="time" className="campo" aria-label={`Início do trecho ${i + 1}`} value={l.ini} onChange={(e) => mudar(l.id, 'ini', e.target.value)} />
                      <input type="time" className="campo" aria-label={`Fim do trecho ${i + 1}`} value={l.fim} onChange={(e) => mudar(l.id, 'fim', e.target.value)} aria-invalid={HORA.test(l.ini) && HORA.test(l.fim) && minDe(l.fim) <= minDe(l.ini)} />
                      <input className="campo" aria-label={`Tempo do trecho ${i + 1}`} value={l.dur} onChange={(e) => mudar(l.id, 'dur', e.target.value)} aria-invalid={mins[i] === null} />
                      <button type="button" className="btn btn-texto btn-peq" aria-label={`Tirar o trecho ${i + 1}`} onClick={() => remover(l.id)} disabled={linhas.length === 1}>×</button>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '6px 20px' }}>
                  <button type="button" className="btn btn-linha btn-peq" onClick={adicionar}>+ Outro trecho</button>
                  <span style={{ fontSize: 14, color: 'var(--muted)' }}>
                    {minutos === null
                      ? 'Confira os trechos: início antes do fim, ou o tempo como 1h45, 1:45 ou 105.'
                      : <>Total <b style={{ color: 'var(--ink)', fontWeight: 500 }}>{fmtMin(minutos)}</b> · {minutos > proposta ? `+${minutos - proposta} min da proposta` : minutos < proposta ? `${proposta - minutos} min a menos que a proposta` : 'igual à proposta'}</>}
                  </span>
                </div>
                <span style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.45 }}>
                  Cada trecho aparece na Semana no dia e no horário em que você estudou. Sem início, entra no começo do dia.
                  {linhas.length > 1 && minutos !== null && ` Dias: ${[...new Set(linhas.map((l) => l.dia))].sort().map((x) => `${diaCurto(x)} ${dataCurta(x)}`).join(', ')}.`}
                </span>
              </section>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 32 }}>
                {([['QUESTÕES FEITAS', q, (n: number) => { setQ(n); if (a > n) setA(n); }, undefined], ['ACERTOS', a, setA, q]] as const).map(([nome, v, set, max]) => (
                  <div key={nome} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span className="rotulo">{nome}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <button type="button" className="passo" aria-label={`Menos ${nome.toLowerCase()}`} onClick={passo(set, v, -1, max)}>−</button>
                      <input
                        className="campo mono"
                        style={{ width: 80, fontSize: 36, height: 52, textAlign: 'center', fontWeight: 300 }}
                        inputMode="numeric"
                        aria-label={nome}
                        value={v}
                        onChange={(e) => set(Math.max(0, Math.min(max ?? Infinity, Number(e.target.value.replace(/\D/g, '')) || 0)))}
                      />
                      <button type="button" className="passo" aria-label={`Mais ${nome.toLowerCase()}`} onClick={passo(set, v, 1, max)}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ flex: '1 1 360px', display: 'flex', flexDirection: 'column', gap: 32, maxWidth: 520 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="relogio grande" style={{ fontSize: 152, color: q > 0 && p >= 70 ? 'var(--mark)' : q > 0 ? 'var(--ink)' : '#3A3833' }}>{q > 0 ? `${p}%` : '—'}</span>
                <span style={{ fontSize: 15, color: 'var(--muted)' }}>{q > 0 ? 'de acerto' : 'sem questões nesta tarefa'}</span>
              </div>
              {mat && (
                <div style={{ borderTop: '1px solid #2E2C28', paddingTop: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <span style={{ fontSize: 16, lineHeight: 1.4 }}>
                    {t.bloco ? <>Bloco de {NOME_MODO[t.bloco.modo].toLowerCase()} com {t.bloco.aulas.length} {t.bloco.aulas.length > 1 ? 'aulas' : 'aula'} ({t.bloco.faixa}). Ao concluir, {t.bloco.aulas.length > 1 ? 'elas ficam marcadas' : 'ela fica marcada'} como revisadas no Mapa{q > 0 ? ' com estas questões' : ''}.</> : <>Aula {String(t.aulaN).padStart(2, '0')} de {mat.nome}{t.tipo === 'revisao' ? ', como revisão' : ''}. Ao concluir, ela fica marcada no Mapa{q > 0 ? ' com estas questões' : ''}.</>}
                  </span>
                  <div aria-hidden="true" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {mat.aulas.map((x) => {
                      const feita = estados.get(x.id)?.feita;
                      const esta = x.id === t.aulaId;
                      return <span key={x.id} style={{ width: 16, height: 16, background: esta ? 'var(--mark)' : feita ? 'var(--done)' : 'transparent', border: `1px solid ${esta ? 'var(--mark)' : feita ? 'var(--done)' : '#3A3833'}` }} />;
                    })}
                  </div>
                </div>
              )}
            </div>
          </main>

          <footer style={{ marginTop: 'auto', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            {seguinte && continuarHoje && !t.feita ? (
              <>
                <button type="button" className="btn btn-mark" disabled={minutos === null} onClick={() => void salvar('seguir')}>
                  Concluir e seguir para {nomeDisciplina(d, seguinte)}
                </button>
                <button type="button" className="btn btn-linha" disabled={minutos === null} onClick={() => void salvar('parar')}>Concluir e parar por hoje</button>
              </>
            ) : (
              <button type="button" className="btn btn-mark" disabled={minutos === null} onClick={() => void salvar('parar')}>{t.feita ? 'Salvar' : 'Concluir'}</button>
            )}
            {!t.feita && (
              <button type="button" className="btn btn-linha" disabled={minutos === null} onClick={() => void guardar()} title="Guarda o tempo nos dias e horários acima; a tarefa continua pendente.">
                Salvar sem concluir
              </button>
            )}
            {t.feita && !daSessao && <button type="button" className="btn btn-linha" onClick={() => comecar(alterar, t)}>Continuar estudando</button>}
            {t.feita && <button type="button" className="btn btn-texto" onClick={desfazer}>Marcar como não feita</button>}
          </footer>
        </div>
      </div>
    </Shell>
  );
}
