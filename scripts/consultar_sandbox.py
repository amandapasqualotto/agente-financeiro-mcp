"""Consulta o banco fictício do Sandbox da Plaid e imprime tabelas.

- Lê PLAID_CLIENT_ID e PLAID_SECRET das variáveis de ambiente (nunca imprime).
- Cria um Item de teste, lê contas/saldos e transações dos últimos 90 dias.
- Imprime: contas e saldos + três padrões de gasto.
Convenção Plaid: amount > 0 = saída (gasto); amount < 0 = entrada.

Uso:  python scripts/consultar_sandbox.py
Só biblioteca padrão. Só o host sandbox.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request
from collections import defaultdict
from datetime import date, timedelta

HOST = "https://sandbox.plaid.com"
NAO_GASTO = {"TRANSFER_IN", "TRANSFER_OUT", "LOAN_PAYMENTS", "INCOME", "BANK_FEES_REFUND"}

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

CLIENT_ID = os.environ.get("PLAID_CLIENT_ID")
SECRET = os.environ.get("PLAID_SECRET")
if not CLIENT_ID or not SECRET:
    sys.exit("Defina PLAID_CLIENT_ID e PLAID_SECRET nas variáveis de ambiente (setx) e abra um terminal novo.")


class ErroPlaid(Exception):
    def __init__(self, codigo, mensagem):
        super().__init__(f"{codigo}: {mensagem}")
        self.codigo = codigo


def chamar(endpoint, corpo):
    dados = dict(corpo, client_id=CLIENT_ID, secret=SECRET)
    req = urllib.request.Request(
        HOST + endpoint,
        data=json.dumps(dados).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            erro = json.loads(e.read().decode("utf-8"))
        except Exception:
            raise ErroPlaid(str(e.code), "resposta inválida da Plaid")
        raise ErroPlaid(erro.get("error_code", e.code), erro.get("error_message", ""))


def usd(v):
    if v is None:
        return "Não informado"
    s = f"{abs(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return ("-" if v < 0 else "") + "US$ " + s


def tabela(titulo, cabecalho, linhas, direita=()):
    print(f"\n=== {titulo} ===")
    if not linhas:
        print("(sem dados)")
        return
    larg = [max(len(str(x)) for x in col) for col in zip(cabecalho, *linhas)]
    def fmt(lin):
        return " | ".join(str(c).rjust(w) if i in direita else str(c).ljust(w)
                          for i, (c, w) in enumerate(zip(lin, larg)))
    print(fmt(cabecalho))
    print("-+-".join("-" * w for w in larg))
    for lin in linhas:
        print(fmt(lin))


def categoria(t):
    pfc = t.get("personal_finance_category") or {}
    if pfc.get("primary"):
        return pfc["primary"]
    cats = t.get("category") or []
    return cats[0].upper().replace(" ", "_") if cats else "SEM_CATEGORIA"


# 1) Item de teste -> access_token (fica só na memória)
print("Criando Item de teste no Sandbox (ins_109508, transactions)...")
pub = chamar("/sandbox/public_token/create",
             {"institution_id": "ins_109508", "initial_products": ["transactions"]})
access_token = chamar("/item/public_token/exchange",
                      {"public_token": pub["public_token"]})["access_token"]
print("Item criado. (token mantido só na memória, não é impresso)")

# 2) Contas e saldos
contas = chamar("/accounts/get", {"access_token": access_token})["accounts"]
nomes = {c["account_id"]: f'{c["name"]} ••{c.get("mask") or "?"}' for c in contas}
tabela(
    "Contas e saldos (/accounts/get)",
    ["Conta", "Tipo", "Subtipo", "Final", "Saldo atual", "Disponível", "Moeda"],
    [[c["name"], c["type"], c.get("subtype") or "Não informado", c.get("mask") or "Não informado",
      usd(c["balances"].get("current")), usd(c["balances"].get("available")),
      c["balances"].get("iso_currency_code") or "Não informado"] for c in contas],
    direita=(4, 5),
)
print("Obs.: em contas 'credit' (cartão), o saldo atual é DÍVIDA, não dinheiro disponível.")

# 3) Transações dos últimos 90 dias (com nova tentativa e paginação)
fim = date.today()
ini = fim - timedelta(days=90)


def buscar_transacoes():
    offset, total, lista = 0, None, []
    while total is None or offset < total:
        r = chamar("/transactions/get", {
            "access_token": access_token,
            "start_date": ini.isoformat(), "end_date": fim.isoformat(),
            "options": {"count": 500, "offset": offset, "include_personal_finance_category": True},
        })
        total = r["total_transactions"]
        lista += r["transactions"]
        offset = len(lista)
        if not r["transactions"]:
            break
    return lista


transacoes = []
for tentativa in range(1, 7):
    try:
        transacoes = buscar_transacoes()
        break
    except ErroPlaid as e:
        if e.codigo == "PRODUCT_NOT_READY" and tentativa < 6:
            print(f"PRODUCT_NOT_READY: a Plaid ainda está preparando as transações. Nova tentativa em 5 s ({tentativa}/5)...")
            time.sleep(5)
        else:
            raise

# A Plaid entrega primeiro ~30 dias e completa o histórico depois (HISTORICAL_UPDATE).
# Espera até o total parar de crescer, sem simular nada.
for _ in range(6):
    time.sleep(5)
    novas = buscar_transacoes()
    if len(novas) <= len(transacoes):
        break
    print(f"Histórico ainda chegando: {len(transacoes)} -> {len(novas)} transações...")
    transacoes = novas

confirmadas = [t for t in transacoes if not t.get("pending")]
pendentes = [t for t in transacoes if t.get("pending")]
gastos = [t for t in confirmadas if t["amount"] > 0 and categoria(t) not in NAO_GASTO]
print(f"\n{len(transacoes)} transações de {ini.strftime('%d/%m/%Y')} a {fim.strftime('%d/%m/%Y')} "
      f"({len(confirmadas)} confirmadas, {len(pendentes)} pendentes). {len(gastos)} contam como gasto.")

# Padrão 1: por categoria
por_cat = defaultdict(float)
for t in gastos:
    por_cat[categoria(t)] += t["amount"]
tabela("Padrão 1 - Gasto por categoria", ["Categoria", "Total"],
       [[k, usd(v)] for k, v in sorted(por_cat.items(), key=lambda x: -x[1])], direita=(1,))

# Padrão 2: por conta
por_conta = defaultdict(float)
for t in gastos:
    por_conta[nomes.get(t["account_id"], t["account_id"])] += t["amount"]
tabela("Padrão 2 - Gasto por conta", ["Conta", "Total"],
       [[k, usd(v)] for k, v in sorted(por_conta.items(), key=lambda x: -x[1])], direita=(1,))

# Padrão 3: 5 maiores saídas
top = sorted(gastos, key=lambda t: -t["amount"])[:5]
tabela("Padrão 3 - As 5 maiores saídas", ["Data", "Descrição", "Conta", "Categoria", "Valor"],
       [[t["date"], t["name"][:40], nomes.get(t["account_id"], "?"), categoria(t), usd(t["amount"])] for t in top],
       direita=(4,))

if pendentes:
    tabela("Pendentes (fora dos totais)", ["Data", "Descrição", "Valor"],
           [[t["date"], t["name"][:40], usd(t["amount"])] for t in pendentes], direita=(2,))

print("\nNão contam como gasto: entradas (valor negativo), transferências e pagamento de fatura.")
print("Dados fictícios do Sandbox da Plaid. Não representam o Open Finance brasileiro.")
