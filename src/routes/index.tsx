import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  CreditCard,
  Landmark,
  Leaf,
  LockKeyhole,
  Menu,
  MessageSquare,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Utensils,
  Wallet,
  X,
  ChartNoAxesColumnIncreasing,
  Copy,
  Check,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { accounts, answerQuestion, money, suggestions, totals, type Answer } from "@/lib/finance";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Assistente M · Banco Mata Verde" },
      {
        name: "description",
        content:
          "Consulte contas, saldos e gastos com o Assistente M no checkout da Campo Forte. Demonstração educacional com dados fictícios.",
      },
      { property: "og:title", content: "Assistente M · Seu dinheiro, mais claro" },
      {
        property: "og:description",
        content:
          "Uma conversa sobre suas finanças no checkout da Campo Forte. Demonstração com dados locais fictícios.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
type ChatMessage = { id: number; role: "user" | "assistant"; text: string; answer?: Answer };
type Thread = { id: number; title: string; messages: ChatMessage[] };
const icons = [Landmark, Utensils, ChartNoAxesColumnIncreasing, ShoppingBag, CreditCard];

function Result({ answer, reais }: { answer: Answer; reais: boolean }) {
  const value = (v: number | null) => (
    <>
      {money(v)}
      {reais && v !== null && (
        <small className="block text-muted-foreground">{money(v, true)}</small>
      )}
    </>
  );
  return (
    <>
      {(answer.kind === "accounts" || answer.kind === "debt") && (
        <div className="account-grid">
          {accounts
            .filter((a) => answer.kind !== "debt" || a.type === "credit")
            .map((a) => (
              <div className="account-item" key={a.account_id}>
                <div className="flex items-center gap-2 text-sm font-medium">
                  {a.type === "credit" ? <CreditCard size={17} /> : <Landmark size={17} />}{" "}
                  {a.nome_pt}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {a.name} · ••{a.mask}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {a.type}/{a.subtype} · USD
                </p>
                <div className="mt-4 flex justify-between gap-4 text-sm">
                  <div>
                    <span className="block text-xs text-muted-foreground">
                      {a.type === "credit" ? "Dívida atual" : "Saldo atual"}
                    </span>
                    {value(a.balances.current)}
                  </div>
                  <div>
                    <span className="block text-xs text-muted-foreground">
                      {a.type === "credit" ? "Crédito disponível" : "Disponível"}
                    </span>
                    {value(a.balances.available)}
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}
      {(answer.kind === "balance" || answer.kind === "cart") && (
        <div className="balance-grid">
          <div className="balance-item">
            <Wallet size={19} />
            <span>Dinheiro disponível</span>
            <strong>{value(totals.available)}</strong>
          </div>
          <div className="balance-item">
            <CreditCard size={19} />
            <span>Dívida nos cartões</span>
            <strong>{value(totals.debt)}</strong>
          </div>
        </div>
      )}
      {answer.rows && answer.rows.length > 0 && (
        <div className="transaction-wrap">
          <table>
            <thead>
              <tr>
                <th>Movimentação</th>
                <th>Data</th>
                <th>Valor (USD)</th>
              </tr>
            </thead>
            <tbody>
              {answer.rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="font-medium">{t.name}</span>
                    <small className={t.pending ? "text-pending" : "text-muted-foreground"}>
                      {t.pending ? "Pendente · fora do total" : "Confirmada"} ·{" "}
                      {accounts.find((a) => a.account_id === t.account_id)?.nome_pt}
                    </small>
                  </td>
                  <td>
                    {t.date.slice(8)}/{t.date.slice(5, 7)}
                  </td>
                  <td>{value(t.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {answer.bars && (
        <div className="category-chart">
          {answer.bars.map((bar) => (
            <div key={bar.label}>
              <div className="flex justify-between gap-3 text-sm">
                <span>{bar.label}</span>
                <span>{value(bar.value)}</span>
              </div>
              <progress
                max={Math.max(...(answer.bars ?? []).map((b) => b.value))}
                value={bar.value}
                aria-label={bar.label}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function Index() {
  const [threads, setThreads] = useState<Thread[]>([
    { id: 1, title: "Nova conversa", messages: [] },
  ]);
  const [active, setActive] = useState(1);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState("");
  const [reais, setReais] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const sequence = useRef(2);
  const current = threads.find((t) => t.id === active) ?? threads[0];
  const messages = current?.messages ?? [];
  async function send(raw: string, repeat = false) {
    const text = raw.trim();
    if (!text || loading) return;
    const target = active;
    setInput("");
    setLoading(true);
    setError("");
    setRetry(text);
    if (!repeat)
      setThreads((prev) =>
        prev.map((t) =>
          t.id === target
            ? {
                ...t,
                title: t.messages.length ? t.title : text,
                messages: [...t.messages, { id: sequence.current++, role: "user", text }],
              }
            : t,
        ),
      );
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const answer = answerQuestion(text);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === target
            ? {
                ...t,
                messages: [
                  ...t.messages,
                  { id: sequence.current++, role: "assistant", text: answer.text, answer },
                ],
              }
            : t,
        ),
      );
    } catch {
      setError("Não consegui consultar a amostra. Sua pergunta foi mantida; tente novamente.");
    } finally {
      setLoading(false);
    }
  }
  function newChat() {
    if (loading) return;
    const id = sequence.current++;
    setThreads((prev) => [{ id, title: "Nova conversa", messages: [] }, ...prev]);
    setActive(id);
    setMenu(false);
    setInput("");
    setError("");
  }
  return (
    <div className="app-shell">
      {menu && <div className="sidebar-backdrop" onClick={() => setMenu(false)} />}
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="monogram">
            M<span />
          </div>
          <div>
            <strong>mata verde</strong>
            <span>BANCO DIGITAL</span>
          </div>
          <Button
            className="mobile-close"
            variant="ghost"
            size="icon"
            aria-label="Fechar histórico"
            onClick={() => setMenu(false)}
          >
            <X />
          </Button>
        </div>
        <Button variant="outline" className="new-chat" onClick={newChat} disabled={loading}>
          <Plus size={18} />
          Nova conversa
        </Button>
        <div className="history-label">SUAS CONVERSAS</div>
        <nav className="history-list" aria-label="Histórico de conversas">
          {threads
            .filter((t) => t.messages.length)
            .map((t) => (
              <Button
                key={t.id}
                variant="ghost"
                className={`history-entry ${t.id === active ? "history-active" : ""}`}
                disabled={loading}
                onClick={() => {
                  setActive(t.id);
                  setMenu(false);
                  setError("");
                }}
              >
                <MessageSquare size={16} />
                <span>{t.title}</span>
              </Button>
            ))}
          {threads.every((t) => !t.messages.length) && (
            <div className="empty-history">
              <MessageSquare size={20} />
              <p>
                Um novo começo.
                <br />
                Suas conversas ficam por aqui.
              </p>
            </div>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="safe-note">
            <ShieldCheck size={20} />
            <strong>Só consultas. Sempre seguro.</strong>
            <p>
              Não realizo pagamentos,
              <br />
              Pix ou transferências.
            </p>
          </div>
          <div className="bank-footer">
            <Leaf size={18} />
            <span>Banco Mata Verde</span>
            <span className="footer-dot" />
          </div>
          <p className="educational">Projeto educacional · Amanda M. Pasqualotto</p>
        </div>
      </aside>
      <main className="main-panel">
        <header className="checkout-header">
          <div className="checkout-context">
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Abrir histórico"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </Button>
            <div className="store-icon">
              <ShoppingBag size={21} />
            </div>
            <div>
              <div className="checkout-breadcrumb">
                <span>Checkout</span>
                <ChevronRight size={12} />
                <strong>Campo Forte Agropecuária</strong>
              </div>
              <p>
                Carrinho: 3 itens <span>·</span> <strong>R$ 1.290,00</strong>
              </p>
            </div>
          </div>
          <span className="demo-badge">
            <span />
            Demonstração · Dados fictícios
          </span>
        </header>
        <div className="assistant-header">
          <div className="flex items-center gap-3">
            <span className="mini-monogram">M</span>
            <div>
              <h1>Assistente M</h1>
              <p>Seu assistente financeiro</p>
            </div>
          </div>
          <span className="readonly">
            <LockKeyhole size={13} />
            Somente leitura
          </span>
        </div>
        <Conversation className="chat-scroll">
          <ConversationContent className={messages.length ? "transcript" : "welcome-content"}>
            {messages.length === 0 ? (
              <section className="welcome">
                <div className="welcome-monogram">
                  M
                  <span className="leaf-mark">
                    <Leaf size={20} />
                  </span>
                </div>
                <div className="welcome-eyebrow">BANCO MATA VERDE</div>
                <h2>
                  Olá! Eu sou o Assistente M<span>.</span>
                </h2>
                <p className="welcome-description">
                  Vamos olhar suas finanças juntos?
                  <br />
                  Tire suas dúvidas antes de finalizar a compra.
                </p>
                <div className="suggestion-title">POR ONDE VAMOS COMEÇAR?</div>
                <div className="suggestions">
                  {suggestions.map((s, i) => {
                    const Icon = icons[i] ?? Wallet;
                    return (
                      <Button
                        key={s}
                        variant="outline"
                        className="suggestion"
                        onClick={() => void send(s)}
                      >
                        <span className="suggestion-icon">
                          <Icon size={20} />
                        </span>
                        <span>{s}</span>
                        <ArrowUpRight size={17} />
                      </Button>
                    );
                  })}
                </div>
                <div className="welcome-footnote">
                  <ShieldCheck size={14} />
                  Uma conversa para entender. Você decide o próximo passo.
                </div>
              </section>
            ) : (
              messages.map((m) => (
                <Message from={m.role} key={m.id} className="chat-message">
                  {m.role === "assistant" && (
                    <div className="message-identity">
                      <span className="mini-monogram">M</span>
                      <strong>Assistente M</strong>
                    </div>
                  )}
                  <MessageContent
                    className={m.role === "user" ? "user-bubble" : "assistant-answer"}
                  >
                    {m.role === "assistant" ? (
                      <MessageResponse>{m.text}</MessageResponse>
                    ) : (
                      <span className="whitespace-pre-wrap">{m.text}</span>
                    )}
                    {m.answer && <Result answer={m.answer} reais={reais} />}
                  </MessageContent>
                  {m.answer && (
                    <div className="answer-footer">
                      <span>
                        <Check size={12} />
                        amostra local · equivale a /{m.answer.source}/get
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Copiar resposta"
                        title="Copiar resposta"
                        onClick={() => {
                          void navigator.clipboard.writeText(m.text).then(() => setCopied(m.id));
                        }}
                      >
                        {copied === m.id ? <Check size={14} /> : <Copy size={14} />}
                      </Button>
                    </div>
                  )}
                </Message>
              ))
            )}
            {loading && (
              <div className="loading-answer" role="status">
                <span className="mini-monogram">M</span>
                <Shimmer>{`Consultando /${/comida|gasto|movimenta|transac/i.test(retry) ? "transactions" : "accounts"}/get…`}</Shimmer>
              </div>
            )}
            {error && (
              <div className="error-answer" role="alert">
                <AlertCircle size={18} />
                <p>{error}</p>
                <Button variant="outline" size="sm" onClick={() => void send(retry, true)}>
                  Tentar novamente
                </Button>
              </div>
            )}
          </ConversationContent>
          <ConversationScrollButton aria-label="Ir para a última mensagem" />
        </Conversation>
        <footer className="composer-area">
          <div className="currency-row">
            <div className="flex items-center gap-2">
              <Switch id="currency" checked={reais} onCheckedChange={setReais} />
              <label htmlFor="currency">Mostrar também em reais</label>
            </div>
            <span>{reais ? "US$ 1 = R$ 5,40 · taxa fixa de demonstração" : "Valores em USD"}</span>
          </div>
          <PromptInput onSubmit={({ text }) => send(text)} className="composer">
            <PromptInputTextarea
              aria-label="Sua mensagem"
              placeholder="Pergunte sobre suas contas, saldos ou gastos…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <PromptInputFooter className="composer-footer">
              <span>
                <LockKeyhole size={12} />
                Consulta segura · amostra local
              </span>
              <PromptInputSubmit
                status={loading ? "submitted" : error ? "error" : "ready"}
                disabled={loading || !input.trim()}
                aria-label="Enviar mensagem"
                title="Enviar"
              >
                <ArrowUp size={20} />
              </PromptInputSubmit>
            </PromptInputFooter>
          </PromptInput>
          <p className="disclaimer">
            Dados fictícios com referência em 30/11/2026. Não é uma recomendação financeira.
          </p>
        </footer>
      </main>
    </div>
  );
}
