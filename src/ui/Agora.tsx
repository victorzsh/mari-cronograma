import { useEffect, useState } from 'react';
import { useDados, useLoja } from '../data/store';
import type { Dados, Tarefa } from '../data/model';
import { atrasada, chaveBloco, estudadoMin, fmtMin, fmtRelogio, guardarSessao, hoje, minutosPorDia, nomeDia, nomeDisciplina, nomeSemana, ordenadas, pct, planoDeHoje, rotulo, rotuloAula, somarDias, tarefa, diaCurto, dataCurta } from '../data/logica';
import { NOME_MODO } from '../data/montar';
import { Dica, temDica } from './Dica';
import { Shell } from './Shell';
import { Celi, CeliFala, falaDaCeli } from './Turma';
import { ir, link } from './rota';

export function decorrido(d: Dados): number {
  const s = d.sessao;
  if (!s) return 0;
  return s.acumuladoMs + (s.rodandoDesde ? Date.now() - s.rodandoDesde : 0);
}

// Começa (ou continua) a tarefa no cronômetro. Se havia outra sessão aberta,
// o tempo dela fica guardado como estudo daquela tarefa, sem concluí-la.
export function comecar(alterar: ReturnType<typeof useLoja>['alterar'], t: Tarefa) {
  const continua = t.feita || estudadoMin(t) > 0;
  alterar(`${rotulo(t)} ${continua ? 'continuada' : 'iniciada'}`, (d) => {
    if (d.sessao && d.sessao.tarefaKey !== t.key) guardarSessao(d);
    if (d.sessao?.tarefaKey === t.key) return;
    d.sessao = { tarefaKey: t.key, acumuladoMs: 0, rodandoDesde: Date.now(), trechos: [] };
  });
  ir('');
}

export function Agora() {
  const d = useDados();
  const t = d.sessao ? tarefa(d, d.sessao.tarefaKey) : undefined;
  return t ? <Sessao t={t} /> : <Inicio />;
}

// As aulas da semana do cronograma, com um respiro entre os dias.
function Trilho({ d, atual }: { d: Dados; atual: Tarefa }) {
  const daSemana = ordenadas(d).filter((t) => t.semana === atual.semana);
  return (
    <div className="trilho" aria-hidden="true">
      {daSemana.map((t, i) => (
        <i key={t.key} className={t.key === atual.key ? 'agora' : t.feita ? 'feito' : ''} style={i > 0 && daSemana[i - 1].dia !== t.dia ? { marginLeft: 14 } : undefined} />
      ))}
    </div>
  );
}

