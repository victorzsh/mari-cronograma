import type { ReactNode } from 'react';
import { normalizar } from '../data/model';

// Turma das células: personagens de biologia que acompanham a Mari.
// São só enfeite (aria-hidden); as cores vêm do tema (.il em styles.css).

export type Humor = 'oi' | 'foco' | 'oba' | 'zz';

function Svg({ w, h, vb, className, children }: { w: number; h: number; vb: string; className?: string; children: ReactNode }) {
  return (
    <svg className={`il ${className ?? ''}`} viewBox={vb} width={w} height={h} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function Olhos({ x1, x2, y, r = 6 }: { x1: number; x2: number; y: number; r?: number }) {
  return (
    <>
      <circle className="k" cx={x1} cy={y} r={r} />
      <circle className="k" cx={x2} cy={y} r={r} />
      <circle className="w" cx={x1 + 2} cy={y - 2} r={r * 0.33} />
      <circle className="w" cx={x2 + 2} cy={y - 2} r={r * 0.33} />
    </>
  );
}

const Bochechas = ({ x1, x2, y }: { x1: number; x2: number; y: number }) => (
  <>
    <ellipse className="bochecha" cx={x1} cy={y} rx={7} ry={4.5} />
    <ellipse className="bochecha" cx={x2} cy={y} rx={7} ry={4.5} />
  </>
);

function Bracos({ humor }: { humor: Humor }) {
  if (humor === 'oba')
    return (
      <>
        <path className="lg" d="M-62 -30 L-96 -86" /><circle className="m" cx={-98} cy={-90} r={8} />
        <path className="lg" d="M62 -30 L96 -86" /><circle className="m" cx={98} cy={-90} r={8} />
      </>
    );
  const esquerdo = <><path className="lg" d="M-70 22 C-86 30 -96 40 -100 52" /><circle className="m" cx={-101} cy={55} r={7} /></>;
  if (humor === 'oi')
    return <>{esquerdo}<path className="lg" d="M66 -24 C86 -40 98 -58 104 -78" /><circle className="m" cx={105} cy={-82} r={8} /></>;
  return <>{esquerdo}<path className="lg" d="M70 22 C86 30 96 40 100 52" /><circle className="m" cx={101} cy={55} r={7} /></>;
}

function Rosto({ humor }: { humor: Humor }) {
  if (humor === 'zz')
    return (
      <>
        <path className="kl" d="M-30 -18 q8 6 16 0 M2 -18 q8 6 16 0" />
        <path className="kl" d="M-14 8 q6 3 12 0" />
        <text className="zz" x={70} y={-60}>z z z</text>
      </>
    );
  if (humor === 'foco')
    return (
      <>
        <path className="kl" d="M-30 -24 h14 M2 -24 h14" />
        <Olhos x1={-23} x2={9} y={-14} r={5} />
        <path className="kl" d="M-14 10 h14" />
      </>
    );
  return (
    <>
      <Olhos x1={-22} x2={10} y={-18} />
      <path className="kl" d={humor === 'oba' ? 'M-24 4 Q-6 30 12 4 Z' : 'M-20 6 Q-6 22 8 6'} />
    </>
  );
}

// Celi, a célula: corpo amarelo, núcleo, uma mitocôndria e ribossomos.
function CeliG({ humor }: { humor: Humor }) {
  return (
    <>
      <Bracos humor={humor} />
      <path className="m" d="M0 -80 C46 -82 83 -46 80 0 C78 48 42 82 0 80 C-46 79 -82 44 -80 0 C-79 -46 -44 -78 0 -80 Z" />
      <circle className="nucleo" cx={34} cy={30} r={22} />
      <circle className="k" cx={38} cy={27} r={6} />
      <g transform="rotate(-30 -40 42)">
        <ellipse className="organela" cx={-40} cy={42} rx={12} ry={6} />
        <path className="kl" d="M-49 46 l4 -6 l4 6 l4 -6 l4 6" />
      </g>
      {[[-52, 6], [-44, 16], [6, 56], [52, -36], [-20, 60]].map(([x, y]) => <circle key={`${x}${y}`} className="k" cx={x} cy={y} r={2} />)}
      <Rosto humor={humor} />
      <Bochechas x1={-38} x2={26} y={2} />
    </>
  );
}

export function Celi({ humor = 'oi', tamanho = 200, className }: { humor?: Humor; tamanho?: number; className?: string }) {
  return (
    <Svg w={tamanho} h={tamanho} vb="-115 -110 230 230" className={className}>
      <CeliG humor={humor} />
    </Svg>
  );
}

// Mito, a mitocôndria: a energia (horas estudadas).
export function Mito({ tamanho = 200, className }: { tamanho?: number; className?: string }) {
  return (
    <Svg w={tamanho} h={tamanho * 0.62} vb="-100 -90 220 136" className={className}>
      <path className="lg" d="M-60 -6 C-80 -26 -86 -46 -78 -64" /><circle className="m" cx={-77} cy={-68} r={9} />
      <path className="lg" d="M60 -14 C82 -30 88 -50 80 -68" /><circle className="m" cx={79} cy={-72} r={9} />
      <ellipse className="m" cx={0} cy={0} rx={70} ry={40} transform="rotate(-8)" />
      <path className="kl" transform="rotate(-8)" d="M-46 22 Q-40 4 -32 22 Q-24 40 -16 22 Q-8 4 0 24 Q8 42 16 22 Q24 4 32 22 Q40 38 46 18" />
      <Olhos x1={-18} x2={14} y={-14} r={5.5} />
      <path className="kl" d="M-12 2 Q-2 12 8 2" />
      <Bochechas x1={-32} x2={28} y={-4} />
      <path className="raio" d="M96 -40 l-14 22 h10 l-6 20 l18 -26 h-10 l6 -16 Z" />
    </Svg>
  );
}

// Dena, o DNA.
export function Dena({ tamanho = 120, className }: { tamanho?: number; className?: string }) {
  let s1 = '', s2 = '';
  const degraus: ReactNode[] = [];
  for (let i = 0; i <= 160; i += 4) {
    const a = Math.round(18 * Math.sin(i / 22) * 10) / 10;
    s1 += `${i ? ' L' : 'M'}${a} ${i}`;
    s2 += `${i ? ' L' : 'M'}${-a} ${i}`;
    if (i % 16 === 8) degraus.push(<path key={i} className={i % 32 === 8 ? 'lm' : 'l'} d={`M${a} ${i} L${-a} ${i}`} />);
  }
  return (
    <Svg w={tamanho * 0.45} h={tamanho} vb="-27 -46 54 210" className={className}>
      {degraus}
      <path className="lg" d={s1} />
      <path className="lg" d={s2} />
      <circle className="m" cx={0} cy={-22} r={22} />
      <Olhos x1={-8} x2={8} y={-26} r={4.5} />
      <path className="kl" d="M-6 -14 Q0 -9 6 -14" />
    </Svg>
  );
}

// Clori, o cloroplasto.
export function Clori({ tamanho = 180, className }: { tamanho?: number; className?: string }) {
  return (
    <Svg w={tamanho} h={tamanho * 0.5} vb="-95 -45 190 95" className={className}>
      <path className="lg" d="M-62 6 C-80 10 -88 22 -90 34" />
      <path className="lg" d="M62 6 C80 10 88 22 90 34" />
      <ellipse className="clori" cx={0} cy={0} rx={64} ry={36} />
      {[-38, -14, 10, 34].map((gx, i) => [0, 1, 2].map((k) => <ellipse key={`${gx}${k}`} className="grana" cx={gx} cy={(i % 2 ? 8 : 12) + k * 6 - 6} rx={9} ry={3} />))}
      <Olhos x1={-12} x2={12} y={-14} r={5} />
      <path className="kl" d="M-7 -3 Q0 4 7 -3" />
    </Svg>
  );
}

// O que a Celi diz no Agora, pela matéria da próxima aula.
const FALAS: [string, string][] = [
  ['CITOLOGIA', 'Hoje é dia de conhecer a minha casa!'],
  ['BIOQUIMICA', 'Química da vida, vem!'],
  ['GENETICA', 'Hora de cruzar umas ervilhas!'],
  ['EVOLUC', 'Darwin ficaria orgulhoso!'],
  ['ECOLOGIA', 'Tudo está conectado. Bora!'],
  ['FISIOLOGIA', 'Hoje tem corpo humano na roda!'],
  ['BOTANICA', 'Fotossíntese nos espera!'],
  ['ZOOLOGIA', 'Bichos à vista!'],
  ['DIDATICA', 'Hoje a aula é sobre dar aula!'],
  ['LEGISLA', 'Lei seca, mas cai na prova!'],
  ['BNCC', 'Lei seca, mas cai na prova!'],
];
export function falaDaCeli(materia: string, revisao: boolean): string {
  if (revisao) return 'Revisão hoje: agora fixa de vez!';
  const n = normalizar(materia).replace(/ /g, '');
  return FALAS.find(([k]) => n.includes(k))?.[1] ?? 'Bora, Mari! Você consegue.';
}

// Celi com balão de fala (Agora).
export function CeliFala({ humor = 'oi', fala, detalhe, className }: { humor?: Humor; fala: string; detalhe?: string; className?: string }) {
  return (
    <div className={`celi-fala ${className ?? ''}`} aria-hidden="true">
      <div className="balao">
        <span>{fala}</span>
        {detalhe && <small>{detalhe}</small>}
      </div>
      <Celi humor={humor} tamanho={180} />
    </div>
  );
}
