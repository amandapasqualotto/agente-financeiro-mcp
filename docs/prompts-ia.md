# Prompts usados na IA com MCP (Gemini CLI)

Antes, confira com `/mcp` que `pluggy` e `plaid` aparecem como Ready.

## 1. Pluggy: o que é um Item
```
Usando apenas o servidor MCP pluggy, explique em português simples o que é um Item na Pluggy, como ele se relaciona com contas e transações, e cite as páginas da documentação que usou como fonte.
```
Ferramentas chamadas: `query`, `search_docs`, `get_guide`.

## 2. Plaid: endpoints e convenção de sinal
```
Usando a ferramenta search_documentation do servidor plaid, explique em português o que fazem os endpoints /accounts/get e /transactions/get, e por que na Plaid um valor positivo de transação significa saída.
```

## 3. Plaid: consultar o banco fictício
O `mcp-server-plaid` tem só 4 ferramentas (`get_sandbox_access_token`, `get_mock_data_prompt`, `search_documentation`, `simulate_webhook`) e nenhuma lê contas ou transações. Por isso a consulta é feita pelo script `scripts/consultar_sandbox.py`:
```
python scripts/consultar_sandbox.py
```
Ele cria o Item de teste, lê contas, saldos e transações dos últimos 90 dias e imprime três padrões de gasto (por categoria, por conta e as 5 maiores saídas). Valor positivo é saída; pendentes, transferências e pagamento de fatura ficam fora dos totais.

## 4. Gerar a especificação para o Lovable
```
Com base no que vimos, escreva uma especificação no formato OpenSpec para um web app de chat (Etapa 1, dados locais, sem credenciais) em que o cliente da loja fictícia Campo Forte Agropecuária pergunta ao Assistente M sobre contas, saldos e gastos no checkout. Inclua identidade visual, requisitos, regras de dados e critérios de aceite.
```
O resultado final enviado está em `especificacao-lovable.md`.

## Dica: modelo
No plano gratuito da chave de API, os modelos Pro esgotam rápido. Use `/model` e escolha um modelo Flash.
