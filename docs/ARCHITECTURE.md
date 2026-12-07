# Arquitetura da Barbearia Dom Bernardo

O site ajuda os clientes a acompanhar a fila do dia e a decidir quando se dirigir à barbearia. Na primeira versão funcional (MVP), os pedidos chegam pelo WhatsApp, a assistente administra a lista e os clientes acompanham a espera pelo site.

## Arquitetura atual

A página inicial exibe uma simulação que roda no navegador com clientes, serviços e horários fictícios. Para instalar as dependências e abrir a página localmente, siga os comandos do projeto. [README](../README.md)

1. `npm.cmd run dev` inicia o Vite no Node.js. O Vite serve o `index.html` no computador de quem está desenvolvendo. [package.json](../frontend/package.json), [index.html](../frontend/index.html)
2. O navegador carrega `main.tsx`. Esse arquivo usa o React para montar `App` no elemento `#root` do HTML e importa a folha de estilos. [main.tsx](../frontend/src/main.tsx)
3. Quando o usuário escolhe um cenário, `App` seleciona o estado de exemplo em `scenarios.ts`. Ele contém a hora simulada, o atendimento ativo, as pausas e os clientes que aguardam. Os novos cenários informam quais clientes têm presença confirmada e podem incluir um término prorrogado. [scenarios.ts](../frontend/src/queue/scenarios.ts)
4. O `App` passa esse estado a `advanceQueue`. Ao chegar ao término vigente do trabalho em curso, a função libera o barbeiro. Uma etapa de pausa mantém o atendimento disponível para retomada. Quando o barbeiro está livre, uma retomada pronta tem prioridade, seguida do primeiro inscrito presente. O cliente que começa sai da lista de espera, e os demais conservam a ordem. [flow.ts](../frontend/src/queue/flow.ts)
5. O `App` passa o estado resultante para `forecastQueue`. O cálculo compartilha com a transição a duração dos blocos de trabalho e o horário vigente. Ele estima a espera, o início e a referência do aviso dos próximos clientes. Quando o barbeiro está livre e a fila aguarda confirmação de presença, a duração dos serviços continua disponível e os horários ficam a confirmar. [forecast.ts](../frontend/src/queue/forecast.ts)
6. O React exibe os atendimentos em curso, a próxima chamada e a tabela da fila. O CSS organiza essas informações conforme a largura da tela. [App.tsx](../frontend/src/App.tsx), [styles.css](../frontend/src/styles.css)

O relógio da simulação é a hora declarada no cenário selecionado. A transição gera um estado novo quando o atendimento muda e mantém os dados de exemplo disponíveis para voltar ao cenário. [Issue #5](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/5)

### Sessão de teste operacional

No modo de desenvolvimento, o `App` mantém uma sessão de teste em memória com `useReducer` do React. O painel envia ações de cadastro, presença, abertura, encerramento, extensão e aviso ao redutor. A mesma sessão continua disponível quando se alterna para a visão do cliente. [App.tsx](../frontend/src/App.tsx), [AssistantPanel.tsx](../frontend/src/AssistantPanel.tsx)

O módulo `session.ts` aplica as ações. Ao avançar o relógio de teste, examina cada minuto na ordem para reutilizar `advanceQueue` e recalcular a previsão. Uma extensão usa o horário de teste mais os minutos restantes. O estimador informa quando o aviso se torna devido, e o registro por atendimento evita repetição entre o relógio e o botão de antecipação. [session.ts](../frontend/src/queue/session.ts)

Os contatos fictícios e as autorizações pertencem à sessão da assistente. A visão do cliente recebe o estado da fila para consultar a posição e os horários em `QueueView`, o mesmo componente que exibe os cenários prontos. A compilação de produção inclui a visualização dos cenários. Persistência, autenticação e acompanhamento em dispositivos diferentes pertencem à etapa de integração. [QueueView.tsx](../frontend/src/QueueView.tsx), [Issue #6](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/6)

Quando se executa `npm.cmd run build`, o TypeScript verifica os tipos primeiro. Em seguida, o Vite gera os arquivos HTML, JavaScript e CSS em `frontend/dist/`. Esses arquivos podem ser servidos por uma hospedagem estática. [Configuração do TypeScript](../frontend/tsconfig.json), [Configuração do Vite](../frontend/vite.config.ts)

## Arquitetura prevista para o MVP

O mesmo frontend em React terá a página pública da fila e o painel da assistente. As duas interfaces vão acessar a fila pela API do Supabase. O Supabase Auth identificará a conta usada no painel, e o PostgreSQL armazenará a lista do dia e o andamento dos atendimentos.

```mermaid
flowchart LR
    Publica["Página pública em React"] -->|Consulta a fila| API["API do Supabase"]
    Painel["Painel da assistente em React"] -->|Faz login| Auth["Supabase Auth"]
    Painel -->|Envia alterações com a sessão| API
    API -->|Lê e grava conforme as permissões| Banco[("PostgreSQL")]
    Agenda["Verificação periódica"] --> Aviso["Função de notificação"]
    Aviso -->|Confere a fila e registra o envio| Banco
    Aviso -->|Envia a mensagem| WhatsApp["API do WhatsApp"]
```

Quando a assistente inicia a fila, confirma uma presença ou registra um encerramento antecipado ou uma extensão, o painel envia a atualização com a sessão do login. O banco aplica as permissões de gravação. A automação prevista no backend usa o horário e a presença mais recentes para encerrar e iniciar atendimentos. Na consulta seguinte, a página pública recebe o estado atualizado.

A ordem de chamada segue a lista do dia. Se o cliente da vez estiver a caminho, a assistente pode chamar o primeiro inscrito presente depois dele. Quando chega, o cliente volta a ser considerado pela ordem original entre os presentes. [Issue #2 — Regras da fila](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/2)

A verificação periódica prevista no Supabase vai usar a previsão mais recente para avisar o próximo cliente autorizado cerca de 15 minutos antes de o barbeiro ficar disponível. Se houver uma retomada antes dessa chamada, ela entra na previsão. A função registra o envio por atendimento para evitar repetições. [Issue #3 — Aviso por WhatsApp](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3), [Agendamento de funções no Supabase](https://supabase.com/docs/guides/functions/schedule-functions)

## Acesso e privacidade

| Quem acessa | Acesso previsto |
| --- | --- |
| Cliente, pela página pública | Consultar as informações de acompanhamento da fila, como posição, identificação abreviada e previsão. |
| Assistente autenticada e autorizada | Cadastrar clientes, registrar a autorização para o aviso e atualizar os atendimentos. |
| Função de notificação | Acessar os dados necessários ao envio, incluindo o telefone e a autorização registrada. |

A API pública deve devolver apenas os campos previstos para consulta. O banco aplicará as permissões de leitura e gravação, e o telefone ficará acessível à assistente e à função de notificação. Use dados fictícios nos exemplos e mantenha as credenciais de envio no backend. [Acesso a dados no Supabase](https://supabase.com/docs/guides/database/secure-data), [Regras do Git para arquivos locais](../.gitignore)

## Decisões em aberto

- Confirmar as etapas e durações dos serviços reais e quais eventos devem atualizar a previsão.
- Validar a operação do painel e os campos que a página pública poderá consultar.
- Definir como o painel informa uma extensão enviada depois do encerramento automático. O backend deverá tratar as duas ações sobre o mesmo atendimento para aplicar a transição uma única vez.

As regras do atendimento e os cenários já verificados estão registrados nas issues do projeto. [Issue #2 — Regras da fila](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/2), [Issue #4 — Simulação da fila](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/4)
