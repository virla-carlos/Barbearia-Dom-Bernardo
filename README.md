# Barbearia Dom Bernardo

Projeto web da Barbearia Dom Bernardo. O objetivo é ajudar os clientes a acompanhar a fila diária e saber quando se dirigir à barbearia.

## Protótipo atual

A página institucional apresenta a barbearia, exemplos de cortes com preços, depoimentos e um esboço de formulário de contato. Ela usa HTML, CSS e Font Awesome via CDN. A fila, o painel da assistente e o banco de dados fazem parte do MVP planejado.

### Como visualizar

```sh
git clone https://github.com/virla-carlos/barbearia-dom-bernardo.git
```

Abra `BARBEARIA/projeto.html` diretamente no navegador a partir da pasta clonada. Os ícones e a imagem de fundo dependem de conexão com a internet. Use dados fictícios ao experimentar o formulário.

### Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| [`BARBEARIA/projeto.html`](BARBEARIA/projeto.html) | Página institucional |
| [`BARBEARIA/assets/`](BARBEARIA/assets/) | Estilos da página e reset de CSS |
| [`BARBEARIA/imagens/`](BARBEARIA/imagens/) | Logotipos, imagens de cortes e fotos usadas nos depoimentos |

## MVP da fila de atendimento

1. A assistente recebe os pedidos pelo WhatsApp e adiciona os clientes à lista do dia, por ordem de registro.
2. A assistente atualiza a fila quando um corte começa ou termina.
3. O cliente consulta sua posição, o horário de início do corte em andamento e a estimativa de espera.
4. A assistente avisa o próximo cliente manualmente pelo WhatsApp para ajudá-lo a chegar com cerca de 15 minutos de antecedência.

A previsão é aproximada e varia conforme a duração dos cortes e o andamento da fila.

### Tecnologias planejadas

- **React, TypeScript e Vite** para o site público e o painel da assistente.
- **Supabase** para autenticação e armazenamento da fila em PostgreSQL.

### Acesso e privacidade

A página pública permitirá consultar a fila. Somente a conta autorizada da assistente poderá cadastrar clientes e alterar atendimentos, com permissões aplicadas no banco de dados. A consulta pública deverá apresentar apenas uma identificação abreviada, a posição e as informações de atendimento necessárias para acompanhar a fila.
