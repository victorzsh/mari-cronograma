// Dois arquivos no GitHub:
// - cronograma.json: o que estudar. Só o admin altera (matérias, aulas, semanas e dias).
// - progresso.json: o que ela estudou. Só a aluna altera (tempos, questões, plano da semana).
// Na tela, os dois viram um Dados só (ver montar.ts), com as tarefas na ordem do cronograma.

export interface AulaCad {
  id: string;
  titulo: string;
  min: number; // duração esperada
  dica?: string; // dicas do admin, com formatação simples (ver ui/Dica.tsx)
  links?: LinkAula[];
}

export interface LinkAula {
  titulo: string;
  url: string;
}

export interface Materia {
  id: string;
  nome: string;
  sigla: string; // 2 a 4 letras, aparece nos quadrinhos
  aulas: AulaCad[];
}

export type Tipo = 'teoria' | 'revisao';

// Revisão (padrão), só questões, ou revisão + questões.
export type ModoBloco = 'rev' | 'q' | 'rq';

// Uma aula colocada num dia do cronograma. A mesma aula pode aparecer de novo como revisão.
// Uma revisão pode ser um bloco: vale para várias aulas (aulaIds), que podem estar em dias
// diferentes, com tempo de questões, links e dica próprios. Revisões antigas, sem aulaIds,
// valem só para aulaId e duram o tempo da aula.
export interface Item {
  id: string;
  aulaId: string; // num bloco, a primeira aula de aulaIds
  tipo?: Tipo; // padrão: teoria
  min?: number | null; // outra duração só neste dia (padrão: a da aula); num bloco, o tempo de revisão
  aulaIds?: string[];
  modo?: ModoBloco;
  titulo?: string;
  qMin?: number | null; // tempo de questões, somado a min
  qMeta?: number | null; // quantas questões fazer
  dica?: string;
  links?: LinkAula[];
}

export interface DiaCron {
  id: string;
  nome?: string; // opcional, ex.: "Genética pesada"
  itens: Item[];
}

export interface SemanaCron {
  id: string;
  nome?: string;
  dias: DiaCron[];
}

export interface Cronograma {
  versao: 1;
  atualizadoEm: string;
  materias: Materia[];
  semanas: SemanaCron[];
  metaDiaMin?: number; // meta de estudo por dia do cronograma, para o admin montar (padrão: 120)
}

// Um trecho de estudo real: dia, hora de início (null = não sei) e minutos.
export interface Estudo {
  dia: string;
  hora: string | null;
  min: number;
}

// Um pedaço de uma tarefa dividida: continua no próximo horário livre.
export interface Parte {
  dia: string;
  hora: string;
  min: number;
}

// Horários de estudo de um dia da semana, ex.: [{ inicio: '08:00', fim: '11:00' }].
export interface Intervalo {
  inicio: string;
  fim: string;
}

export interface Sessao {
  tarefaKey: string;
  acumuladoMs: number;
  rodandoDesde: number | null;
  trechos?: { ini: number; fim: number }[]; // cada vez que o cronômetro rodou (ms)
}

export interface Nota {
  tarefaKey: string;
  texto: string;
  em: string;
}

// O que ela registrou de uma tarefa (um item do cronograma).
export interface Registro {
  feita: boolean;
  data: string | null; // AAAA-MM-DD
  chEfetivaMin: number | null;
  questoes: number | null;
  acertos: number | null;
  plano?: string | null; // dia em que ela colocou a tarefa na Semana
  hora?: string | null;
  partes?: Parte[] | null;
  estudos?: Estudo[] | null;
}

export interface Progresso {
  versao: 1;
  atualizadoEm: string;
  itens: Record<string, Registro>; // chave = id do item no cronograma
  agenda?: Intervalo[][]; // 7 dias, 0 = segunda
  folgas?: string[];
  sessao: Sessao | null;
  notas: Nota[];
}

// Uma tarefa como as telas enxergam: o item do cronograma com o registro dela.
export interface Tarefa extends Registro {
  key: string; // id do item
  semana: number; // 1, 2, 3…
  dia: number; // 1, 2, 3… dentro da semana
  pos: number; // 1, 2, 3… dentro do dia
  ordem: number; // posição no cronograma inteiro
  materiaId: string;
  aulaId: string;
  aulaN: number; // número da aula na matéria
  disciplina: string; // nome da matéria
  sigla: string;
  descricao: string; // título da aula
  tipo: Tipo;
  chMin: number; // duração esperada
  dica?: string;
  links?: LinkAula[];
  aulaIds: string[]; // as aulas que esta tarefa cobre (teoria: só aulaId)
  bloco?: BlocoTarefa; // revisão em bloco
}

export interface AulaDoBloco {
  aulaId: string;
  sigla: string;
  n: number;
  titulo: string;
  materia: string;
}

export interface BlocoTarefa {
  modo: ModoBloco;
  faixa: string; // "NI 01–05 · HM 01"
  aulas: AulaDoBloco[];
  revMin: number;
  qMin: number;
  qMeta: number | null;
}

export interface Dados {
  versao: 1;
  atualizadoEm: string;
  materias: Materia[];
  semanas: SemanaCron[];
  tarefas: Tarefa[];
  agenda?: Intervalo[][];
  folgas?: string[];
  sessao: Sessao | null;
  notas: Nota[];
}

export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

export function novoId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
