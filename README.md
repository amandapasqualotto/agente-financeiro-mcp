# Assistente M — o banco no checkout da loja (MCP + Plaid Sandbox)

> **Demonstração com dados fictícios.** Nenhum dado é real, e a Plaid Sandbox não representa o Open Finance brasileiro, que em produção exige consentimento e segurança.

Projeto do desafio **"Levando o Banco para Onde o Cliente Já Está: Um Agente Financeiro com MCP"** (DIO · Bootcamp Bradesco Agentes de IA do Zero à Prática), por **Amanda Maciel Pasqualotto**.

**App publicado:** https://agente-financeiro-mcp.lovable.app

![App publicado no Lovable](docs/prints/lovable-app.png)

---

## 1. Onde o cliente já está

O cliente está no **checkout da Campo Forte Agropecuária** (loja fictícia de insumos agrícolas), com um carrinho de **R$ 1.290,00**: sementes de milho, kit de irrigação e ferramentas. É o momento da decisão financeira. Em vez de sair da loja e abrir o app do banco, ele pergunta ali mesmo ao **Assistente M**, do Banco Mata Verde (fictício).

### O que o assistente responde ali

| Pergunta de exemplo | O que ele faz | De onde vem o dado |
|---|---|---|
| "Mostre minhas contas" | Lista as 4 contas, tipo e moeda | `/accounts/get` → `name`, `type`, `subtype`, `mask` |
| "Qual é o meu saldo?" | Separa dinheiro disponível (US$ 300,00) de dívida (US$ 5.430,00) | `/accounts/get` → `balances.current`, `balances.available` |
| "Quais são minhas dívidas no cartão?" | Mostra quanto deve e o crédito disponível; "Não informado" quando falta | `/accounts/get` → contas `type = credit` |
| "Consigo pagar o carrinho à vista?" | Converte o carrinho e compara com corrente e poupança | `/accounts/get` + conversão declarada |
| "Quanto gastei com comida?" | Soma só os confirmados e mostra o pendente à parte | `/transactions/get` → `category`, `pending` |
| "Gastos dos últimos 7 dias" | Gráfico de barras por categoria no período | `/transactions/get` → `date`, `amount > 0` |
| "Extrato do cartão empresarial" | Transações filtradas por conta | `/transactions/get` → `account_id` |
| "Últimas 5 transações" | As mais recentes de todas as contas | `/transactions/get` ordenado por `date` |
| "Resuma minhas movimentações" | Entradas, gastos, transferências e pendentes | `/transactions/get` agrupado |
| "Faça um Pix" | Recusa: o assistente é somente leitura | — |

Cada resposta do app mostra de onde veio o dado (amostra local, equivalente a `/accounts/get` ou `/transactions/get`).

### O caminho de uma resposta

```
"Qual é o meu saldo?"
   │
   ▼  interpretação da pergunta: answerQuestion() em src/lib/finance.ts (regras em português, sem IA externa na Etapa 1)
intenção = saldos
   │
   ▼  "ferramenta" chamada
Etapa 1: src/data/amostra-sandbox.json  ──(equivale a)──►  Etapa 2: POST /accounts/get no host sandbox da Plaid
   │
   ▼  cálculo
disponível = corrente.available + poupança.available = 100 + 200 = US$ 300,00
dívida     = cartão.current + empresarial.current    = 410 + 5.020 = US$ 5.430,00
   │
   ▼  resposta em linguagem simples + cards + etiqueta de origem
```

**Por que o saldo do cartão aparece como dívida?** Na Plaid, o `balances.current` de uma conta `credit` é o valor em aberto, ou seja, o que o cliente deve. Por isso o assistente nunca soma cartão com dinheiro.

**Por que valor positivo é gasto?** É a convenção da Plaid: `amount > 0` é saída e `amount < 0` é entrada (salário, reembolso, juros).

---

## 2. Como configurar os servidores MCP

Usei o **Gemini CLI** no Windows 10 como cliente MCP, no lugar do Codex (a DIO aceita qualquer IA com MCP). Exemplos prontos, sem chaves:
- [`mcp/gemini-settings.example.json`](mcp/gemini-settings.example.json) — o que usei (`C:\Users\<usuário>\.gemini\settings.json`)
- [`mcp/vscode-mcp.example.json`](mcp/vscode-mcp.example.json) — VS Code + GitHub Copilot (`.vscode/mcp.json`)
- [`mcp/codex-config.example.toml`](mcp/codex-config.example.toml) — Codex, como nas aulas

![Servidores pluggy (37 ferramentas) e plaid (4 ferramentas) prontos](docs/prints/mcp-servidores.png)

