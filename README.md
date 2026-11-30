# ClickStore — Plataforma de Produtos Digitais

A ClickStore é uma aplicação full stack para demonstrar a compra de produtos digitais. O checkout permite selecionar um item do catálogo, escolher de 1 a 99 unidades, revisar o total, preencher dados fictícios e registrar um pedido no PostgreSQL.

A equipe avaliadora autorizou por e-mail o uso do **Stripe em modo de teste** para esta entrega. A ClickStore cria a sessão no servidor e apresenta o Payment Element na etapa de pagamento.

## Pagamentos em modo de teste

A ClickStore incorpora o Stripe Payment Element. O servidor cria a sessão com o total em centavos registrado no pedido e guarda o identificador no PostgreSQL. O Stripe renderiza os campos e recebe os dados do cartão diretamente. A aprovação exige uma sessão de teste vinculada ao pedido, com valor e moeda correspondentes e confirmação de pagamento pelo Stripe.

O formulário incorporado foi validado manualmente de ponta a ponta em modo de teste, com três unidades do Kit de templates digitais por R$ 1,50 no catálogo usado na demonstração. A etapa 5 exibiu **Pagamento aprovado em modo de teste**, e a revisão do PostgreSQL confirmou o pedido como `APROVADO`, vinculado a uma sessão de teste.

## Tecnologias

- Node.js, TypeScript e Express para o servidor e a API.
- EJS, Bootstrap e JavaScript para o checkout responsivo.
- PostgreSQL e Prisma para persistência e migrações.
- Zod para validação e normalização dos dados do pedido.
- Vitest e Supertest para os testes da API.

## Executar localmente

### 1. Instalar os pré-requisitos

Instale o Node.js 24 com npm e o PostgreSQL 18. Essas foram as versões usadas para validar o projeto localmente. Confirme que o serviço PostgreSQL está rodando. O DBeaver é opcional e pode ser usado para administrar o banco.

Na raiz da aplicação, instale as dependências:

```powershell
npm.cmd ci
```

### 2. Criar o banco e configurar o ambiente

Conecte-se ao PostgreSQL pelo DBeaver ou pelo `psql`, usando uma conta com permissão para criar bancos. Execute uma vez:

```sql
CREATE DATABASE clickstore;
```

Se o banco já existir, use-o. Na raiz da aplicação, crie o arquivo `.env` a partir do exemplo se ele ainda não existir:

```powershell
if (!(Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
```

Edite `.env` com o usuário e a senha do seu PostgreSQL. A conta usada na conexão precisa ter permissão para acessar o banco e aplicar as migrações no schema `public`.

```dotenv
PORT=3000
DATABASE_URL="postgresql://usuario:senha@127.0.0.1:5432/clickstore"
```

Codifique caracteres reservados na senha da URL. Por exemplo, escreva `%40` para representar `@`. O arquivo `.env` é ignorado pelo Git. Use o `.env.example` para compartilhar somente a estrutura da configuração.

Para usar o checkout em modo de teste, defina `APP_URL=http://localhost:3000`, `STRIPE_SECRET_KEY` e `STRIPE_PUBLISHABLE_KEY` de um sandbox autorizado. Ajuste a origem se mudar a porta. As chaves podem ficar em branco para executar a loja e testar a criação de pedidos.

### 3. Gerar o cliente, aplicar as migrações e popular o catálogo

```powershell
npm.cmd run db:gerar
npm.cmd run db:migrar
npm.cmd run db:popular
```

As migrações criam as tabelas `Produto`, `Pedido` e `Pagamento`. O seed adiciona o Guia de estudos em PDF e o Kit de templates digitais. Pode ser executado novamente, pois ignora produtos com o mesmo slug. No DBeaver, atualize a conexão `clickstore` e abra **Schemas → public → Tables** para visualizar as tabelas.

### 4. Iniciar a aplicação

```powershell
npm.cmd run dev
```

Abra a [ClickStore](http://localhost:3000/). Escolha um produto e use, por exemplo, `Pessoa Teste` e `teste@example.com`. Com o Stripe de teste configurado, use **Finalizar pagamento** na etapa 4. O resultado aparece na etapa 5.

Para executar a versão compilada, use `npm.cmd run build` e depois `npm.cmd start`.

## API

| Método e caminho | Comportamento |
|---|---|
| `GET /health` | Verifica se o servidor HTTP está respondendo. |
| `GET /api/produtos` | Lista os produtos ativos. |
| `GET /api/produtos/:slug` | Consulta um produto ativo pelo slug. |
| `POST /api/pedidos` | Aceita `slugProduto`, `nomeCliente`, `emailCliente` e `quantidade` (inteiro de 1 a 99, padrão 1). Calcula o total pelo preço do banco e retorna o pedido e a chave de consulta. |
| `GET /api/pedidos/:id` | Retorna os dados públicos do pedido mediante a chave enviada em `Authorization: Bearer <chave>`. |
| `POST /api/pedidos/:id/pagamento` | Cria ou reutiliza uma sessão Stripe de teste usando o total salvo no pedido. Exige a chave do pedido. |
| `GET /api/pedidos/:id/pagamento` | Consulta o estado do pagamento associado ao pedido. Exige a mesma chave. |

O servidor grava o total em centavos e armazena somente o hash da chave de consulta. A resposta da consulta omite nome e e-mail do cliente.

## Testes

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
```

Para incluir os testes de integração, crie um banco PostgreSQL separado para testes, por exemplo, `clickstore_teste`. No PowerShell, defina `DATABASE_URL_TESTE` com a URL desse banco. Aplique as migrações nele com `DATABASE_URL` apontando temporariamente para o mesmo destino:

```powershell
$urlAnterior = $env:DATABASE_URL
try {
    $env:DATABASE_URL = $env:DATABASE_URL_TESTE
    npm.cmd run db:migrar
    if ($LASTEXITCODE -eq 0) {
        npm.cmd test
    }
} finally {
    $env:DATABASE_URL = $urlAnterior
}
```

Sem `DATABASE_URL_TESTE`, o Vitest executa os testes HTTP que dispensam banco e pula os de integração. Os testes de integração criam e removem os próprios dados.

## Uso de inteligência artificial

As imagens ilustrativas dos produtos do catálogo foram geradas com o ImageGen.

O Codex foi utilizado como ferramenta de apoio técnico durante o desenvolvimento, tendo como principais contribuições o auxílio na estruturação do projeto,na integração com o Stripe e na elaboração dos testes automatizados.

De forma complementar, a ferramenta auxiliou no esclarecimento de dúvidas, na revisão de código, na inclusão de comentários e na elaboração da documentação técnica do projeto.

As contribuições da IA foram revisadas e validadas durante o desenvolvimento por meio de testes funcionais, verificações de tipagem e compilação do projeto.

O uso da inteligência artificial teve como objetivo otimizar a produtividade, auxiliar na resolução de problemas e contribuir para a qualidade do código.
