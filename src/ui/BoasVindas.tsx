import { useState } from 'react';
import { useLoja } from '../data/store';
import { Shell } from './Shell';
import { Celi } from './Turma';
import { ir, link } from './rota';

// Primeira abertura neste aparelho: ainda não se sabe quem está usando.
export function BoasVindas() {
  const { comecarComoAdmin } = useLoja();
  const [ocupado, setOcupado] = useState(false);

  const admin = async () => {
    setOcupado(true);
    try {
      if (await comecarComoAdmin()) ir('aulas');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Shell secao="agora">
      <div className="miolo" style={{ maxWidth: 880 }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16, borderBottom: '2px solid var(--ink)', paddingBottom: 28 }}>
          <span className="rotulo">Concurso · professora de biologia</span>
          <h1 className="titulo" style={{ fontSize: 'clamp(44px, 8vw, 88px)' }}>Cronograma da Mari</h1>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.5, color: 'var(--text2)', maxWidth: 620 }}>
            O admin cadastra as matérias, as aulas e monta as semanas. A Mari estuda dia a dia, registra questões e acertos, e as porcentagens sobem sozinhas.
          </p>
        </section>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0 }}>
          <section style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 14, padding: '24px 32px 24px 0' }}>
            <span className="rotulo">Sou a Mari</span>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--text2)' }}>
              Entre com o repositório, o token e a senha que o admin te passou.
            </p>
            <a className="btn btn-ink" href={link('dados')} style={{ alignSelf: 'flex-start' }}>Entrar</a>
          </section>
          <section style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 14, padding: '24px 0' }}>
            <span className="rotulo">Sou o admin</span>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--text2)' }}>
              Comece do zero neste aparelho e conecte o GitHub depois, ou conecte agora a um repositório que já tem cronograma.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-linha" disabled={ocupado} onClick={() => void admin()}>Montar do zero</button>
              <a className="btn btn-texto" href={link('dados')}>Conectar ao GitHub</a>
            </div>
          </section>
        </div>
      </div>
    </Shell>
  );
}

// A Mari está conectada, mas o admin ainda não publicou nada.
export function Esperando() {
  const { github } = useLoja();
  return (
    <Shell secao="agora">
      <div className="miolo">
        <section className="cabeca">
          <Celi humor="zz" tamanho={150} />
          <p>{github ? 'O cronograma ainda não chegou. Quando o admin publicar, ele aparece aqui sozinho.' : 'Conecte ao GitHub para receber o cronograma.'}</p>
        </section>
        <a className="btn btn-linha" href={link('dados')} style={{ alignSelf: 'flex-start' }}>Abrir Dados</a>
      </div>
    </Shell>
  );
}