### Pluggy (documentação da integração brasileira)
- Servidor HTTP, nome `pluggy`, URL `https://mcp.pluggy.ai/mcp`, sem chave.
- No Gemini CLI: `"pluggy": { "httpUrl": "https://mcp.pluggy.ai/mcp" }`. Conferido com `/mcp`: **37 ferramentas**.

### Plaid (dados fictícios do Sandbox)
1. Painel da Plaid → **Developers → Keys**: Client ID e secret de **Sandbox**.
2. Instalei o `uv` com `pip install uv` (o instalador da Astral falhou por TLS no PowerShell antigo) e achei o caminho com `where.exe uvx`.
3. Guardei as chaves como variáveis do Windows, fora de qualquer arquivo:
   ```
   setx PLAID_CLIENT_ID "..."
   setx PLAID_SECRET "..."
   ```
4. Servidor STDIO `plaid` com o caminho absoluto do `uvx`, argumentos `--python 3.12 --exclude-newer 2025-10-01 mcp-server-plaid` e `env` lendo `$PLAID_CLIENT_ID` / `$PLAID_SECRET`. Conferido com `/mcp`: **4 ferramentas** (`get_sandbox_access_token`, `get_mock_data_prompt`, `search_documentation`, `simulate_webhook`).

### O que a IA respondeu
Prompts em [`docs/prompts-ia.md`](docs/prompts-ia.md).

| Pluggy: o que é um Item (com fontes) | Plaid: `/accounts/get`, `/transactions/get` e o sinal do valor |
|---|---|
| ![Pluggy](docs/prints/gemini-pluggy-item.png) | ![Plaid docs](docs/prints/gemini-plaid-documentacao.png) |

Ferramentas da Pluggy chamadas pela IA (`query`, `search_docs`, `get_guide`):

![Chamadas das ferramentas da Pluggy](docs/prints/gemini-pluggy-ferramentas.png)

### Consultando o banco fictício
O servidor `mcp-server-plaid` não tem ferramenta para ler contas e transações, então escrevi [`scripts/consultar_sandbox.py`](scripts/consultar_sandbox.py) (só biblioteca padrão). Ele lê as chaves das variáveis de ambiente, cria um Item de teste (`ins_109508`), chama `/accounts/get` e `/transactions/get` no host sandbox, tenta de novo em `PRODUCT_NOT_READY` e imprime as tabelas. **Nunca imprime chaves nem tokens.**

```
python scripts/consultar_sandbox.py
```

Resultado real: **14 contas** e **50 transações** em 90 dias, 30 delas contando como gasto; a maior categoria é alimentação (US$ 1.548,99) e o cartão de crédito concentra US$ 6.235,50 dos gastos. Na primeira chamada veio `PRODUCT_NOT_READY` e a nova tentativa resolveu. Num Item recém-criado a Plaid entrega primeiro uns 30 dias e completa o histórico depois, então o script espera o total parar de crescer.

![14 contas, 50 transações e os três padrões de gasto](docs/prints/plaid-sandbox-resultado.png)

### Erros que enfrentei e como resolvi
| Sintoma | Solução |
|---|---|
| `irm https://astral.sh/uv/install.ps1` → "conexão subjacente fechada" | PowerShell antigo sem TLS 1.2; instalei com `pip install uv` |
| `ModuleNotFoundError: No module named 'plaid.api'` no `mcp-server-plaid` | Versão nova do `plaid-python` incompatível; rodar com `--python 3.12 --exclude-newer 2025-10-01` |
| `npm.ps1 não pode ser carregado` | Política de scripts do Windows; usar `npm.cmd` e `gemini.cmd` |
| Login com Google do Gemini CLI: "client is no longer supported" | Entrar com chave de API do Google AI Studio |
| "Usage limit reached for all Pro models" | Trocar com `/model` para um modelo Flash |
| Servidor `plaid` desconectado no Gemini CLI | Passar as variáveis no bloco `env` com `$PLAID_CLIENT_ID` |
| Copilot: "selected model is not available" | Modelo pago selecionado; troquei de cliente para o Gemini CLI |
| `uvx` não encontrado | Usar o caminho absoluto de `where.exe uvx` |
| `PRODUCT_NOT_READY` | Esperar e tentar de novo; nunca inventar dados |
| Categorias vindo vazias (salário contado como gasto) | Pedir `include_personal_finance_category: true` no `/transactions/get` |
| Só ~18 transações num Item novo | Histórico ainda chegando; o script espera o total estabilizar |

**As chaves ficam só nas variáveis de ambiente.** Este repositório tem apenas placeholders, e o `.gitignore` bloqueia `.env` e `config.toml`.

