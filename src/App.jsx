import { useEffect, useMemo, useState } from "react";
import { fetchCompanies, submitCancellationRequest } from "./services/api";
import logoTransfergest from "./images/logo-TransfergestV.png";

function formatCompanyOption(company) {
  return String(company.denominacao || "").trim();
}

export default function App() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const data = await fetchCompanies(search);
        if (!cancelled) {
          setCompanies(data);
          if (!search.trim() && data.length === 0) {
            setFeedback({
              type: "error",
              text: "Nao ha empresas visiveis com estas credenciais. Configure SUPABASE_SERVICE_ROLE_KEY ou uma policy SELECT para Transfergest_registos.",
            });
          } else if (data.length > 0) {
            setFeedback(null);
          }
          if (!companyId && data.length > 0) {
            setCompanyId(data[0].id);
          } else if (companyId && data.length > 0 && !data.some((item) => item.id === companyId)) {
            setCompanyId(data[0].id);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setFeedback({ type: "error", text: error.message || "Falha ao carregar empresas." });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const timeout = setTimeout(load, 220);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search]);

  const selectedCompany = useMemo(() => companies.find((item) => item.id === companyId) || null, [companies, companyId]);

  async function onSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    if (!companyId) {
      setFeedback({ type: "error", text: "Selecione uma empresa." });
      return;
    }

    setSubmitting(true);
    try {
      await submitCancellationRequest({
        companyId,
      });

      setFeedback({ type: "success", text: "Cancelamento registado com sucesso. " });
    } catch (error) {
      setFeedback({ type: "error", text: error.message || "Nao foi possivel registar o cancelamento." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="tg-page">
      <section className="tg-shell">
        <header className="tg-brand">
          <img src={logoTransfergest} alt="Transfergest" className="tg-logo" />
          <h1>Cancelar receção de emails</h1>
          <p>Selecione a empresa e confirme o cancelamento para deixar de receber as nossas comunicações.</p>
        </header>

        <form className="tg-form" onSubmit={onSubmit}>
          <label htmlFor="companySearch">Pesquisar empresa</label>
          <input
            id="companySearch"
            type="text"
            placeholder="Escreva o nome, NIF ou localidade"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
          />

          <label htmlFor="companyId">Nome da empresa</label>
          <select
            id="companyId"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            disabled={loading || companies.length === 0}
          >
            {companies.map((company) => (
              <option value={company.id} key={company.id}>
                {formatCompanyOption(company)}
              </option>
            ))}
          </select>

          <button type="submit" disabled={submitting || !selectedCompany}>
            {submitting ? "A atualizar..." : "Cancelar emails"}
          </button>

          {feedback && <p className={`tg-feedback ${feedback.type}`}>{feedback.text}</p>}
        </form>
      </section>
    </main>
  );
}
