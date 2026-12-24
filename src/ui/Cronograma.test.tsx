import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { cronogramaVazio, montar, progressoVazio } from '../data/montar';
import { Cronograma } from './Cronograma';

vi.mock('../data/store', () => ({
  useLoja: () => ({ papel: 'admin' }),
  useDados: () => dados,
}));

const dados = montar({
  ...cronogramaVazio(),
  materias: [{ id: 'ni', nome: 'Informática', sigla: 'NI', aulas: [{ id: 'a1', titulo: 'Windows', min: 40 }] }],
  semanas: [{ id: 's1', dias: [{ id: 'd1', itens: [
    { id: 't1', aulaId: 'a1' },
    {
      id: 'b1', tipo: 'revisao', aulaId: 'a1', aulaIds: ['a1'], modo: 'q', qMin: 60,
      dica: 'Revise os **atalhos**.', links: [{ titulo: 'Caderno', url: 'example.com/questoes' }],
    },
  ] }] }],
}, progressoVazio());

it.each(['lista', 'quadros'])('mostra a dica e o link ao selecionar uma revisão em %s', (vista) => {
  localStorage.setItem('mari:vista-cronograma', vista);
  const tela = document.createElement('div');
  const root = createRoot(tela);
  try {
    flushSync(() => root.render(<Cronograma />));
    const [aula, revisao] = tela.querySelectorAll<HTMLButtonElement>(vista === 'lista' ? '.l-row' : 'button.tile');
    flushSync(() => revisao.click());
    const detalhe = tela.querySelector('[aria-label="Tarefa selecionada"]')!;
    expect(detalhe.querySelector('strong')?.textContent).toBe('atalhos');
    expect(detalhe.querySelector('a[href="https://example.com/questoes"]')?.textContent).toBe('Caderno');

    flushSync(() => aula.click());
    expect(tela.textContent).not.toContain('atalhos');
    expect(tela.textContent).not.toContain('Caderno');
  } finally {
    root.unmount();
    localStorage.removeItem('mari:vista-cronograma');
  }
});
