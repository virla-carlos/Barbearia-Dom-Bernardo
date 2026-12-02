# Barbearia Dom Bernardo

Projeto web da Barbearia Dom Bernardo. O objetivo é ajudar os clientes a acompanhar a fila diária e saber quando se dirigir à barbearia.

## Frontend

A página inicial exibe uma simulação da fila com clientes, serviços e horários fictícios. O seletor permite alternar entre **Atendimentos simultâneos**, **Corte único** e **Fila vazia**. A tela mostra os atendimentos em curso, a espera estimada, a duração dos serviços e a hora de referência do aviso.

No cenário de atendimentos simultâneos, o corte termina às 9h55 e a retomada termina às 10h05. A próxima chamada fica prevista para 10h05, com referência do aviso às 9h50.

### Como executar localmente

Use Node.js 22.12 ou superior. A partir da raiz do repositório, execute estes comandos no PowerShell.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Abra o endereço exibido pelo Vite no terminal. Para gerar a versão de produção, execute `npm.cmd run build` dentro de `frontend/`. No macOS e no Linux, use `npm` no lugar de `npm.cmd`.

### Estrutura do frontend

| Caminho | Conteúdo |
| --- | --- |
| [`frontend/index.html`](frontend/index.html) | Ponto de entrada do site |
| [`frontend/src/`](frontend/src/) | Página React e estilos |
| [`scenarios.ts`](frontend/src/queue/scenarios.ts) | Clientes, serviços e horários de exemplo |
| [`forecast.ts`](frontend/src/queue/forecast.ts) | Cálculo da espera, da duração e da referência do aviso |
| [`frontend/package.json`](frontend/package.json) | Dependências e comandos do frontend |

Consulte o fluxo de dados da simulação e as integrações previstas no [documento de arquitetura](docs/ARCHITECTURE.md).

## MVP da fila de atendimento

1. A assistente recebe os pedidos pelo WhatsApp e adiciona os clientes à lista do dia, por ordem de registro.
2. A assistente atualiza a fila quando o atendimento começa, entra em pausa, é retomado ou termina.
3. O cliente consulta sua posição, a estimativa de espera e a duração prevista dos serviços.
4. O aviso automático pelo WhatsApp está planejado para cerca de 15 minutos antes da disponibilidade estimada do barbeiro para chamar o próximo cliente. O cálculo considera as retomadas previstas antes dessa chamada. [Issue #3](https://github.com/virla-carlos/Barbearia-Dom-Bernardo/issues/3)

A previsão é aproximada e acompanha o andamento da fila. Ela serve como referência para o cliente decidir quando sair.

### Tecnologias

- **React, TypeScript e Vite** compõem a base do frontend.
- **Supabase** será usado para autenticação e armazenamento da fila em PostgreSQL.

### Acesso e privacidade

A página pública permitirá consultar as informações necessárias para acompanhar a fila. O banco reservará o cadastro e as alterações à conta autorizada da assistente. O telefone cadastrado para o aviso ficará restrito ao painel e ao serviço de envio.
