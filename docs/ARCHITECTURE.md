# Arquitetura da Barbearia Dom Bernardo

O site ajuda os clientes a acompanhar a fila do dia e a decidir quando se dirigir à barbearia. Na primeira versão funcional (MVP), os pedidos chegam pelo WhatsApp, a assistente administra a lista e os clientes acompanham a espera pelo site.

## Arquitetura atual

O Node.js executa o Vite, que serve o `index.html` e carrega `main.tsx`. O React monta `App` no navegador. O TypeScript verifica os tipos antes da compilação, e o Vite entrega os arquivos estáticos em `frontend/dist/`. [package.json](../frontend/package.json), [main.tsx](../frontend/src/main.tsx)

Em desenvolvimento sem Supabase, `OperationalTest` usa `useReducer` para compartilhar uma sessão em memória entre as duas telas. O relógio do navegador processa os prazos enquanto a sessão está aberta. Ao configurar o Supabase, `App` disponibiliza as rotas `/painel` e `/fila` ligadas ao backend. [App.tsx](../frontend/src/App.tsx), [README](../README.md)

```mermaid
flowchart LR
    Publica["Página pública em React"] -->|Consulta campos públicos| API["Consulta read_public_queue"]
    Painel["Painel da assistente em React"] -->|Faz login| Auth["Supabase Auth"]
    Painel -->|Envia ações e versão da fila| Operacao["Função atualizar-fila"]
    Agenda["Supabase Cron"] -->|Solicita atualização periódica| Operacao
    API -->|Lê a visão pública| Banco[("PostgreSQL")]
    Operacao -->|Verifica a conta e grava a fila| Banco
```

### Ciclo da fila e relógio

1. **Aguardando abertura.** A assistente abre a fila manualmente. O cadastro passa a ser aceito quando a entrada está aberta.
2. **Entrada aberta.** A assistente cadastra os clientes e confirma a chegada. O primeiro inscrito presente inicia quando o barbeiro estiver disponível.
3. **Entrada encerrada.** O cadastro fica bloqueado. Os clientes inscritos seguem na fila, e as previsões, a confirmação de presença e os avisos simulados continuam funcionando.
4. **Fila do dia encerrada.** A assistente encerra manualmente quando não houver clientes na espera, em atendimento ou em pausa. Se a fila estiver vazia, ela também pode encerrar o dia diretamente da entrada aberta. O término do último corte apenas habilita o fechamento.

O painel só envia o comando de encerramento definitivo após a confirmação da assistente. A confirmação está associada à fila em exibição, e o servidor confere o estado e a versão antes de gravar. Após o encerramento, o painel usa o horário gravado para exibir a data e a hora do fechamento. A próxima abertura fica disponível no dia seguinte à abertura da fila encerrada, no fuso de São Paulo, inclusive quando o fechamento acontece depois da meia-noite.

`session.ts` implementa essas transições e é reutilizado pela função `atualizar-fila`. `advanceQueue` libera a cadeira no prazo vigente, prioriza uma retomada pronta e depois chama o primeiro inscrito presente. `forecastQueue` calcula previsões de início, espera e conclusão. `QueueView` usa a previsão de conclusão para renderizar o cronômetro e a barra de progresso. [session.ts](../frontend/src/queue/session.ts), [flow.ts](../frontend/src/queue/flow.ts), [forecast.ts](../frontend/src/queue/forecast.ts)

Com a conexão ao Supabase, o painel envia a ação e a versão que estava em tela. A função confere a conta autorizada, lê o relógio do PostgreSQL e grava o estado completo e os campos da consulta pública na mesma operação. A gravação só aceita a versão esperada. Se outra ação alterar a fila primeiro, o painel recebe o estado atualizado para reconferir a operação. Uma fila em andamento mantém a data de abertura no fuso de São Paulo, inclusive após a meia-noite. [Função da fila](../supabase/functions/atualizar-fila/index.ts), [Migração da fila diária](../supabase/migrations/20261209000100_fila_diaria_e_acesso.sql)

As duas telas consultam a fila a cada 10 segundos. Entre as consultas, a tela do cliente usa a hora recebida do servidor e o tempo decorrido no navegador para exibir o cronômetro. O agendamento descrito no README chama a função a cada minuto durante atendimentos e pausas, inclusive com o painel fechado. [App.tsx](../frontend/src/App.tsx), [Agendamento no README](../README.md#homologar-com-supabase)

A ordem de chamada segue a lista do dia. Se o cliente da vez estiver a caminho, a assistente pode chamar o primeiro inscrito presente depois dele. Quando chega, o cliente volta a ser considerado pela ordem original entre os presentes. [Issue #2 — Regras da fila](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/2)

### Notificações previstas

A função já registra os avisos simulados de proximidade, incluindo durante o período de entrada encerrada. O envio real pelo WhatsApp terá dois eventos, a confirmação de um cadastro aceito e o aviso cerca de 15 minutos antes da próxima chamada. A integração vai usar o número de teste da Meta na homologação. [Issue #3 — Aviso por WhatsApp](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3)

## Acesso e privacidade

| Quem acessa | Acesso |
| --- | --- |
| Cliente, pela página pública | Consultar uma visão reduzida com posição, identificação abreviada, serviços e previsões. |
| Assistente autenticada e autorizada | Operar a fila do dia e consultar telefone e autorização dos clientes. |
| Função da fila | Aplicar as transições e gravar as operações autorizadas no banco. |

Os dados privados ficam em `app_private`. A função consulta o vínculo da conta com `queue_operators` usando a sessão da assistente. A rotina Cron usa seu próprio segredo. O frontend recebe a URL e a chave publicável. [Acesso a dados no Supabase](https://supabase.com/docs/guides/database/secure-data), [Regras do Git para arquivos locais](../.gitignore)

## Decisões em aberto

- Confirmar as etapas e durações dos serviços reais e quais eventos devem atualizar a previsão.
- Validar a operação do painel e os campos que a página pública poderá consultar.
- Validar o tratamento de desistências e não comparecimentos antes de habilitar o encerramento com esses casos pendentes.

As regras do atendimento e os cenários já verificados estão registrados nas issues do projeto. [Issue #2 — Regras da fila](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/2), [Issue #4 — Simulação da fila](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/4)
