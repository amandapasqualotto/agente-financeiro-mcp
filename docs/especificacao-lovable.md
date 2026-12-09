# Especificação enviada ao Lovable (formato OpenSpec)

> Cole o bloco abaixo no Lovable **primeiro no modo Chat** (para ele tirar dúvidas e propor o plano). Só depois mude para o modo de construção e publique.

---

```markdown
# Proposta: Assistente M — chat financeiro no checkout da Campo Forte

## Por quê
O cliente da Campo Forte Agropecuária (loja fictícia) decide a forma de pagamento no checkout.
Em vez de sair da loja e abrir o app do banco, ele pergunta ali mesmo ao "Assistente M",
do Banco Mata Verde (fictício), sobre contas, saldos e gastos. Projeto educacional de
IA + MCP + APIs financeiras. Autora: Amanda Maciel Pasqualotto.

## O que muda
- Criar um web app de uma tela, focado na conversa (não é landing page).
- Etapa 1 apenas: dados locais de amostra, sem backend e sem credenciais.

## Identidade
- Português do Brasil, tom simples e amigável de banco digital.
- Verde profundo (#0B5D3B), branco e cinza-claro. Monograma "M".
- Cabeçalho mostra o contexto: "Checkout · Campo Forte Agropecuária · Carrinho: 3 itens · R$ 1.290,00".
- Selo sempre visível: "Demonstração · Dados fictícios".
- Responsivo (desktop e celular); no celular o histórico vira menu lateral.

## Requisitos
### Requisito: Chat
- Campo de mensagem fixo no rodapé + botão Enviar.
- Enter envia; Shift+Enter quebra linha.
- Estados de carregamento ("consultando /accounts/get…"), erro e vazio.
- Histórico de conversas na lateral e botão "Nova conversa".
- Respostas podem ter cards, tabelas e gráfico de barras simples.

### Requisito: Saudação e sugestões
- Saudação inicial + 5 sugestões clicáveis que enviam a pergunta de verdade:
  "Mostre minhas contas", "Quanto gastei com comida?", "Resuma minhas movimentações",
  "Consigo pagar o carrinho à vista?", "Quais são minhas dívidas no cartão?".

### Requisito: Funções (somente leitura)
- Listar contas, tipos e moedas.
- Saldo atual e disponível; separar dinheiro, dívidas e crédito disponível.
- Transações por período ("últimos 7 dias") e por conta; as 5 mais recentes.
- Gastos por categoria (gráfico de barras).
- Cenário da loja: comparar o carrinho (R$ 1.290,00) com o dinheiro disponível.
- Responder só com os dados existentes; se não houver dado, dizer que não tem.
- Cada resposta mostra a origem: "amostra local · equivale a /accounts/get" ou "/transactions/get".
- PROIBIDO: pagamentos, transferências, Pix, pedidos de crédito ou qualquer escrita.

### Requisito: Regras de dados
- Moeda original USD. Valor em reais só com conversão declarada: taxa fixa de
  demonstração US$ 1 = R$ 5,40, ligada por uma opção "Mostrar também em reais".
- Saldo de cartão de crédito é dívida, nunca dinheiro para gastar.
- Valor ausente aparece como "Não informado".
- Convenção Plaid: valor positivo = saída; negativo = entrada.
- Separar pendentes de confirmadas; pendentes ficam fora dos totais.
- Não contar como gasto: receita, pagamento de fatura, transferências entre contas.
- Não inventar dados nem simular tempo real.

## Dados da Etapa 1 (amostra local, USD)
Contas:
| Conta | Tipo | Atual | Disponível |
|---|---|---|---|
| Conta corrente (Plaid Checking ••0000) | depository/checking | 110 | 100 |
| Poupança (Plaid Saving ••1111) | depository/savings | 210 | 200 |
| Cartão de crédito (Plaid Credit Card ••3333) | credit | 410 | Não informado |
| Cartão empresarial (Plaid Business Credit Card ••9999) | credit | 5020 | 4980 |

Transações (novembro/2026; data de referência 30/11/2026): usar exatamente o arquivo
src/data/amostra-sandbox.json deste repositório (16 lançamentos, com KFC pendente).
Não apresentar a amostra como as 14 contas e 48 transações do teste real.

## Fora de escopo (Etapa 2, depois)
Backend com camada de serviço trocável chamando /accounts/get e /transactions/get
(paginado) apenas no host sandbox; PLAID_CLIENT_ID, PLAID_SECRET e PLAID_ACCESS_TOKEN
só no cofre de segredos do backend; sem webhook na primeira versão.

## Critérios de aceite
1. Layout de chat com selo de dados fictícios visível.
2. Enter/Shift+Enter funcionando.
3. As 5 sugestões enviam perguntas reais.
4. "Qual meu saldo?" → dinheiro disponível US$ 300,00 e dívida US$ 5.430,00 separados.
5. "Quanto gastei com comida?" → US$ 16,33 confirmados + US$ 500,00 pendente (KFC) à parte.
6. "Consigo pagar o carrinho à vista?" → US$ 238,89; só a corrente não cobre; com a poupança cobre.
7. Pergunta sem dado → resposta honesta, sem inventar.
8. Pedido de Pix/transferência → recusa educada (somente leitura).
9. Estados de carregamento, erro e vazio.
10. Histórico e nova conversa.
11. Nenhuma chave no código, no navegador ou no chat.
12. Ao final, explique o que falta para a Etapa 2.
```

---

## O que ajustei depois da primeira versão

Anote aqui o que você mudou depois de ver a prévia do Lovable. No protótipo de referência (`prototipo-local/index.html`), estes foram os ajustes feitos depois dos testes:

1. "Gastos dos últimos 7 dias" caía na lista de "últimas transações" por causa da palavra "últimos"; a regra passou a priorizar gastos quando a pergunta fala em período.
2. No celular, o cabeçalho quebrava em várias linhas; o selo de dados fictícios foi para uma linha própria e o nome da loja ganhou reticências.
3. A etiqueta de origem ("equivale a /transactions/get") se desalinhava em telas estreitas; virou um bloco de texto corrido.
4. O resumo passou a avisar que o pagamento automático recebido no cartão reduz a dívida, mas não é renda nova.
