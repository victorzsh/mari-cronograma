import { Fragment, useState } from 'react';
import { useDados, useLoja } from '../data/store';
import type { Dados, Tarefa } from '../data/model';
import { dataCurta, deIso, diaCurto, estudadoMin, estudosDe, fmtMin, hhmm, minDe, nomeDia, nomeDisciplina, nomeSemana, ordenadas, pct, revisoesDe, rotulo, rotuloAula, semanasComAulas, tarefa, teoriasRevisadas, tipoTarefa } from '../data/logica';
import type { Tipo } from '../data/logica';
import { NOME_MODO } from '../data/montar';
import { comecar } from './Agora';
import { ConteudoDica, temDica } from './Dica';
import { Shell } from './Shell';
import { Dena, Mito } from './Turma';
import { link } from './rota';

const CLASSE: Record<Tipo, string> = { teoria: '', revisao: 'rev' };
const NOME: Record<Tipo, string> = { teoria: 'teoria', revisao: 'revisão' };

type Vista = 'lista' | 'quadros';
type Filtro = 'tudo' | 'teoria' | 'revisao';
const CHAVE_VISTA = 'mari:vista-cronograma';

function lerVista(): Vista {
  try {
    return localStorage.getItem(CHAVE_VISTA) === 'quadros' ? 'quadros' : 'lista';
  } catch {
    return 'lista';
  }
}

function gravarVista(v: Vista) {
  try {
    localStorage.setItem(CHAVE_VISTA, v);
  } catch {
    /* sem armazenamento: a escolha vale só nesta visita */
  }
}

const nomeTipo = (t: Tarefa) => (t.bloco ? NOME_MODO[t.bloco.modo] : NOME[tipoTarefa(t)]);
const escondida = (t: Tarefa, f: Filtro) => (f === 'teoria' && t.tipo === 'revisao') || (f === 'revisao' && t.tipo === 'teoria');

export function Cronograma({ sel }: { sel?: string }) {
  const d = useDados();
  const { papel } = useLoja();
  const todas = ordenadas(d);
  const atual = d.sessao?.tarefaKey ?? todas.find((t) => !t.feita)?.key;
  const [escolhida, setEscolhida] = useState<string | undefined>(sel ?? atual ?? todas[0]?.key);
  const [filtro, setFiltro] = useState<Filtro>('tudo');
  const [vista, setVista] = useState<Vista>(lerVista);
  const t = escolhida ? tarefa(d, escolhida) : undefined;

  const feitas = todas.filter((x) => x.feita);
  const proposta = todas.reduce((s, x) => s + x.chMin, 0);
  const realizada = todas.reduce((s, x) => s + estudadoMin(x), 0);

  const mudarVista = (v: Vista) => {
    setVista(v);
    gravarVista(v);
    if (!escolhida) setEscolhida(atual ?? todas[0]?.key);
  };

  return (
    <Shell secao="cronograma">
      <div className="miolo">
        <section className="cabeca">
          <span className="numerao">{feitas.length}<small>/{todas.length}</small></span>
          <p>{vista === 'lista' ? 'aulas feitas no cronograma. Cada semana é um bloco: abra para ver as aulas de cada dia.' : 'aulas feitas no cronograma. Cada linha é uma semana; cada grupo de quadrados, um dia.'}</p>
          {papel === 'aluna' && (
            <div className="turma-cabeca" aria-hidden="true">
              <Mito tamanho={170} />
              <Dena tamanho={110} />
            </div>
          )}
          <div className="fim" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 14 }}>
            {papel === 'admin' && <a className="btn btn-linha btn-peq" href={link('montar')}>Montar semanas</a>}
            <span className="mono muted" style={{ fontSize: 12, textAlign: 'right' }}>{fmtMin(realizada)} de {fmtMin(proposta)} previstas</span>
          </div>
        </section>

        <div className="l-filtros">
          <div className="grupo-seg mono" role="group" aria-label="Visão">
            {([['lista', 'Lista'], ['quadros', 'Quadros']] as const).map(([k, nome]) => (
              <button key={k} type="button" className={vista === k ? 'on' : ''} aria-pressed={vista === k} onClick={() => mudarVista(k)}>{nome}</button>
            ))}
          </div>
          <div className="grupo-seg mono" role="group" aria-label="Mostrar">
            {([['tudo', 'Tudo'], ['teoria', 'Só teoria'], ['revisao', 'Só revisões']] as const).map(([k, nome]) => (
              <button key={k} type="button" className={filtro === k ? 'on' : ''} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{nome}</button>
            ))}
          </div>
          <span className="mono muted" style={{ fontSize: 11 }}>
            {vista === 'lista' ? 'Clique numa aula para ver os detalhes. Quadros mostra o cronograma inteiro de uma vez.' : 'Clique numa aula para ver os detalhes. Numa revisão, aparecem as aulas que ela revisa.'}
          </span>
        </div>

        {todas.length === 0 ? (
          <div className="vazio">{papel === 'admin' ? <>O cronograma está vazio. Cadastre as aulas em <a href={link('aulas')}>Aulas</a> e monte as semanas em <a href={link('montar')}>Montar</a>.</> : 'O cronograma ainda está vazio.'}</div>
        ) : vista === 'lista' ? (
          <Lista d={d} todas={todas} atual={atual} escolhida={escolhida} setEscolhida={setEscolhida} filtro={filtro} />
        ) : (
          <Quadros d={d} todas={todas} atual={atual} escolhida={escolhida} setEscolhida={setEscolhida} filtro={filtro} t={t} />
        )}

        <p className="mono muted" style={{ margin: 0, fontSize: 11, lineHeight: 1.7 }}>
          {[...new Map(todas.map((x) => [x.sigla, nomeDisciplina(d, x)])).entries()].map(([s, n]) => `${s} ${n.toLowerCase()}`).join(' · ')}
        </p>
      </div>
    </Shell>
  );
}

