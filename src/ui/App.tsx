import { useLoja } from '../data/store';
import { useRota } from './rota';
import { Agora } from './Agora';
import { Registro } from './Registro';
import { Mapa } from './Mapa';
import { Materia } from './Materia';
import { Cronograma } from './Cronograma';
import { Semana } from './Semana';
import { Analytics } from './Analytics';
import { DadosTela } from './DadosTela';
import { Montar } from './Montar';
import { Aulas } from './Aulas';
import { BoasVindas, Esperando } from './BoasVindas';
import { PedidoSenha } from './Senha';

export function App() {
  return (
    <>
      <Rotas />
      <PedidoSenha />
    </>
  );
}

function Rotas() {
  const { dados, pronto, papel } = useLoja();
  const [r0, r1] = useRota();

  if (!pronto) return <div className="tela papel" />;
  if (r0 === 'dados') return <DadosTela />;
  if (!papel) return <BoasVindas />;
  if (!dados) return papel === 'admin' ? <BoasVindas /> : <Esperando />;

  const admin = papel === 'admin';
  switch (r0) {
    case 'registro': return admin ? <Montar n={r1} /> : <Registro tarefaKey={r1} />;
    case 'mapa': return r1 ? <Materia id={r1} /> : <Mapa />;
    case 'cronograma': return <Cronograma sel={r1} />;
    case 'semana': return admin ? <Montar n={r1} /> : <Semana />;
    case 'analytics': return <Analytics />;
    case 'montar': return admin ? <Montar n={r1} /> : <Agora />;
    case 'aulas': return admin ? <Aulas id={r1} /> : <Agora />;
    default: return admin ? <Montar n={r1} /> : <Agora />;
  }
}