---

## 3. Especificação enviada ao Lovable e ajustes

A especificação completa, no formato OpenSpec, está em [`docs/especificacao-lovable.md`](docs/especificacao-lovable.md). Ela foi mandada primeiro no **modo chat** do Lovable, para tirar dúvidas, e depois usada para construir e publicar.

Resumo do que ela pede: tela única de chat em verde, branco e cinza, selo "Demonstração · Dados fictícios", Enter/Shift+Enter, 5 sugestões clicáveis, histórico, cards/tabelas/gráfico, somente leitura, dados da Etapa 1 locais e 12 critérios de aceite.

**Ajustes feitos depois da primeira versão** (detalhes no mesmo arquivo):
- "Gastos dos últimos 7 dias" passou a ser tratado como gasto por período, e não como "últimas transações".
- Cabeçalho e etiqueta de origem corrigidos no celular.
- O resumo agora avisa que o pagamento recebido no cartão reduz a dívida, mas não é renda.

---

## 4. Melhoria escolhida

**Valores também em reais, com a conversão declarada**, mais **gasto por categoria, período e conta**:
- Opção "Mostrar também em reais" (ou pergunte "mostrar em reais"). Cada valor aparece como `US$ 110,00 (≈ R$ 594,00)`.
- A taxa é **fixa e declarada na tela**: US$ 1 = R$ 5,40, constante `TAXA_DEMO` no código. Não é cotação real, e a moeda original continua USD.
- A pergunta do cenário ("consigo pagar o carrinho à vista?") usa essa conversão para comparar R$ 1.290,00 com o saldo em dólar.
- Perguntas com período ("últimos 7 dias", "semana") e com conta ("corrente", "poupança", "cartão empresarial") filtram as transações.

---

## Estrutura do repositório

O app publicado foi gerado pelo **Lovable** (Vite + React + TanStack Router + Tailwind) e exportado para este repositório.

```
├── src/
│   ├── routes/index.tsx           # tela do chat (Lovable)
│   ├── lib/finance.ts             # regras: saldos, dívidas, gastos, carrinho, recusa de Pix
│   ├── data/amostra-sandbox.json  # amostra local fictícia (4 contas, 16 transações)
│   └── test/finance.test.ts       # 17 testes das regras (Vitest)
├── scripts/consultar_sandbox.py   # consulta real ao Sandbox da Plaid (chaves via ambiente)
├── mcp/                           # exemplos de configuração MCP, sem chaves
│   ├── gemini-settings.example.json
│   ├── vscode-mcp.example.json
│   ├── codex-config.example.toml
│   └── mcp-servers.example.json
├── docs/
│   ├── especificacao-lovable.md   # prompt OpenSpec enviado ao Lovable
│   ├── prompts-ia.md              # prompts usados na IA com MCP
│   └── prints/                    # evidências
├── prototipo-local/               # protótipo em HTML/JS puro, feito antes do Lovable
└── .env.example                   # nomes das variáveis da Etapa 2 (vazias)
```

### Rodar e testar o app
```
npm install
npm run dev     # abre o app localmente
npm test        # roda os testes das regras
```
Os testes conferem, entre outros: US$ 300,00 disponíveis contra US$ 5.430,00 de dívida, US$ 16,33 de alimentação com o KFC pendente fora do total, carrinho de US$ 238,89, recusa de Pix e transferência, e nenhum dado inventado.

### Protótipo local
`prototipo-local/index.html` abre direto no navegador. Para regenerar: `python prototipo-local/src/build.py`. Os prints `app-*.png` são desse protótipo.

## Evidências do protótipo local

| Desktop | Celular |
|---|---|
| ![Cenário do carrinho](docs/prints/app-carrinho.png) | ![Resumo no celular](docs/prints/app-mobile.png) |

![Gastos por categoria](docs/prints/app-categorias.png)

## Próximo passo: Etapa 2

Backend com camada de serviço trocável: o usuário pergunta → o backend interpreta → chama `/accounts/get` e `/transactions/get` (paginado) só no host sandbox → calcula → o assistente explica → o front exibe. `PLAID_CLIENT_ID`, `PLAID_SECRET` e `PLAID_ACCESS_TOKEN` ficam só no cofre de segredos do servidor (nunca no navegador, no localStorage ou no chat). Sem webhook na primeira versão; quando entrar, ele só avisa (`SYNC_UPDATES_AVAILABLE`, `DEFAULT_UPDATE`…) e o sistema ainda busca os dados na API.

---

*Projeto educacional. Não é recomendação financeira.*