function Inicio() {
  const d = useDados();
  const { alterar } = useLoja();
  const plano = planoDeHoje(d);
  const planejada = plano.find((t) => !t.feita);
  const proxima = planejada ?? ordenadas(d).find((t) => !t.feita);
  const atrasadas = d.tarefas.filter((t) => atrasada(t)).length;
  const nTarefas = new Set(plano.map((t) => t.key)).size;
  const minutos = plano.reduce((s, t) => s + (t.feita ? t.chEfetivaMin ?? t.chMin : t.chMin), 0);
  const ontem = somarDias(hoje(), -1);
  const deOntem = d.tarefas.filter((t) => t.feita && t.data === ontem);
  const qOntem = deOntem.reduce((s, t) => s + (t.questoes ?? 0), 0);
  const aOntem = deOntem.reduce((s, t) => s + (t.acertos ?? 0), 0);
  const daSemana = proxima ? d.tarefas.filter((t) => t.semana === proxima.semana) : [];

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && proxima && !(e.target instanceof HTMLInputElement)) comecar(alterar, proxima);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [proxima, alterar]);

  return (
    <Shell secao="agora" noite>
      <div className="tela-agora">
        <div className="miolo">
          <span className="rotulo">
            {diaCurto(hoje())} {dataCurta(hoje())} · {plano.length ? `${nTarefas} ${nTarefas === 1 ? 'aula' : 'aulas'} · ${fmtMin(minutos)}` : 'nada planejado'}
          </span>
          {proxima ? (
            <CeliFala className="turma-agora" fala={falaDaCeli(nomeDisciplina(d, proxima), proxima.tipo === 'revisao')} detalhe={proxima.bloco ? proxima.bloco.faixa : `${proxima.sigla} · ${rotuloAula(proxima)}`} />
          ) : (
            <CeliFala className="turma-agora" humor={d.tarefas.length ? 'oba' : 'zz'} fala={d.tarefas.length ? 'Cronograma em dia!' : 'Esperando as semanas chegarem…'} />
          )}
          {proxima ? (
            <main style={{ display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1000 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <span style={{ fontSize: 20, color: 'var(--muted)' }}>
                  {planejada ? 'A próxima é' : plano.length ? 'O que você planejou para hoje está feito. Pela ordem do cronograma, a próxima é' : 'Nada planejado para hoje. Pela ordem do cronograma, a próxima é'}
                </span>
                <h1 style={{ fontSize: 64, lineHeight: 1 }}>{nomeDisciplina(d, proxima)}</h1>
                <span className="rotulo">{nomeSemana(d, proxima.semana)} · {nomeDia(d, proxima.semana, proxima.dia)} · {rotuloAula(proxima)}{proxima.tipo === 'revisao' ? ` · ${proxima.bloco ? NOME_MODO[proxima.bloco.modo].toLowerCase() : 'revisão'}` : ''} · {fmtMin(proxima.chMin)}</span>
                <p style={{ margin: 0, fontSize: 20, lineHeight: 1.45, color: 'var(--text2)', maxWidth: 760, textWrap: 'pretty' }}>{proxima.descricao}</p>
                {temDica(proxima.dica, proxima.links) && <Dica dica={proxima.dica} links={proxima.links} />}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
                <button type="button" className="btn btn-mark" onClick={() => comecar(alterar, proxima)}>
                  {estudadoMin(proxima) ? 'Continuar' : 'Começar'} <span className="tecla">ENTER</span>
                </button>
                {estudadoMin(proxima) > 0 && <span className="mono muted" style={{ fontSize: 13 }}>{fmtMin(estudadoMin(proxima))} já estudadas de {fmtMin(tarefa(d, proxima.key)?.chMin ?? proxima.chMin)}</span>}
                {!planejada && <a className="btn btn-linha" href={link('semana')}>Planejar a semana</a>}
                <a className="btn btn-texto" href={link('cronograma')}>Escolher outra aula</a>
              </div>
            </main>
          ) : (
            <main style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760 }}>
              <h1 style={{ fontSize: 56, lineHeight: 1 }}>{d.tarefas.length ? 'Cronograma em dia.' : 'O cronograma ainda está vazio.'}</h1>
              <p style={{ margin: 0, fontSize: 18, color: 'var(--text2)' }}>{d.tarefas.length ? 'Todas as aulas do cronograma foram feitas. Quando chegarem semanas novas, elas aparecem aqui sozinhas.' : 'Assim que as primeiras semanas forem montadas, a próxima aula aparece aqui.'}</p>
            </main>
          )}

          {plano.length > 0 && (
            <section aria-label="Plano do dia" className="plano-dia" style={{ ['--cols' as string]: Math.min(plano.length, 4) }}>
              {plano.slice(0, 4).map((t) => (
                <div key={chaveBloco(t)} style={{ borderTop: `3px solid ${t === proxima ? 'var(--mark)' : t.feita ? 'var(--ink)' : '#2E2C28'}`, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="rotulo">{t.hora ? `${t.hora} · ` : ''}{rotulo(t)}{t.parte ? ` (parte ${t.parte.i + 1}/${t.parte.n})` : ''} · {fmtMin(t.feita ? t.chEfetivaMin ?? t.chMin : t.chMin)}{t.trecho?.parcial ? ' · estudada' : t.feita ? ' · feita' : ''}</span>
                  <span style={{ fontSize: 15, color: t === proxima ? 'var(--ink)' : 'var(--text2)' }}>{nomeDisciplina(d, t)}</span>
                </div>
              ))}
            </section>
          )}

          <footer style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
            {proxima && <Trilho d={d} atual={proxima} />}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 32px', fontSize: 14, color: 'var(--muted)' }}>
              {proxima && <span style={{ color: 'var(--ink)' }}>Semana {proxima.semana} · {daSemana.filter((t) => t.feita).length} de {daSemana.length} aulas</span>}
              {atrasadas > 0 && <a href={link('semana')} style={{ color: 'var(--ink)' }}>{atrasadas} {atrasadas === 1 ? 'aula atrasada' : 'aulas atrasadas'} na Semana</a>}
              {deOntem.length > 0 && (
                <span>
                  Ontem: {deOntem.length} {deOntem.length === 1 ? 'aula' : 'aulas'}, {fmtMin(minutosPorDia(d).get(ontem) ?? 0)}
                  {qOntem > 0 ? `, ${pct(aOntem, qOntem)}% em ${qOntem} questões` : ''}
                </span>
              )}
            </div>
          </footer>
        </div>
      </div>
    </Shell>
  );
}

function Sessao({ t }: { t: Tarefa }) {
  const d = useDados();
  const { alterar } = useLoja();
  const [, tic] = useState(0);
  const [nota, setNota] = useState('');
  const rodando = !!d.sessao?.rodandoDesde;
  const ms = decorrido(d);
  const notasDaSemana = d.notas.filter((n) => tarefa(d, n.tarefaKey)?.semana === t.semana).length;
  const antes = estudadoMin(t);

  useEffect(() => {
    const i = window.setInterval(() => tic((x) => x + 1), 1000);
    return () => window.clearInterval(i);
  }, []);

  const alternar = () =>
    alterar(rodando ? `${rotulo(t)} pausada` : `${rotulo(t)} retomada`, (x) => {
      const s = x.sessao!;
      const agora = Date.now();
      if (s.rodandoDesde) {
        s.acumuladoMs += agora - s.rodandoDesde;
        s.trechos = [...(s.trechos ?? []), { ini: s.rodandoDesde, fim: agora }];
        s.rodandoDesde = null;
      } else s.rodandoDesde = agora;
    });

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        alternar();
      } else if (e.key === 'Enter') ir('registro/' + t.key);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const anotar = () => {
    const texto = nota.trim();
    if (!texto) return;
    alterar(`Anotação em ${rotulo(t)}`, (x) => {
      x.notas.push({ tarefaKey: t.key, texto, em: new Date().toISOString() });
    });
    setNota('');
  };

  const parar = () =>
    alterar(`${rotulo(t)}: tempo guardado, sem concluir`, (x) => {
      guardarSessao(x);
    });

  const cancelar = () => {
    if (!confirm('Descartar esta sessão? O tempo marcado não será registrado.')) return;
    alterar(`${rotulo(t)}: sessão descartada`, (x) => {
      x.sessao = null;
    });
  };

  return (
    <Shell secao="agora" noite semTopo>
      <div className="tela-agora">
        <div className="barra-topo"><i style={{ width: `${Math.min(((antes + ms / 60000) / t.chMin) * 100, 100)}%` }} /></div>
        <div className="miolo" style={{ paddingTop: 24 }}>
          <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 32px' }}>
            <span className="rotulo" style={{ color: 'var(--mark)' }}>{rotulo(t)} · {t.bloco ? NOME_MODO[t.bloco.modo] : nomeDisciplina(d, t)} · {rotuloAula(t)}{t.tipo === 'revisao' && !t.bloco ? ' · revisão' : ''}{t.feita ? ' · continuando' : ''}</span>
            <span className="rotulo" style={{ marginLeft: 'auto' }}>ESPAÇO pausar · ENTER concluir</span>
          </header>
          <Celi humor={rodando ? 'foco' : 'zz'} tamanho={160} className="turma-sessao" />
          <main style={{ display: 'flex', flexDirection: 'column', gap: 32, maxWidth: 1060 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
              <h1 style={{ fontSize: 40, lineHeight: 1.12, textWrap: 'balance' }}>{t.descricao}</h1>
              {temDica(t.dica, t.links) && <Dica dica={t.dica} links={t.links} />}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '12px 28px' }}>
              <span className="relogio grande" style={{ fontSize: 168, color: rodando ? 'var(--ink)' : '#6E6A61' }}>{fmtRelogio(ms)}</span>
              <span className="mono" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--muted)' }}>
                <span>proposta {fmtRelogio(t.chMin * 60000)}</span>
                {antes > 0 && <span>+ {fmtMin(antes)} já {t.feita ? 'registradas' : 'estudadas'} antes</span>}
                <span>{rodando ? 'contando' : 'pausado'}</span>
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button type="button" className="btn btn-mark" style={{ minWidth: 160 }} onClick={alternar}>{rodando ? 'Pausar' : 'Retomar'}</button>
              <a className="btn btn-linha" href={link('registro/' + t.key)}>{t.feita ? 'Salvar' : 'Concluir'}</a>
              {!t.feita && <button type="button" className="btn btn-linha" onClick={parar} title="O tempo fica registrado no dia e na hora em que você estudou; a tarefa continua pendente.">Parar por agora</button>}
              <button type="button" className="btn btn-texto" onClick={cancelar}>Descartar sessão</button>
            </div>
          </main>
          <section style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 1060 }}>
            <label htmlFor="nota" className="rotulo">Anotar para revisar depois</label>
            <input
              id="nota"
              className="campo campo-largo"
              placeholder="Ex.: confundi difusão facilitada com transporte ativo"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && anotar()}
            />
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>{notasDaSemana} {notasDaSemana === 1 ? 'anotação' : 'anotações'} nesta semana · Enter para salvar</span>
          </section>
        </div>
      </div>
    </Shell>
  );
}
