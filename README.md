# Cronograma da Mari

App de estudos para o concurso de professora de biologia. Mesma cara e quase os mesmos recursos do ATRFB, com dois papéis:

- **Admin** cadastra as matérias e as aulas (com duração esperada) e monta as semanas: Semana 1, 2…, cada uma com Dia 1, Dia 2… e as aulas de cada dia.
- **Mari** estuda: Agora (cronômetro), Semana (plano no calendário), Cronograma, Mapa, Analytics. As porcentagens sobem sozinhas conforme ela registra.

Cada aparelho é de um papel só (escolhido na primeira abertura ou ao conectar).

## Dados

Tudo fica num repositório **privado** do GitHub, sem servidor nem banco:

| Arquivo | Quem escreve | O quê |
| --- | --- | --- |
| `cronograma.json` | admin | matérias, aulas, semanas e dias |
| `progresso.json` | Mari | o que ela estudou: tempos, questões, acertos, plano da semana, agenda, anotações |
| `acesso.json` | os dois | verificadores das senhas (PBKDF2), nunca a senha |

Cada salvamento é um commit, então dá para ver e restaurar versões em **Dados**. O progresso dela é guardado pelo id de cada aula colocada no cronograma: o admin pode reordenar, mover ou renomear sem apagar o que ela já fez.

## Como começar

1. Crie um repositório privado vazio (ex.: `mari-dados`) e um token *fine-grained* só para ele com **Contents: Read and write**.
2. No seu aparelho: **Sou o admin › Conectar ao GitHub** (ou "Montar do zero" e conectar depois em Dados). Escolha uma senha de admin.
3. Em **Dados › Senha da Mari**, crie a senha dela.
4. Cadastre as matérias em **Aulas** (dá para colar várias aulas de uma vez: `Título; 50`) e monte as semanas em **Montar**.
5. No aparelho dela: **Sou a Mari › Entrar** com o mesmo repositório, o mesmo token e a senha dela.

## Desenvolvimento

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # gera dist/ para o GitHub Pages (.github/workflows/pages.yml)
```
