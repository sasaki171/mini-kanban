# Mini Kanban

Aplicacao fullstack desenvolvida como teste tecnico para processo seletivo, com foco em gestao de tarefas no formato Kanban. O projeto foi construido com frontend em React + TypeScript, backend em Node.js/Express e persistencia local em SQLite.

## Objetivo

Entregar uma aplicacao simples, funcional e de facil avaliacao, cobrindo os requisitos centrais do desafio:

- CRUD completo de tarefas
- organizacao em colunas Kanban
- integracao entre frontend e backend
- persistencia de dados
- testes automatizados na API
- execucao local e via Docker

## Demo Tecnica

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:3001](http://localhost:3001)
- Health check: [http://localhost:3001/health](http://localhost:3001/health)

## Arquitetura

```mermaid
flowchart LR
    UI["React + TypeScript<br/>Vite SPA"] -->|HTTP /api| API["Express + TypeScript"]
    API --> REPO["TaskRepository"]
    REPO --> DB["SQLite<br/>better-sqlite3"]
```

### Visao geral da solucao

- O frontend consome a API REST para listar, criar, editar, mover e excluir tarefas.
- O backend centraliza validacao, regras de negocio e persistencia.
- O banco SQLite e criado localmente em `server/data/tasks.db`, o que reduz setup e facilita reproducao do teste.
- A camada `TaskRepository` encapsula o acesso ao banco e isola a logica de leitura e escrita.

## Stack e justificativas

### Frontend

- React 19 + TypeScript
- Vite para ambiente de desenvolvimento rapido e build enxuto
- CSS customizado para uma interface mais polida, responsiva e sem dependencia de framework visual

### Backend

- Node.js + Express 5
- TypeScript para padronizacao de contratos e reducao de erros de integracao
- Zod para validacao de payloads

### Persistencia

- SQLite com `better-sqlite3`
- escolha adequada para um teste tecnico por ser leve, deterministico e simples de executar localmente
- schema criado automaticamente na inicializacao da aplicacao
- `journal_mode = WAL` habilitado para melhorar consistencia e comportamento de escrita/leitura

### Qualidade

- `node:test` + Supertest para cobertura de fluxos principais da API
- Docker Compose para padronizar a subida dos servicos

## Minhas escolhas tecnicas

Para este teste tecnico, eu optei por SQLite porque queria reduzir o setup de quem vai avaliar o projeto e garantir que a aplicacao pudesse ser executada localmente sem depender de configuracao externa de banco. Tambem escolhi React com TypeScript no frontend e Express com TypeScript no backend para manter a implementacao direta, tipada e facil de sustentar durante a evolucao.

Minha prioridade foi entregar uma base simples, funcional e bem organizada, com regras de negocio protegidas no servidor e uma interface limpa o suficiente para demonstrar o fluxo principal do Kanban sem adicionar complexidade desnecessaria ao desafio.

## Funcionalidades implementadas

- Criacao de tarefas com titulo e descricao
- Listagem de tarefas persistidas
- Edicao de titulo, descricao e status
- Exclusao de tarefas
- Organizacao nas colunas `A fazer`, `Em andamento` e `Concluido`
- Avanco de tarefas pelo fluxo do quadro
- Busca por titulo, descricao ou nome da coluna
- Indicadores de progresso no frontend
- Tema claro/escuro persistido no navegador
- Modal de edicao e layout responsivo

## Regras de negocio

As principais regras foram mantidas explicitamente no backend:

- toda nova tarefa e criada em `todo`, independentemente do status enviado no payload
- a transicao de status respeita o fluxo `todo -> doing -> done`
- nao e permitido concluir uma tarefa diretamente a partir de `todo`
- `startedAt` e preenchido quando a tarefa entra em andamento
- `completedAt` e preenchido quando a tarefa e concluida

Essas regras garantem consistencia mesmo que o consumidor da API mude no futuro.

## Estrutura do projeto

```text
.
|-- client/               # frontend React + Vite
|-- server/               # API Express + SQLite
|-- docker-compose.yml    # orquestracao local
|-- package.json          # scripts de conveniencia na raiz
`-- README.md
```

### Backend

```text
server/src
|-- app.ts         # configuracao da API e rotas
|-- app.test.ts    # testes de integracao da API
|-- database.ts    # repositorio e acesso ao SQLite
|-- schemas.ts     # validacao com Zod
|-- server.ts      # bootstrap do servidor HTTP
`-- types.ts       # contratos de dominio
```

### Frontend

```text
client/src
|-- App.tsx        # tela principal, estados e integracao com API
|-- App.css        # estilos da interface
|-- index.css      # estilos globais
`-- main.tsx       # bootstrap da aplicacao
```

## API REST

Base URL local:

```text
http://localhost:3001
```

### `GET /health`

Retorna o status da aplicacao.

### `GET /tasks`

Lista todas as tarefas ordenadas por prioridade visual do quadro.

Exemplo de resposta:

```json
[
  {
    "id": "uuid",
    "title": "Preparar demo",
    "description": "Montar o fluxo principal",
    "status": "todo",
    "startedAt": null,
    "completedAt": null,
    "createdAt": "2026-04-18T12:00:00.000Z",
    "updatedAt": "2026-04-18T12:00:00.000Z"
  }
]
```

### `POST /tasks`

Cria uma nova tarefa.

Exemplo de payload:

```json
{
  "title": "Preparar demo",
  "description": "Montar o fluxo principal",
  "status": "done"
}
```

Observacao tecnica:

- o campo `status` e aceito no contrato, mas novas tarefas sempre sao persistidas como `todo` por regra de negocio

### `PUT /tasks/:id`

Atualiza titulo, descricao e status de uma tarefa existente.

Exemplo de payload:

```json
{
  "title": "Preparar demo final",
  "description": "Validar fluxo com o avaliador",
  "status": "doing"
}
```

### `DELETE /tasks/:id`

Remove uma tarefa.

## Setup local

### Requisitos

- Node.js 24+

### Instalacao

```bash
npm --prefix server install
npm --prefix client install
```

### Executando em desenvolvimento

Backend:

```bash
npm --prefix server run dev
```

Frontend:

```bash
npm --prefix client run dev
```

Tambem e possivel usar os atalhos da raiz:

```bash
npm run dev:server
npm run dev:client
```

### Observacao para Windows PowerShell

Se a politica de execucao bloquear `npm`, use `npm.cmd`:

```powershell
npm.cmd run dev:server
npm.cmd run dev:client
```

## Build e testes

### Build completo

```bash
npm run build
```

### Testes automatizados

```bash
npm run test
```

Os testes atualmente cobrem:

- criacao e listagem de tarefas
- atualizacao de status
- bloqueio de transicao invalida
- validacao de campos obrigatorios

## Docker

Para executar toda a aplicacao com Docker Compose:

```bash
docker compose up --build
```

Servicos expostos:

- frontend em `http://localhost:5173`
- backend em `http://localhost:3001`

## Decisoes tecnicas relevantes

- SQLite foi escolhido no lugar de PostgreSQL para reduzir atrito de avaliacao e setup, sem comprometer o requisito de persistencia.
- A validacao com Zod evita que regras de formato fiquem dispersas entre frontend e backend.
- A regra de transicao de status foi mantida no servidor, nao apenas na interface, para proteger a consistencia dos dados.
- O frontend usa uma abordagem simples de estado local, adequada ao escopo do desafio e com baixo custo de manutencao.
- Recursos de UX como busca, resumo de progresso, tema persistido e modal de edicao foram adicionados para elevar a experiencia sem inflar a complexidade da arquitetura.

## Possiveis evolucoes

- drag and drop entre colunas
- filtros mais avancados por data e status
- autenticacao de usuarios
- paginacao ou cache para cargas maiores
- deploy automatizado em plataforma como Vercel + Render/Railway
- cobertura adicional de testes no frontend

## Repositorio

Repositorio publico para avaliacao:

[https://github.com/sasaki171/mini-kanban](https://github.com/sasaki171/mini-kanban)
