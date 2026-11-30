import { useState } from 'react';
import { useDados, useLoja } from '../data/store';
import { dataCurta, deIso, diaCurto, estudadoMin, estudosDe, fmtMin, hhmm, minDe, nomeDia, nomeDisciplina, nomeSemana, ordenadas, pct, revisoesDe, rotulo, semanasComAulas, tarefa, teoriaRevisada, tipoTarefa } from '../data/logica';
import type { Tipo } from '../data/logica';
import { comecar } from './Agora';
import { Dica, temDica } from './Dica';
import { Shell } from './Shell';
import { Dena, Mito } from './Turma';
import { link } from './rota';

const CLASSE: Record<Tipo, string> = { teoria: '', revisao: 'rev' };
const NOME: Record<Tipo, string> = { teoria: 'teoria', revisao: 'revisão' };

export function Cronograma({ sel }: { sel?: string }) {
  const d = useDados();
  const { alterar, papel } = useLoja();
  const aluna = papel === 'aluna';
  const todas = ordenadas(d);
  const atual = d.sessao?.tarefaKey ?? todas.find((t) => !t.feita)?.key;
  const [escolhida, setEscolhida] = useState(sel ?? atual ?? todas[0]?.key);
  const [filtro, setFiltro] = useState<'tudo' | 'teoria' | 'revisao'>('tudo');
  const t = escolhida ? tarefa(d, escolhida) : undefined;
  const revisada = t ? teoriaRevisada(todas, t) : null;
  const revisoes = t ? revisoesDe(todas, t) : [];
  const pares = new Set([revisada?.key, ...revisoes.map((x) => x.key)]);

  const feitas = todas.filter((x) => x.feita);
  const proposta = todas.reduce((s, x) => s + x.chMin, 0);
  const realizada = todas.reduce((s, x) => s + estudadoMin(x), 0);
  const trechos = t ? estudosDe(t) : [];
  const notas = t ? d.notas.filter((n) => n.tarefaKey === t.key) : [];

  return (
    <Shell secao="cronograma">
      <div className="miolo">
        <section className="cabeca">
          <span className="numerao">{feitas.length}<small>/{todas.length}</small></span>
          <p>aulas feitas no cronograma. Cada linha é uma semana; cada grupo de quadrados, um dia.</p>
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

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px' }}>
          <div className="grupo-seg mono" role="group" aria-label="Mostrar">
            {([['tudo', 'Tudo'], ['teoria', 'Só teoria'], ['revisao', 'Só revisões']] as const).map(([k, nome]) => (
              <button key={k} type="button" className={filtro === k ? 'on' : ''} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{nome}</button>
            ))}
          </div>
          <span className="mono muted" style={{ fontSize: 11 }}>Clique numa aula para ver os detalhes. Numa revisão, aparece a teoria que ela revisa.</span>
        </div>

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
                          const apagada = (filtro === 'teoria' && tipo === 'revisao') || (filtro === 'revisao' && tipo === 'teoria');
                          const cls = [x.feita ? 'feito' : x.key === atual ? 'agora' : '', x.key === escolhida ? 'sel' : pares.has(x.key) ? 'par' : '', CLASSE[tipo], apagada ? 'apagada' : ''].join(' ');
                          return (
                            <button key={x.key} type="button" className={`tile ${cls}`} title={`${rotulo(x)} · ${nomeDisciplina(d, x)} · ${x.descricao}`} aria-label={`${rotulo(x)}, ${nomeDisciplina(d, x)}, ${NOME[tipo]}${x.feita ? ', feita' : ''}`} onClick={() => setEscolhida(x.key)}>
                              {x.sigla}{String(x.aulaN).padStart(2, "0")}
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
          {todas.length === 0 && <div className="vazio">{papel === 'admin' ? <>O cronograma está vazio. Cadastre as aulas em <a href={link('aulas')}>Aulas</a> e monte as semanas em <a href={link('montar')}>Montar</a>.</> : 'O cronograma ainda está vazio.'}</div>}
        </div>

        <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', alignItems: 'center', fontSize: 11, color: 'var(--text2)' }}>
          {([['', 'teoria'], ['rev', 'revisão'], ['feito', 'teoria feita'], ['rev feito', 'revisão feita']] as const).map(([c, nome]) => (
            <span key={nome} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className={`tile tile-amostra ${c}`} aria-hidden="true" />{nome}</span>
          ))}
        </div>

        {t && (
          <section aria-label="Tarefa selecionada" style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 48px', alignItems: 'flex-start', borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
            <span className="mono" style={{ fontSize: 13, width: 120 }}>{rotulo(t)}<br /><span className="muted">aula {String(t.aulaN).padStart(2, '0')}</span></span>
            <div style={{ flex: '1 1 480px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.02em' }}>{nomeDisciplina(d, t)}</span>
                <span className={`chip-tipo ${tipoTarefa(t) === 'teoria' ? '' : 'rev'}`}>{NOME[tipoTarefa(t)].toUpperCase()}</span>
              </span>
              <span style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--text2)', maxWidth: 760 }}>{t.descricao}</span>
              {temDica(t.dica, t.links) && <span><Dica dica={t.dica} links={t.links} /></span>}
              <span className="mono muted" style={{ fontSize: 12 }}>{nomeSemana(d, t.semana)} · {nomeDia(d, t.semana, t.dia)}</span>
              {revisada && (
                <button type="button" className="ponte" onClick={() => setEscolhida(revisada.key)}>
                  revisa {rotulo(revisada)} · {revisada.feita ? 'feita' : 'pendente'}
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
                  className={`btn btn-peq ${t.feita ? 'btn-linha' : 'btn-ink'}`}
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
        )}
        <p className="mono muted" style={{ margin: 0, fontSize: 11, lineHeight: 1.7 }}>
          {[...new Map(todas.map((x) => [x.sigla, nomeDisciplina(d, x)])).entries()].map(([s, n]) => `${s} ${n.toLowerCase()}`).join(' · ')}
        </p>
      </div>
    </Shell>
  );
}
