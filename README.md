# Barbearia Dom Bernardo

Projeto web da Barbearia Dom Bernardo. O objetivo é ajudar os clientes a acompanhar a fila diária e saber quando se dirigir à barbearia.

## Frontend

A página inicial apresenta a Barbearia Dom Bernardo e informa que a consulta digital da fila está em preparação.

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
| [`frontend/package.json`](frontend/package.json) | Dependências e comandos do frontend |

## MVP da fila de atendimento

1. A assistente recebe os pedidos pelo WhatsApp e adiciona os clientes à lista do dia, por ordem de registro.
2. A assistente atualiza a fila quando um corte começa ou termina.
3. O cliente consulta sua posição, o horário de início do corte em andamento e a estimativa de espera.
4. A assistente avisa o próximo cliente manualmente pelo WhatsApp para ajudá-lo a chegar com cerca de 15 minutos de antecedência.

A previsão é aproximada e varia conforme a duração dos cortes e o andamento da fila.

### Tecnologias

- **React, TypeScript e Vite** compõem a base do frontend.
- **Supabase** será usado para autenticação e armazenamento da fila em PostgreSQL.

### Acesso e privacidade

A página pública permitirá consultar a fila. Somente a conta autorizada da assistente poderá cadastrar clientes e alterar atendimentos, com permissões aplicadas no banco de dados. A consulta pública deverá apresentar apenas uma identificação abreviada, a posição e as informações de atendimento necessárias para acompanhar a fila.
