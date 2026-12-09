import { describe, expect, it } from "vitest";
import {
  accounts,
  answerQuestion,
  CART,
  isExpense,
  money,
  RATE,
  totals,
  transactions,
} from "@/lib/finance";

describe("Regras financeiras da amostra", () => {
  it("usa exatamente 4 contas e 16 transações", () => {
    expect(accounts).toHaveLength(4);
    expect(transactions).toHaveLength(16);
  });
  it("separa US$ 300 disponíveis de US$ 5430 em dívidas", () => {
    expect(totals.available).toBe(300);
    expect(totals.debt).toBe(5430);
    expect(answerQuestion("Qual meu saldo?").kind).toBe("balance");
  });
  it("não conta crédito disponível como dinheiro", () => {
    expect(totals.credit).toBe(4980);
    expect(totals.available).not.toBe(totals.available + totals.credit);
  });
  it("soma US$ 16,33 confirmados de alimentação", () => {
    expect(
      transactions
        .filter((t) => t.category === "FOOD_AND_DRINK" && isExpense(t))
        .reduce((s, t) => s + t.amount, 0),
    ).toBe(16.33);
  });
  it("mantém KFC de US$ 500 pendente fora do total", () => {
    const kfc = transactions.find((t) => t.name === "KFC");
    expect(kfc?.amount).toBe(500);
    expect(kfc?.pending).toBe(true);
    if (!kfc) throw new Error("KFC ausente");
    expect(isExpense(kfc)).toBe(false);
  });
  it("converte carrinho a US$ 238,89 com taxa 5,40", () => {
    expect(RATE).toBe(5.4);
    expect(CART).toBe(1290);
    expect(Number((CART / RATE).toFixed(2))).toBe(238.89);
  });
  it("corrente não cobre o carrinho e corrente mais poupança cobrem", () => {
    expect(accounts.find((a) => a.account_id === "acc_checking")?.balances.available).toBeLessThan(
      CART / RATE,
    );
    expect(totals.available).toBeGreaterThan(CART / RATE);
  });
  it("valor ausente é Não informado", () => {
    expect(money(null)).toBe("Não informado");
  });
  it("receita negativa não é gasto", () => {
    const income = transactions.find((t) => t.id === "t07");
    expect(income?.amount).toBe(-5850);
    if (!income) throw new Error("Receita ausente");
    expect(isExpense(income)).toBe(false);
  });
  it("pagamento de fatura não é gasto", () => {
    const payment = transactions.find((t) => t.id === "t11");
    if (!payment) throw new Error("Fatura ausente");
    expect(payment.amount).toBe(25);
    expect(isExpense(payment)).toBe(false);
  });
  it("transferência não é gasto", () => {
    const transfer = transactions.find((t) => t.id === "t15");
    if (!transfer) throw new Error("Transferência ausente");
    expect(transfer.amount).toBe(1000);
    expect(isExpense(transfer)).toBe(false);
  });
  it("recusa Pix sem oferecer execução", () => {
    expect(answerQuestion("Faça um Pix de 100 reais").kind).toBeUndefined();
    expect(answerQuestion("Faça um Pix de 100 reais").text).toContain("somente leitura");
  });
  it("recusa transferência", () => {
    expect(answerQuestion("Transfira dinheiro por transferência").kind).toBeUndefined();
    expect(answerQuestion("Transfira dinheiro por transferência").text).toContain("não faço");
  });
  it("não inventa dados desconhecidos", () => {
    expect(answerQuestion("Qual o meu investimento em ações?").kind).toBeUndefined();
    expect(answerQuestion("Qual o meu investimento em ações?").text).toContain(
      "Não tenho esse dado",
    );
  });
  it("filtra últimos 7 dias por corrente com referência em 30/11", () => {
    expect(
      answerQuestion("Transações da conta corrente nos últimos 7 dias").rows?.map((t) => t.id),
    ).toEqual(["t02", "t03", "t04", "t06"]);
  });
  it("mostra 5 lançamentos mais recentes", () => {
    expect(answerQuestion("Resuma minhas movimentações").rows?.map((t) => t.id)).toEqual([
      "t01",
      "t02",
      "t03",
      "t04",
      "t05",
    ]);
  });
  it("período sem dados retorna lista vazia", () => {
    expect(answerQuestion("Transações de dezembro").rows).toEqual([]);
  });
});
