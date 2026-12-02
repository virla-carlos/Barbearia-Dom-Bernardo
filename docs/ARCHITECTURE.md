# Arquitetura da Barbearia Dom Bernardo

O site ajuda os clientes a acompanhar a fila do dia e a decidir quando se dirigir à barbearia. Na primeira versão funcional (MVP), os pedidos chegam pelo WhatsApp, a assistente administra a lista e os clientes acompanham a espera pelo site.

## Arquitetura atual

A página inicial apresenta a barbearia e informa que a consulta da fila está em preparação. O texto mostrado no navegador vem do próprio código React. Para instalar as dependências e abrir a página localmente, siga os comandos do projeto. [README](../README.md)

1. `npm.cmd run dev` inicia o Vite no Node.js. O Vite serve o `index.html` no computador de quem está desenvolvendo. [package.json](../frontend/package.json), [index.html](../frontend/index.html)
2. O navegador carrega `main.tsx`. Esse arquivo usa o React para montar `App` no elemento `#root` do HTML e importa a folha de estilos. [main.tsx](../frontend/src/main.tsx)
3. `App` define o conteúdo da página e `styles.css` define a aparência em telas de diferentes tamanhos. [App.tsx](../frontend/src/App.tsx), [styles.css](../frontend/src/styles.css)

Quando se executa `npm.cmd run build`, o TypeScript verifica os tipos primeiro. Em seguida, o Vite gera os arquivos HTML, JavaScript e CSS em `frontend/dist/`. Esses arquivos podem ser servidos por uma hospedagem estática. [Configuração do TypeScript](../frontend/tsconfig.json), [Configuração do Vite](../frontend/vite.config.ts)

## Arquitetura prevista para o MVP

O mesmo frontend em React terá a página pública da fila e o painel da assistente. As duas interfaces vão acessar a fila pela API do Supabase. O Supabase Auth identificará a conta usada no painel, e o PostgreSQL armazenará a lista do dia e os horários de início e fim dos cortes.

```mermaid
flowchart LR
    Publica["Página pública em React"] -->|Consulta a fila| API["API do Supabase"]
    Painel["Painel da assistente em React"] -->|Faz login| Auth["Supabase Auth"]
    Painel -->|Envia alterações com a sessão| API
    API -->|Lê e grava conforme as permissões| Banco[("PostgreSQL")]
```

Quando um corte começa, a assistente registra o início no painel. O painel envia a atualização com a sessão do login, e o banco grava o horário se a conta tiver permissão. Na consulta seguinte, a página pública recebe o estado atualizado da fila. A assistente continua avisando o próximo cliente manualmente pelo WhatsApp.

## Acesso e privacidade

| Quem acessa | Acesso previsto |
| --- | --- |
| Cliente, pela página pública | Consultar a posição na fila, a identificação abreviada, o início do corte em andamento e a estimativa de espera. |
| Assistente autenticada e autorizada | Cadastrar clientes por ordem de registro e atualizar os atendimentos. |

A resposta da API para a página pública deve trazer apenas os campos necessários à consulta. O banco aplicará as permissões de leitura e gravação para cada tipo de acesso. Use dados fictícios nos exemplos e mantenha credenciais administrativas fora do repositório público. [Acesso a dados no Supabase](https://supabase.com/docs/guides/database/secure-data), [Regras do Git para arquivos locais](../.gitignore)

## Decisões em aberto

- Definir o que acontece quando o barbeiro fica livre e o cliente avisado ainda está a caminho.
- Definir a duração de referência dos cortes e quando recalcular a previsão de espera.

As decisões e os critérios de validação estão registrados na issue de planejamento. [Issue #2 — Definir as regras da fila de atendimento](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/2)