interface VistaProps {
  d: Dados;
  todas: Tarefa[];
  atual: string | undefined;
  escolhida: string | undefined;
  setEscolhida: (k: string | undefined) => void;
  filtro: Filtro;
}

// ---------- lista (padrão) ----------

function Lista({ d, todas, atual, escolhida, setEscolhida, filtro }: VistaProps) {
  const semanaDe = (k?: string) => (k ? tarefa(d, k)?.semana : undefined);
  const inicial = semanaDe(escolhida) ?? semanaDe(atual) ?? todas[0]?.semana;
  const [abertas, setAbertas] = useState<Set<number>>(() => new Set(inicial ? [inicial] : []));
  const alternar = (n: number) =>
    setAbertas((a) => {
      const b = new Set(a);
      if (b.has(n)) b.delete(n);
      else b.add(n);
      return b;
    });
  const semanaAtual = semanaDe(atual);

  return (
    <div style={{ borderTop: '2px solid var(--ink)' }}>
      {semanasComAulas(d).map((n) => {
        const ts = todas.filter((x) => x.semana === n);
        const dias = [...new Set(ts.map((x) => x.dia))];
        const feitas = ts.filter((x) => x.feita).length;
        const total = ts.reduce((s, x) => s + x.chMin, 0);
        const aberta = abertas.has(n);
        const nome = d.semanas[n - 1]?.nome?.trim();
        return (
          <section key={n} className={`l-sem${aberta ? ' on' : ''}${n === semanaAtual ? ' atual' : ''}`}>
            <button type="button" className="l-sem-h" aria-expanded={aberta} onClick={() => alternar(n)}>
              <span className="l-num">{n}</span>
              <span className="l-sem-c">
                <span className="l-sem-t">Semana {n}{nome && <small>{nome}</small>}</span>
                <span className="l-prog">
                  <span>{feitas}/{ts.length}</span>
                  <span className="l-bar" aria-hidden="true"><i style={{ width: `${ts.length ? (feitas / ts.length) * 100 : 0}%` }} /></span>
                  <span>{dias.length} {dias.length === 1 ? 'dia' : 'dias'} · {fmtMin(total)}</span>
                </span>
              </span>
              <span className="l-chev" aria-hidden="true">{aberta ? '⌃' : '⌄'}</span>
            </button>
            {aberta && (
              <div className="l-corpo">
                {dias.map((dia) => {
                  const doDia = ts.filter((x) => x.dia === dia);
                  const visiveis = doDia.filter((x) => !escondida(x, filtro));
                  if (!visiveis.length) return null;
                  return (
                    <Fragment key={dia}>
                      <div className="l-dia">
                        <span>{nomeDia(d, n, dia)}</span>
                        <span>{doDia.length} {doDia.length === 1 ? 'tarefa' : 'tarefas'} · {fmtMin(doDia.reduce((s, x) => s + x.chMin, 0))}</span>
                        {doDia.some((x) => x.key === atual) && <span style={{ color: 'var(--mark)' }}>agora</span>}
                      </div>
                      {visiveis.map((x) => (
                        <Fragment key={x.key}>
                          <Linha d={d} t={x} agora={x.key === atual} sel={x.key === escolhida} onClick={() => setEscolhida(x.key === escolhida ? undefined : x.key)} />
                          {x.key === escolhida && <Detalhe d={d} todas={todas} t={x} setEscolhida={setEscolhida} inline agora={x.key === atual} />}
                        </Fragment>
                      ))}
                    </Fragment>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Miniatura({ t }: { t: Tarefa }) {
  const rev = t.tipo === 'revisao';
  const cls = `l-th${rev ? ' rev' : ''}${t.feita ? ' feito' : ''}`;
  let topo = t.disciplina;
  let corpo = <>{t.sigla}<small>{String(t.aulaN).padStart(2, '0')}</small></>;
  if (t.bloco) {
    const mats = new Set(t.bloco.aulas.map((a) => a.sigla));
    topo = NOME_MODO[t.bloco.modo];
    corpo = mats.size === 1
      ? <>↻ {t.sigla}<small>{t.bloco.faixa.replace(`${t.sigla} `, '')}</small></>
      : <>↻ {t.bloco.aulas.length}<small className="un"> aulas</small></>;
  } else if (rev) {
    topo = `Revisão · ${t.disciplina}`;
    corpo = <>↻ {t.sigla}<small>{String(t.aulaN).padStart(2, '0')}</small></>;
  }
  return (
    <span className={cls} aria-hidden="true">
      <span className="m">{topo}</span>
      <span className="s">{corpo}</span>
      <b>{fmtMin(t.chMin)}</b>
    </span>
  );
}

function subtitulo(d: Dados, t: Tarefa, agora: boolean): string {
  const tipo = t.bloco ? `${NOME_MODO[t.bloco.modo]} · ${t.bloco.aulas.length} ${t.bloco.aulas.length > 1 ? 'aulas' : 'aula'}${t.bloco.qMeta ? ` · ${t.bloco.qMeta} questões` : ''}` : t.tipo === 'revisao' ? `Revisão · ${t.sigla} ${rotuloAula(t)}` : `Teoria · ${nomeDisciplina(d, t)}`;
  if (t.feita) return `Feita${t.data ? ` · ${dataCurta(t.data)}` : ''} · ${tipo}`;
  if (agora) return `▶ ${d.sessao?.tarefaKey === t.key ? 'No cronômetro' : 'Próxima'} · ${tipo}`;
  if (estudadoMin(t) > 0) return `Em andamento · ${fmtMin(estudadoMin(t))} de ${fmtMin(t.chMin)} · ${tipo}`;
  return tipo;
}

function Linha({ d, t, agora, sel, onClick }: { d: Dados; t: Tarefa; agora: boolean; sel: boolean; onClick: () => void }) {
  const nLinks = t.links?.length ?? 0;
  return (
    <button type="button" className={`l-row${agora ? ' agora' : ''}${sel ? ' sel' : ''}`} aria-expanded={sel} onClick={onClick}>
      <Miniatura t={t} />
      <span className="l-tx">
        <span className="l-tit">{t.descricao}</span>
        <span className={`l-sub${agora && !t.feita ? ' mk' : t.tipo === 'revisao' ? ' rv' : ''}`}>{subtitulo(d, t, agora)}</span>
        {!sel && temDica(t.dica, t.links) && (
          <span className="l-dica"><i>✦</i> {t.dica?.trim() ? 'dicas' : ''}{t.dica?.trim() && nLinks ? ' · ' : ''}{nLinks ? `${nLinks} ${nLinks > 1 ? 'links' : 'link'}` : ''}</span>
        )}
      </span>
      <span className="l-seta" aria-hidden="true">{sel ? '−' : '+'}</span>
    </button>
  );
}

// ---------- quadros ----------

function Quadros({ d, todas, atual, escolhida, setEscolhida, filtro, t }: VistaProps & { t: Tarefa | undefined }) {
  const revisadas = t ? teoriasRevisadas(todas, t) : [];
  const revisoes = t ? revisoesDe(todas, t) : [];
  const pares = new Set([...revisadas.map((x) => x.key), ...revisoes.map((x) => x.key)]);
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {semanasComAulas(d).map((n) => {
          const ts = todas.filter((x) => x.semana === n);
          const dias = [...new Set(ts.map((x) => x.dia))];
          return (
            <div key={n} className="ciclo-linha">
              <span style={{ fontSize: 15, fontWeight: 500 }} title={nomeSemana(d, n)}>Semana {n}</span>
              <span className="ciclo-dias">
                {dias.map((dia) => {
                  const doDia = ts.filter((x) => x.dia === dia);
                  return (
                    <span key={dia} className="ciclo-tiles" style={{ ['--n' as string]: doDia.length }} title={nomeDia(d, n, dia)}>
                      {doDia.map((x) => {
                        const tipo = tipoTarefa(x);
                        const cls = [x.feita ? 'feito' : x.key === atual ? 'agora' : '', x.key === escolhida ? 'sel' : pares.has(x.key) ? 'par' : '', CLASSE[tipo], escondida(x, filtro) ? 'apagada' : ''].join(' ');
                        return (
                          <button key={x.key} type="button" className={`tile ${cls}`} title={`${rotulo(x)} · ${nomeDisciplina(d, x)} · ${x.descricao}`} aria-label={`${rotulo(x)}, ${x.bloco ? x.bloco.faixa : nomeDisciplina(d, x)}, ${nomeTipo(x)}${x.feita ? ', feita' : ''}`} onClick={() => setEscolhida(x.key)}>
                            {x.bloco && x.bloco.aulas.length > 1 ? `↻${x.bloco.aulas.length}` : `${x.sigla}${String(x.aulaN).padStart(2, '0')}`}
                          </button>
                        );
                      })}
                    </span>
                  );
                })}
              </span>
              <span className="mono" style={{ textAlign: 'right', fontSize: 12, lineHeight: 1.5 }}>{ts.filter((x) => x.feita).length}/{ts.length}<br /><span className="muted" style={{ fontSize: 10.5 }}>{dias.length} {dias.length === 1 ? 'dia' : 'dias'}</span></span>
            </div>
          );
        })}
      </div>

      <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', alignItems: 'center', fontSize: 11, color: 'var(--text2)' }}>
        {([['', 'teoria'], ['rev', 'revisão'], ['feito', 'teoria feita'], ['rev feito', 'revisão feita']] as const).map(([c, nome]) => (
          <span key={nome} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className={`tile tile-amostra ${c}`} aria-hidden="true" />{nome}</span>
        ))}
      </div>

      {t && <Detalhe d={d} todas={todas} t={t} setEscolhida={setEscolhida} />}
    </>
  );
}

// ---------- detalhe de uma tarefa ----------

function Detalhe({ d, todas, t, setEscolhida, inline, agora }: { d: Dados; todas: Tarefa[]; t: Tarefa; setEscolhida: (k: string | undefined) => void; inline?: boolean; agora?: boolean }) {
  const { alterar, papel } = useLoja();
  const aluna = papel === 'aluna';
  const revisadas = teoriasRevisadas(todas, t);
  const revisoes = revisoesDe(todas, t);
  const trechos = estudosDe(t);
  const notas = d.notas.filter((n) => n.tarefaKey === t.key);
  const teoriaDe = new Map(revisadas.map((x) => [x.aulaId, x]));

  return (
    <section aria-label="Tarefa selecionada" className={inline ? 'l-det' : undefined} style={inline ? undefined : { display: 'flex', flexWrap: 'wrap', gap: '16px 48px', alignItems: 'flex-start', borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
      {!inline && <span className="mono" style={{ fontSize: 13, width: 120 }}>{rotulo(t)}<br /><span className="muted">{rotuloAula(t)}</span></span>}
      <div style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {!inline && (
          <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.02em' }}>{t.bloco ? t.descricao : nomeDisciplina(d, t)}</span>
            <span className={`chip-tipo ${tipoTarefa(t) === 'teoria' ? '' : 'rev'}`}>{nomeTipo(t).toUpperCase()}</span>
          </span>
        )}
        {!inline && !t.bloco && <span style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--text2)', maxWidth: 760 }}>{t.descricao}</span>}
        {temDica(t.dica, t.links) && (
          <div className="l-dica-aberta">
            <ConteudoDica dica={t.dica} links={t.links} />
          </div>
        )}
        {t.bloco && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="mono" style={{ fontSize: 12, color: 'var(--text2)' }}>
              {[t.bloco.revMin > 0 && `revisão ${fmtMin(t.bloco.revMin)}`, t.bloco.qMin > 0 && `questões ${fmtMin(t.bloco.qMin)}`, t.bloco.qMeta && `meta de ${t.bloco.qMeta} questões`].filter(Boolean).join(' · ')}
            </span>
            <p className="l-aulas-intro">
              {t.bloco.aulas.length > 1
                ? 'Neste bloco, você vai revisar estas aulas:'
                : 'Neste bloco, você vai revisar esta aula:'}
            </p>
            <ul className="l-aulas">
              {t.bloco.aulas.map((a) => {
                const teoria = teoriaDe.get(a.aulaId);
                return (
                  <li key={a.aulaId}>
                    <span className="mono">{a.sigla} {String(a.n).padStart(2, '0')}</span>
                    <span>{a.titulo}</span>
                    {teoria ? (
                      <button type="button" className="ponte" onClick={() => setEscolhida(teoria.key)}>{rotulo(teoria)} · {teoria.feita ? 'feita' : 'pendente'}</button>
                    ) : (
                      <span className="mono muted" style={{ fontSize: 11 }}>fora do cronograma</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <span className="mono muted" style={{ fontSize: 12 }}>{inline ? `${rotulo(t)} · ` : ''}{nomeSemana(d, t.semana)} · {nomeDia(d, t.semana, t.dia)}</span>
        {!t.bloco && revisadas[0] && (
          <button type="button" className="ponte" onClick={() => setEscolhida(revisadas[0].key)}>
            revisa {rotulo(revisadas[0])} · {revisadas[0].feita ? 'feita' : 'pendente'}
          </button>
        )}
        {revisoes.length > 0 && (
          <span className="mono" style={{ fontSize: 12, color: 'var(--rev)', display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
            {revisoes.length > 1 ? `${revisoes.length} revisões desta teoria:` : 'revisão desta teoria:'}
            {revisoes.map((x) => (
              <button key={x.key} type="button" className="ponte" onClick={() => setEscolhida(x.key)}>{rotulo(x)}{x.feita ? ' · feita' : ''}</button>
            ))}
          </span>
        )}
        {t.feita && (
          <span className="mono" style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>
            feita{t.data ? ` em ${dataCurta(t.data)} ${deIso(t.data).getFullYear()}` : ''}
            {t.chEfetivaMin !== null ? ` · ${fmtMin(t.chEfetivaMin)}` : ''}
            {t.questoes ? ` · ${t.acertos ?? 0}/${t.questoes} questões (${pct(t.acertos ?? 0, t.questoes)}%)` : ''}
          </span>
        )}
        {!t.feita && trechos.length > 0 && (
          <span className="mono" style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>
            em andamento · {fmtMin(estudadoMin(t))} estudadas de {fmtMin(t.chMin)}
          </span>
        )}
        {(trechos.length > 1 || trechos.some((e) => e.hora)) && (
          <span className="mono" style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', flexWrap: 'wrap', gap: '2px 14px' }}>
            {trechos.map((e, i) => (
              <span key={i}>{diaCurto(e.dia)} {dataCurta(e.dia)}{e.hora ? ` ${e.hora}–${hhmm(minDe(e.hora) + e.min)}` : ''} · {fmtMin(e.min)}</span>
            ))}
          </span>
        )}
        {notas.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            <span className="rotulo">Anotações</span>
            {notas.map((n, i) => (
              <span key={i} style={{ fontSize: 14, lineHeight: 1.4 }}>
                <span className="mono muted" style={{ fontSize: 11 }}>{rotulo(tarefa(d, n.tarefaKey)!)} · </span>{n.texto}
              </span>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
        <span className="mono muted" style={{ fontSize: 12 }}>prevista {fmtMin(t.chMin)}</span>
        {aluna && (d.sessao?.tarefaKey === t.key ? (
          <a className="btn btn-ink btn-peq" href={link('')}>Abrir sessão</a>
        ) : (
          <button
            type="button"
            className={`btn btn-peq ${t.feita ? 'btn-linha' : agora ? 'btn-mark' : 'btn-ink'}`}
            onClick={() => {
              const outra = d.sessao ? tarefa(d, d.sessao.tarefaKey) : undefined;
              if (outra && !confirm(`${rotulo(outra)} está no cronômetro. O tempo dela fica guardado (sem concluir) e começa ${rotulo(t)}. Continuar?`)) return;
              comecar(alterar, t);
            }}
            title={t.feita ? 'Abre o cronômetro de novo; o tempo de hoje soma ao que já está registrado, no dia e na hora em que você estudar.' : undefined}
          >
            {t.feita || estudadoMin(t) > 0 ? 'Continuar estudando' : 'Começar agora'}
          </button>
        ))}
        {aluna && <a className="btn btn-linha btn-peq" href={link('registro/' + t.key)}>{t.feita ? 'Editar registro' : estudadoMin(t) > 0 ? 'Registrar trechos' : 'Registrar sem cronômetro'}</a>}
      </div>
    </section>
  );
}
