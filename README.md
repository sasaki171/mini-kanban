# Mini Kanban

Aplicacao fullstack para gestao de tarefas em formato Kanban, com frontend em React + TypeScript, backend em Express + TypeScript e persistencia em SQLite.

## Stack escolhida

- React + TypeScript no frontend para uma UI rapida de evoluir, com tipagem forte e boa manutencao
- Node.js + Express no backend para uma API simples, clara e facil de avaliar
- SQLite para persistencia local sem depender de infraestrutura externa
- Supertest + `node:test` para validar os fluxos principais da API
- Docker Compose para subir cliente e servidor com menos setup manual

## Funcionalidades

- Criar, listar, editar e excluir tarefas
- Organizar tarefas em `A fazer`, `Em andamento` e `Concluido`
- Mover tarefas entre colunas pela interface
- Persistencia em banco SQLite em `server/data/tasks.db`
- Busca por titulo, descricao ou coluna
- Modal de edicao, indicadores de progresso e layout responsivo
- Tema claro/escuro com preferencia salva no navegador

## Estrutura

```text
.
|-- client/   # React + Vite
|-- server/   # Express + SQLite
|-- docker-compose.yml
`-- README.md
```

## Como rodar localmente

### Requisitos

- Node.js 24+

### 1. Instalar dependencias

```bash
npm --prefix server install
npm --prefix client install
```

### 2. Subir o backend

```bash
npm --prefix server run dev
```

API disponivel em [http://localhost:3001](http://localhost:3001)

### 3. Subir o frontend

Em outro terminal:

```bash
npm --prefix client run dev
```

Aplicacao disponivel em [http://localhost:5173](http://localhost:5173)

## Scripts uteis

Na raiz do projeto:

```bash
npm run dev:server
npm run dev:client
npm run build
npm run test
```

## Testes

Os testes automatizados cobrem os principais fluxos da API:

- criacao e listagem de tarefas
- atualizacao de status
- validacao de transicao invalida no fluxo
- validacao de campos obrigatorios

Para executar:

```bash
npm run test
```

## Docker

Para subir a aplicacao com Docker Compose:

```bash
docker compose up --build
```

Isso inicia:

- frontend em [http://localhost:5173](http://localhost:5173)
- backend em [http://localhost:3001](http://localhost:3001)

## API

### `GET /tasks`

Lista todas as tarefas.

### `POST /tasks`

Cria uma tarefa.

```json
{
  "title": "Preparar demo",
  "description": "Montar o fluxo principal",
  "status": "todo"
}
```

Observacao: a API sempre cria novas tarefas em `todo`, mesmo que outro status seja enviado no payload.

### `PUT /tasks/:id`

Atualiza titulo, descricao e status.

### `DELETE /tasks/:id`

Remove uma tarefa.

## Publicacao no GitHub

Para publicar o projeto em um repositorio:

1. Crie um repositorio vazio no GitHub
2. Adicione o remoto com `git remote add origin <url>`
3. Faca o commit inicial
4. Envie com `git push -u origin main`

Se voce quiser, eu posso fazer a parte local tambem: ajustar o Git neste workspace, preparar o commit e te deixar com o repositorio pronto para push.
