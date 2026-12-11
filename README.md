# Barbearia Dom Bernardo

Projeto web da Barbearia Dom Bernardo. O objetivo é ajudar os clientes a acompanhar a fila diária e saber quando se dirigir à barbearia.

## Frontend

Sem configuração do Supabase, o ambiente de desenvolvimento oferece **Painel da assistente** e **Visão do cliente**. As duas telas compartilham uma sessão em memória e usam o horário do computador, exibido no fuso de São Paulo. Com o Supabase configurado, `/painel` exige login e `/fila` consulta a fila persistida. [Issue #9](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/9)

A barra de navegação fica no cabeçalho. Na visão do cliente, o tema preto e dourado destaca o cronômetro, o progresso estimado e a próxima chamada. A fila reúne posição, cliente e serviços, horário previsto, espera e duração. Em telas pequenas, os cartões e as informações da fila se reorganizam na vertical. [Issue #8](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/8)

### Como executar localmente

Use Node.js 22.12 ou superior. A partir da raiz do repositório, execute estes comandos no PowerShell.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Abra o endereço exibido pelo Vite no terminal. Para gerar a versão de produção, execute `npm.cmd run build` dentro de `frontend/`. No macOS e no Linux, use `npm` no lugar de `npm.cmd`.

### Testar a operação da fila

Com o Vite em execução, abra **Painel da assistente**. Use nomes e telefones fictícios nas verificações.

1. Clique em **Iniciar fila** e cadastre dois clientes com seus serviços e a autorização para avisos. Confirme a presença do primeiro para iniciar o atendimento.
2. Selecione **Encerrar entrada na fila**. Confira que o cadastro ficou indisponível e que ainda é possível confirmar a presença do próximo cliente.
3. Abra **Visão do cliente** para ver o estado da entrada, o cronômetro e a próxima chamada. Uma extensão pode aumentar o tempo restante e fazer a barra recuar. Uma retomada pronta precede o próximo inscrito presente.
4. Confira os **Avisos simulados** no painel. O aviso de proximidade acompanha a previsão da próxima chamada, incluindo após o fechamento da entrada. **Antecipar aviso** usa o mesmo registro do aviso automático.
5. Depois que os atendimentos e as pausas terminarem e a lista estiver vazia, clique em **Encerrar fila do dia**. Com a entrada já encerrada, o painel indica **Pronta para encerrar**. Se a fila estiver vazia enquanto a entrada está aberta, o encerramento do dia pode ser feito diretamente. Selecione **Cancelar** para continuar a operação ou **Confirmar encerramento** para fechar a fila do dia.
6. Após confirmar, confira a data e o horário gravados para o encerramento e a primeira data em que uma nova fila poderá ser iniciada. Na homologação, recarregue o painel para conferir os mesmos dados salvos no Supabase.

Para demonstrar a troca rapidamente, use **Encerrar atendimento** com outro cliente presente. No modo local, a página precisa permanecer aberta para aplicar os prazos, e uma recarga reinicia a sessão.

### Homologar com Supabase

1. Em um projeto de teste do Supabase, aplique a migração em `supabase/migrations/`. Crie a conta da assistente no Auth e associe o ID dela à operação da fila pelo SQL Editor. Mantenha o cadastro público de contas desabilitado também nas configurações do projeto hospedado.

   ```sql
   insert into app_private.queue_operators (user_id)
   values ('UUID_DO_USUARIO_DO_AUTH')
   on conflict do nothing;
   ```

2. Implante a função `atualizar-fila` pelo Supabase CLI, a partir da raiz do projeto. Copie `frontend/.env.example` para `frontend/.env.local` e preencha a URL e a chave publicável do Supabase. As chaves secretas ficam na função.

3. Para processar os prazos com o painel fechado, habilite Cron e `pg_net`. Configure `QUEUE_CLOCK_SECRET` nas variáveis da função. No Vault, adicione `barbearia_fila_relogio` com o mesmo segredo e `barbearia_supabase_url` com a URL do projeto, sem barra final. O agendamento consulta apenas filas com atendimento ou pausa em andamento.

   ```sql
   select cron.schedule('barbearia-atualizar-fila', '* * * * *', $job$
     select net.http_post(
       url := project.decrypted_secret || '/functions/v1/atualizar-fila',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'x-queue-clock-secret', token.decrypted_secret
       ),
       body := '{"kind":"tick"}'::jsonb
     )
     from vault.decrypted_secrets as project
     cross join vault.decrypted_secrets as token
     where project.name = 'barbearia_supabase_url'
       and token.name = 'barbearia_fila_relogio'
       and exists (
         select 1
         from app_private.queue_days as queue_day
         where queue_day.state ->> 'status' in ('open', 'intake-closed')
           and (
             queue_day.state #> '{snapshot,active}' <> 'null'::jsonb
             or jsonb_array_length(queue_day.state #> '{snapshot,paused}') > 0
           )
       );
   $job$);
   ```

4. Rode o Vite novamente e abra `/painel` para entrar. Em outra aba ou dispositivo, abra `/fila` e acompanhe a atualização. A consulta pública verifica a fila a cada 10 segundos, e o cronômetro usa o horário recebido do servidor entre as consultas. Em hospedagem estática, configure as rotas do frontend para servir o `index.html`.

Os avisos desta etapa são simulados. O teste de recebimento pelo WhatsApp será feito com o número de teste da Meta. [Agendar funções no Supabase](https://supabase.com/docs/guides/functions/schedule-functions), [Issue #3](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3)

### Estrutura do frontend

| Caminho | Conteúdo |
| --- | --- |
| [`frontend/index.html`](frontend/index.html) | Ponto de entrada do site |
| [`frontend/src/`](frontend/src/) | Página React e estilos |
| [`App.tsx`](frontend/src/App.tsx) | Navegação, sessão de teste e atualização das telas integradas |
| [`AssistantLogin.tsx`](frontend/src/AssistantLogin.tsx) | Login da assistente |
| [`AssistantPanel.tsx`](frontend/src/AssistantPanel.tsx) | Cadastro, presença e controles de atendimento e fechamento |
| [`QueueView.tsx`](frontend/src/QueueView.tsx) | Cartões do atendimento, cronômetro, progresso estimado e tabela da fila |
| [`styles.css`](frontend/src/styles.css) | Tema preto e dourado e apresentação responsiva |
| [`session.ts`](frontend/src/queue/session.ts) | Estados da fila, transições, avisos simulados e dados de consulta pública |
| [`api.ts`](frontend/src/queue/api.ts) | Leitura pública e comandos do painel no Supabase |
| [`scenarios.ts`](frontend/src/queue/scenarios.ts) | Catálogo de serviços de teste e dados de exemplo |
| [`flow.ts`](frontend/src/queue/flow.ts) | Transição entre atendimentos pela disponibilidade e pela presença |
| [`forecast.ts`](frontend/src/queue/forecast.ts) | Previsões de início, término e aviso |
| [`frontend/package.json`](frontend/package.json) | Dependências e comandos do frontend |

Consulte o fluxo de dados e as integrações previstas. [Documento de arquitetura](docs/ARCHITECTURE.md)

## MVP da fila de atendimento

1. A assistente recebe os pedidos pelo WhatsApp e adiciona os clientes à lista do dia, por ordem de registro.
2. A assistente inicia a fila, confirma presenças e pode antecipar o encerramento ou estender um atendimento. Ela fecha manualmente a entrada no horário em que parar de aceitar inscrições. Depois de resolver os atendimentos pendentes, também encerra a fila do dia manualmente.
3. O cliente consulta a posição, a estimativa de espera, a duração dos serviços e o tempo restante do atendimento em andamento.
4. A integração de WhatsApp está planejada para confirmar a entrada na fila com um link de consulta e enviar o aviso de proximidade cerca de 15 minutos antes da próxima chamada estimada. O cálculo considera as retomadas previstas. [Issue #3](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3)

A previsão é aproximada e acompanha o andamento da fila. Ela serve como referência para o cliente decidir quando sair.

### Tecnologias

- **React, TypeScript e Vite** compõem a base do frontend.
- **Supabase** fornece a autenticação, o PostgreSQL e a função que processa as operações da fila.

### Acesso e privacidade

A página pública consulta posição, identificação abreviada, serviços e previsões. O banco guarda os telefones e as autorizações junto aos dados privados do painel. A função exige uma conta autorizada para as operações da assistente.
