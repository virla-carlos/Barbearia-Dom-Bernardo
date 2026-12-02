export function App() {
  return (
    <main className="page">
      <div className="page-content">
        <header className="intro">
          <h1>
            <span className="business-type">Barbearia</span>{' '}
            Dom Bernardo
          </h1>
          <p>Atendimento por ordem de entrada na lista do dia.</p>
        </header>

        <section className="queue-status" aria-labelledby="queue-title">
          <h2 id="queue-title">Fila de atendimento</h2>
          <p>A consulta da fila está em preparação.</p>
          <p>Para entrar na lista, fale com a assistente pelo WhatsApp.</p>
        </section>
      </div>
    </main>
  );
}
