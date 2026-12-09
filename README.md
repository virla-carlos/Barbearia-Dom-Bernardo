# Barbearia Dom Bernardo

Projeto web da Barbearia Dom Bernardo. O objetivo é ajudar os clientes a acompanhar a fila diária e saber quando se dirigir à barbearia.

## Frontend

O ambiente local de testes tem duas telas, **Painel da assistente** e **Visão do cliente**. Elas compartilham a mesma sessão e usam o horário real do computador, exibido no fuso de São Paulo. [Issue #7](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/7)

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

Com o Vite em execução, abra **Painel da assistente**. A sessão começa com a fila fechada. Use somente nomes e telefones fictícios.

1. Cadastre dois clientes, selecione os serviços e registre quem autorizou o aviso. Confirme a presença de quem já chegou e clique em **Iniciar fila**.
2. Abra **Visão do cliente** para ver o cronômetro regressivo, a barra de progresso e a previsão da próxima chamada. Se o serviço tiver pausa, ambas as estimativas do atendimento em curso consideram a conclusão após a retomada. Uma extensão pode aumentar o tempo restante e fazer a barra recuar.
3. Volte ao painel para informar quantos minutos ainda faltam em **Estender atendimento** ou usar **Encerrar atendimento** se o corte já terminou. Quando o prazo expira com a sessão aberta, a fila libera o barbeiro e inicia uma retomada disponível ou o primeiro inscrito presente.
4. Confira o histórico de **Avisos simulados**. O relógio registra o aviso devido cerca de 15 minutos antes da próxima chamada prevista. **Antecipar aviso** registra o aviso antes desse prazo, uma vez por atendimento autorizado.

Para demonstrar a troca rapidamente, use **Encerrar atendimento** com outro cliente presente. Para observar a transição automática, deixe a sessão aberta até o prazo do atendimento em curso.

Os cadastros e avisos de teste ficam em memória na aba. Recarregar a página reinicia a sessão. O envio de WhatsApp e o acompanhamento em outros dispositivos dependem da integração com o backend. A compilação de produção exibe a visão do cliente em estado inicial, enquanto o painel operacional fica disponível no servidor de desenvolvimento.

### Estrutura do frontend

| Caminho | Conteúdo |
| --- | --- |
| [`frontend/index.html`](frontend/index.html) | Ponto de entrada do site |
| [`frontend/src/`](frontend/src/) | Página React e estilos |
| [`App.tsx`](frontend/src/App.tsx) | Cabeçalho, navegação, relógio real e sessão compartilhada entre as telas de teste |
| [`AssistantPanel.tsx`](frontend/src/AssistantPanel.tsx) | Cadastro, presença e controles de atendimento |
| [`QueueView.tsx`](frontend/src/QueueView.tsx) | Cartões do atendimento, cronômetro, progresso estimado e tabela da fila |
| [`styles.css`](frontend/src/styles.css) | Tema preto e dourado e apresentação responsiva |
| [`session.ts`](frontend/src/queue/session.ts) | Estado da sessão, sincronização com o relógio, ações e avisos simulados |
| [`scenarios.ts`](frontend/src/queue/scenarios.ts) | Catálogo de serviços de teste e dados de exemplo |
| [`flow.ts`](frontend/src/queue/flow.ts) | Transição entre atendimentos pela disponibilidade e pela presença |
| [`forecast.ts`](frontend/src/queue/forecast.ts) | Previsões de início, término e aviso |
| [`frontend/package.json`](frontend/package.json) | Dependências e comandos do frontend |

Consulte o fluxo de dados e as integrações previstas. [Documento de arquitetura](docs/ARCHITECTURE.md)

## MVP da fila de atendimento

1. A assistente recebe os pedidos pelo WhatsApp e adiciona os clientes à lista do dia, por ordem de registro.
2. A assistente inicia a fila, confirma presenças e pode antecipar o encerramento ou estender um atendimento. No teste local, o relógio libera o barbeiro no horário vigente. Uma retomada pronta tem prioridade, seguida do primeiro inscrito presente.
3. O cliente consulta a posição, a estimativa de espera, a duração dos serviços e o tempo restante do atendimento em andamento.
4. A integração de WhatsApp está planejada para confirmar a entrada na fila com um link de consulta e enviar o aviso de proximidade cerca de 15 minutos antes da próxima chamada estimada. O cálculo considera as retomadas previstas. [Issue #3](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3)

A previsão é aproximada e acompanha o andamento da fila. Ela serve como referência para o cliente decidir quando sair.

### Tecnologias

- **React, TypeScript e Vite** compõem a base do frontend.
- **Supabase** será usado para autenticação e armazenamento da fila em PostgreSQL.

### Acesso e privacidade

A página pública permitirá consultar as informações necessárias para acompanhar a fila. O banco reservará o cadastro e as alterações à conta autorizada da assistente. O telefone cadastrado para o aviso ficará restrito ao painel e ao serviço de envio.
