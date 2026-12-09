import sample from "@/data/amostra-sandbox.json";

export const RATE = 5.4;
export const CART = 1290;
export const accounts = sample.contas;
export const transactions = sample.transacoes;
export const suggestions = [
  "Mostre minhas contas",
  "Quanto gastei com comida?",
  "Resuma minhas movimentações",
  "Consigo pagar o carrinho à vista?",
  "Quais são minhas dívidas no cartão?",
];
export const money = (value: number | null, reais = false): string =>
  value === null
    ? "Não informado"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: reais ? "BRL" : "USD" }).format(
        value * (reais ? RATE : 1),
      );
export const totals = {
  available: accounts
    .filter((a) => a.type === "depository")
    .reduce((s, a) => s + (a.balances.available ?? 0), 0),
  debt: accounts.filter((a) => a.type === "credit").reduce((s, a) => s + a.balances.current, 0),
  credit: accounts
    .filter((a) => a.type === "credit")
    .reduce((s, a) => s + (a.balances.available ?? 0), 0),
};
export function isExpense(t: (typeof transactions)[number]) {
  return (
    !t.pending &&
    t.amount > 0 &&
    !["INCOME", "LOAN_PAYMENTS", "TRANSFER_OUT", "TRANSFER_IN"].includes(t.category)
  );
}
export const categoryNames: Record<string, string> = {
  FOOD_AND_DRINK: "Alimentação",
  GENERAL_MERCHANDISE: "Compras",
  TRANSPORTATION: "Transporte",
  ENTERTAINMENT: "Lazer",
  TRAVEL: "Viagens",
};
export type Answer = {
  text: string;
  source: "accounts" | "transactions";
  kind?: "accounts" | "balance" | "food" | "cart" | "debt" | "transactions" | "categories";
  rows?: typeof transactions;
  bars?: { label: string; value: number }[];
};
export function answerQuestion(question: string): Answer {
  const q = question
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (
    /\bpix\b|transferir|transferencia|pague|pagar fatura|efetue|solicitar.*credito|emprestimo|faca.*pagamento/.test(
      q,
    )
  )
    return {
      text: "Posso ajudar a consultar suas finanças, mas não faço Pix, transferências, pagamentos ou pedidos de crédito. Este assistente é somente leitura.",
      source: "accounts",
    };
  if (/carrinho|a vista|compra.*loja/.test(q))
    return {
      text: `O carrinho de R$ 1.290,00 equivale a **${money(CART / RATE)}**, usando a taxa fixa de demonstração US$ 1 = R$ 5,40.\n\nSó a conta corrente (${money(100)} disponíveis) não cobre. Somando corrente e poupança, você tem **${money(totals.available)}**: o valor cobre o carrinho e restam ${money(totals.available - CART / RATE)}. Isso é uma comparação, não um pagamento.`,
      source: "accounts",
      kind: "cart",
    };
  if (/comida|alimentacao|restaurante/.test(q))
    return {
      text: "Você gastou **US$ 16,33 em alimentação**, em transações confirmadas de novembro de 2026.\n\nHá também **US$ 500,00 pendentes no KFC**, separados e fora do total confirmado.",
      source: "transactions",
      kind: "food",
      rows: transactions.filter((t) => t.category === "FOOD_AND_DRINK"),
    };
  if (/divida|cartao|credito/.test(q) && !/movimenta|transac|gastei/.test(q))
    return {
      text: `Sua dívida nos cartões é de **${money(totals.debt)}**. Saldo de cartão é dívida, não dinheiro para gastar.\n\nO cartão empresarial tem ${money(totals.credit)} de crédito disponível. O disponível do cartão pessoal não foi informado. Crédito não faz parte dos ${money(totals.available)} em dinheiro disponível.`,
      source: "accounts",
      kind: "debt",
    };
  if (/saldo|dinheiro|disponivel/.test(q) && !/movimenta|transac/.test(q))
    return {
      text: `Você tem **${money(totals.available)} em dinheiro disponível**, somando corrente e poupança. O saldo atual dessas contas é ${money(320)}.\n\nSeparadamente, sua dívida nos cartões é **${money(totals.debt)}**. O crédito disponível informado é ${money(totals.credit)} e não é dinheiro em conta.`,
      source: "accounts",
      kind: "balance",
    };
  if (/contas|conta corrente|poupanca/.test(q) && !/movimenta|transac|gasto|ultim/.test(q))
    return {
      text: "Estas são suas **4 contas da amostra local**, todas em USD. Dinheiro em conta e dívida de cartão estão separados; valores ausentes aparecem como “Não informado”.",
      source: "accounts",
      kind: "accounts",
    };
  if (/categoria|gasto|gastei/.test(q)) {
    const sums: Record<string, number> = {};
    for (const t of transactions.filter(isExpense))
      sums[t.category] = (sums[t.category] ?? 0) + t.amount;
    return {
      text: `Seus gastos confirmados em novembro somam **${money(Object.values(sums).reduce((a, b) => a + b, 0))}**. Receitas, pagamentos de fatura, transferências e pendentes não entram nesse total.`,
      source: "transactions",
      kind: "categories",
      bars: Object.entries(sums)
        .map(([key, value]) => ({ label: categoryNames[key] ?? key, value }))
        .sort((a, b) => b.value - a.value),
    };
  }
  if (/movimenta|transac|ultim|recente|novembro/.test(q)) {
    let rows = [...transactions];
    if (/7 dias|sete dias/.test(q))
      rows = rows.filter((t) => t.date >= "2026-11-24" && t.date <= sample.data_referencia);
    if (/corrente/.test(q)) rows = rows.filter((t) => t.account_id === "acc_checking");
    if (/poupanca/.test(q)) rows = rows.filter((t) => t.account_id === "acc_saving");
    if (/empresarial/.test(q)) rows = rows.filter((t) => t.account_id === "acc_business");
    else if (/cartao/.test(q)) rows = rows.filter((t) => t.account_id === "acc_credit");
    if (/dezembro|outubro|2025|2027|ontem|hoje/.test(q)) rows = [];
    const recent = /5|cinco|recente|resum/.test(q);
    if (recent) rows = rows.slice(0, 5);
    return {
      text: rows.length
        ? `${recent ? "As 5 movimentações mais recentes" : "Movimentações do período solicitado"}, com referência em **30/11/2026**. Valores positivos são saídas; negativos são entradas. Pendentes estão identificados e fora dos totais.`
        : "Não há movimentações para esse período na amostra local. Os dados disponíveis são de novembro de 2026, com referência em 30/11/2026.",
      source: "transactions",
      kind: "transactions",
      rows,
    };
  }
  return {
    text: "Não tenho esse dado na amostra local. Posso consultar suas contas, saldos, dívidas e movimentações de novembro de 2026. Não tenho acesso a dados em tempo real.",
    source: "accounts",
  };
}
