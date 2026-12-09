# Arquitetura da Barbearia Dom Bernardo

O site ajuda os clientes a acompanhar a fila do dia e a decidir quando se dirigir à barbearia. Na primeira versão funcional (MVP), os pedidos chegam pelo WhatsApp, a assistente administra a lista e os clientes acompanham a espera pelo site.

## Arquitetura atual

A fila de teste roda no navegador com clientes fictícios e horários reais. O painel da assistente e a visão do cliente são as duas telas dessa sessão. Para abrir o ambiente local, siga os comandos do projeto. [README](../README.md)

1. `npm.cmd run dev` inicia o Vite no Node.js. O Vite serve o `index.html` no computador de quem está desenvolvendo. [package.json](../frontend/package.json), [index.html](../frontend/index.html)
2. O navegador carrega `main.tsx`. Esse arquivo usa o React para montar `App` no elemento `#root` do HTML e importa a folha de estilos. [main.tsx](../frontend/src/main.tsx)
3. `App` organiza o cabeçalho e seleciona a tela de teste no modo de desenvolvimento. `OperationalTest` mantém a sessão compartilhada em memória com `useReducer`. A cada segundo, ao voltar à página e ao operar o painel, o relógio do navegador fornece a hora real. [App.tsx](../frontend/src/App.tsx), [AssistantPanel.tsx](../frontend/src/AssistantPanel.tsx)
4. `session.ts` aplica as ações da assistente e sincroniza os prazos com o relógio. Se a aba atrasar a atualização, a sessão processa os vencimentos entre a última atualização e a hora atual. Uma extensão usa a hora da ação somada aos minutos restantes. O aviso simulado respeita a autorização e tem um registro por atendimento. [session.ts](../frontend/src/queue/session.ts)
5. `advanceQueue` libera o barbeiro quando o trabalho em curso atinge o término vigente. Se houver uma pausa, o atendimento fica disponível para retomada no momento previsto. Uma retomada pronta tem prioridade, seguida do primeiro inscrito presente. Os demais mantêm a ordem na lista. [flow.ts](../frontend/src/queue/flow.ts)
6. `forecastQueue` calcula as previsões de espera, início, aviso e conclusão do atendimento em curso. `QueueView` obtém o tempo restante pela diferença entre a previsão de conclusão e a hora atual. A barra usa a proporção entre o tempo decorrido e a duração estimada. O mesmo componente exibe a próxima chamada e os dados de espera, serviços e duração na tabela. [forecast.ts](../frontend/src/queue/forecast.ts), [QueueView.tsx](../frontend/src/QueueView.tsx)

A folha de estilos define as cores e adapta o cabeçalho, os cartões e a tabela à largura da tela. A barra de progresso faz parte da visualização e acompanha as revisões na previsão do atendimento. [styles.css](../frontend/src/styles.css), [Issue #8](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/8)

Os horários da sessão usam minutos com fração desde a época Unix. Isso permite somar diretamente a duração dos serviços e atualizar a contagem a cada segundo, inclusive ao cruzar a meia-noite. As telas formatam os horários no fuso de São Paulo. [Issue #7](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/7)

Os dados de contato fictícios ficam no estado que abastece o painel. A visão do cliente recebe apenas a fila e seu estado de abertura. A compilação de produção exibe essa visão em estado inicial. A operação com clientes reais depende de autenticação, persistência, sincronização entre dispositivos e execução dos prazos no backend. [App.tsx](../frontend/src/App.tsx), [session.ts](../frontend/src/queue/session.ts)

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
