# Barbearia Dom Bernardo

Projeto web da Barbearia Dom Bernardo. O objetivo é ajudar os clientes a acompanhar a fila diária e saber quando se dirigir à barbearia.

## Frontend

A página inicial exibe uma simulação da fila com clientes, serviços e horários fictícios. Ao escolher um cenário, a tela aplica a transição correspondente à hora simulada e mostra quem está em atendimento, a fila restante e as previsões disponíveis.

| Cenário | O que conferir |
| --- | --- |
| Atendimentos simultâneos | O corte termina às 9h55, a retomada termina às 10h05 e o aviso tem referência às 9h50. |
| Corte único | A previsão de término do corte em curso determina a próxima chamada. |
| Fila vazia | O barbeiro está disponível e a fila está vazia. |
| Início automático | Às 9h55, Bruno termina e Diego inicia. Carla segue inscrita à frente de Elisa, com presença pendente. |
| Aguardando presença | Às 9h55, o barbeiro fica disponível e os clientes continuam na lista. Os horários ficam a confirmar até haver um cliente presente. |
| Atendimento prorrogado | Às 9h55, Bruno continua em atendimento com término previsto para 10h10. |

O início automático usa o horário vigente de término e a presença registrada no cenário. [Issue #5](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/5)

### Como executar localmente

Use Node.js 22.12 ou superior. A partir da raiz do repositório, execute estes comandos no PowerShell.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Abra o endereço exibido pelo Vite no terminal. Para gerar a versão de produção, execute `npm.cmd run build` dentro de `frontend/`. No macOS e no Linux, use `npm` no lugar de `npm.cmd`.

### Testar o painel da assistente

No servidor de desenvolvimento, abra **Painel da assistente**. A sessão começa às **9h00** com a fila fechada e dados em memória. Use somente nomes e telefones fictícios.

1. Cadastre dois clientes, escolha os serviços e registre quem autorizou o aviso. Confirme a presença de quem já chegou e clique em **Iniciar fila**.
2. Use o relógio de teste para avançar minutos. Você pode encerrar o corte em andamento ou informar quantos minutos faltam para estender o prazo. O início do próximo atendimento respeita a ordem dos inscritos presentes e as retomadas disponíveis.
3. Confira o destinatário em **Avisos simulados**. O botão **Antecipar aviso** registra o mesmo tipo de aviso que o relógio acionaria na janela de 15 minutos. O histórico permite conferir o horário e evitar repetição.
4. Abra **Visão do cliente** para consultar o resultado das alterações na mesma sessão. **Cenários** abre os exemplos prontos da fila. Recarregar a página reinicia a sessão operacional.

O painel de teste está disponível com `npm.cmd run dev`. Os avisos ficam no histórico da sessão, e a compilação de produção exibe os cenários prontos. [Issue #6](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/6)

### Estrutura do frontend

| Caminho | Conteúdo |
| --- | --- |
| [`frontend/index.html`](frontend/index.html) | Ponto de entrada do site |
| [`frontend/src/`](frontend/src/) | Página React e estilos |
| [`AssistantPanel.tsx`](frontend/src/AssistantPanel.tsx) | Cadastro, controle de presença, relógio e ações de teste |
| [`QueueView.tsx`](frontend/src/QueueView.tsx) | Consulta da fila usada pelos cenários e pela visão do cliente |
| [`session.ts`](frontend/src/queue/session.ts) | Estado da sessão, ações operacionais e registro dos avisos simulados |
| [`scenarios.ts`](frontend/src/queue/scenarios.ts) | Clientes, serviços e horários de exemplo |
| [`flow.ts`](frontend/src/queue/flow.ts) | Transição entre atendimentos pela hora simulada, pela disponibilidade e pela presença |
| [`forecast.ts`](frontend/src/queue/forecast.ts) | Cálculo da espera, da duração e da referência do aviso |
| [`frontend/package.json`](frontend/package.json) | Dependências e comandos do frontend |

Consulte o fluxo de dados da simulação e as integrações previstas no [documento de arquitetura](docs/ARCHITECTURE.md).

## MVP da fila de atendimento

1. A assistente recebe os pedidos pelo WhatsApp e adiciona os clientes à lista do dia, por ordem de registro.
2. A assistente inicia a fila, confirma presenças e pode antecipar o encerramento ou estender um atendimento. A automação prevista encerra o atendimento no horário vigente e inicia o próximo inscrito elegível com presença confirmada, considerando pausas e retomadas.
3. O cliente consulta sua posição, a estimativa de espera e a duração prevista dos serviços.
4. O aviso automático pelo WhatsApp está planejado para cerca de 15 minutos antes da disponibilidade estimada do barbeiro para chamar o próximo cliente. O cálculo considera as retomadas previstas antes dessa chamada. [Issue #3](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3)

A previsão é aproximada e acompanha o andamento da fila. Ela serve como referência para o cliente decidir quando sair.

### Tecnologias

- **React, TypeScript e Vite** compõem a base do frontend.
- **Supabase** será usado para autenticação e armazenamento da fila em PostgreSQL.

### Acesso e privacidade

A página pública permitirá consultar as informações necessárias para acompanhar a fila. O banco reservará o cadastro e as alterações à conta autorizada da assistente. O telefone cadastrado para o aviso ficará restrito ao painel e ao serviço de envio.
