// Si algo truena dentro de la app, en lugar de quedarse la pantalla en blanco
// se muestra qué pasó y un botón para seguir. (React necesita una clase para esto.)
import { Component } from "react";

export default class ProteccionErrores extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("HumanOS: error en pantalla", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="pantalla centrada">
        <p className="kicker">Algo falló</p>
        <h1>Perdón, algo se trabó</h1>
        <p className="lead">Tu calibración está guardada. Puedes intentar de nuevo.</p>
        <button className="primario" onClick={() => this.setState({ error: null })}>Intentar de nuevo</button>
        <button className="secundario" onClick={() => window.location.reload()}>Recargar la página</button>
        <pre className="detalle-error">{String(this.state.error?.stack || this.state.error)}</pre>
      </main>
    );
  }
}
