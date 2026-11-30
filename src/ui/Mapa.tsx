import { useState } from 'react';
import { useDados, useLoja } from '../data/store';
import type { EstadoAula } from '../data/logica';
import { contagemMapa, estadoAulas, fmtMin, ondeEsta, tarefa } from '../data/logica';
import { Shell } from './Shell';
import { link } from './rota';

export function nivel(e: EstadoAula | undefined): string {
  if (!e) return '';
  if (!e.questoes) return e.feita ? 'l0' : '';
  const p = e.acertos / e.questoes;
  return p >= 0.7 ? 'l3' : p >= 0.5 ? 'l2' : 'l1';
}

export function Mapa() {
  const d = useDados();
  const { papel } = useLoja();
  const [modo, setModo] = useState<'feitas' | 'ac'>('feitas');
  const { feitas, total } = contagemMapa(d);
  const est = estadoAulas(d);
  const agora = d.sessao ? tarefa(d, d.sessao.tarefaKey)?.aulaId : undefined;
  const maxAulas = Math.max(1, ...d.materias.map((x) => x.aulas.length));
  const fe = modo === 'feitas';

  return (
    <Shell secao="mapa">
      <div className="miolo">
        <section className="cabeca">
          <span className="numerao">{feitas}<small>/{total}</small></span>
          <p>{fe ? 'aulas estudadas. Cada quadrado é uma aula; tracejado, ainda fora do cronograma.' : 'As mesmas aulas, pintadas pelo acerto nas questões. Aula feita sem questões fica só com contorno.'}</p>
          <div className="grupo-seg fim" role="group" aria-label="Modo do tabuleiro">
            <button type="button" className={fe ? 'on' : ''} onClick={() => setModo('feitas')}>Estudadas</button>
            <button type="button" className={!fe ? 'on' : ''} onClick={() => setModo('ac')}>Acertos</button>
          </div>
        </section>

        {d.materias.length === 0 ? (
          <div className="vazio">{papel === 'admin' ? <>Nenhuma matéria ainda. Cadastre em <a href={link('aulas')}>Aulas</a>.</> : 'Nenhuma matéria cadastrada ainda.'}</div>
        ) : (
          <div className="tab-rolagem">
            <div className="tab">
              <div className="tab-linha tab-regua">
                <span />
                <span className="quadros" style={{ flexWrap: 'nowrap', overflow: 'hidden' }}>
                  {Array.from({ length: maxAulas }, (_, i) => (
                    <span key={i} style={{ width: 20, flex: 'none', textAlign: 'center' }}>{i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}</span>
                  ))}
                </span>
                <span className="num">FEITAS</span>
                <span className="num">HORAS</span>
              </div>
              <section className="tab-grupo">
                <h3>Matérias</h3>
                {d.materias.map((m) => {
                  const min = m.aulas.reduce((s, a) => s + (est.get(a.id)?.min ?? 0), 0);
                  return (
                    <div key={m.id} className="tab-linha">
                      <a className="nome" href={link('mapa/' + m.id)}>{m.nome}</a>
                      <span className="quadros">
                        {m.aulas.map((a, i) => {
                          const e = est.get(a.id);
                          const fora = !e?.noCronograma.length;
                          const cls = a.id === agora ? 'agora' : fe ? (e?.feita ? 'feito' : fora ? 'fora' : '') : nivel(e);
                          const rot = `${m.nome}, aula ${i + 1}: ${a.titulo}${e?.feita ? ', estudada' : ''}${fora ? ', fora do cronograma' : ` (${e!.noCronograma.map(ondeEsta).join(', ')})`}${e?.questoes ? `, ${e.acertos} de ${e.questoes} questões` : ''}`;
                          return <a key={a.id} href={link('mapa/' + m.id)} className={`q ${cls}`} aria-label={rot} title={rot} />;
                        })}
                      </span>
                      <span className="num">{m.aulas.filter((a) => est.get(a.id)?.feita).length}/{m.aulas.length}</span>
                      <span className="num prova muted">{min ? fmtMin(min) : '—'}</span>
                    </div>
                  );
                })}
              </section>
            </div>
          </div>
        )}

        <footer className="legenda">
          {fe ? (
            <>
              <span><i className="q" />pendente</span>
              <span><i className="q feito" />estudada</span>
              <span><i className="q fora" />fora do cronograma</span>
              {agora && <span><i className="q agora" />estudando agora</span>}
            </>
          ) : (
            <>
              <span><i className="q l0" />sem questões</span>
              <span><i className="q l1" />abaixo de 50%</span>
              <span><i className="q l2" />50 a 69%</span>
              <span><i className="q l3" />70% ou mais</span>
            </>
          )}
          <span className="mono muted" style={{ marginLeft: 'auto', fontSize: 12 }}>passe o mouse num quadrado para ver a aula · o nome abre a matéria</span>
        </footer>
      </div>
    </Shell>
  );
}
