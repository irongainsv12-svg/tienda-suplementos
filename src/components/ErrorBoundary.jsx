import { Component } from "react";
import { RefreshCw, WifiOff, AlertTriangle } from "lucide-react";
import { DEFAULT_WA, waLink } from "../lib/whatsapp";
import { WhatsAppIcon } from "./Icons";

export function ConnectionErrorPanel({
  title = "Problema de conexión",
  message = "No pudimos conectar con el servidor en este momento. Revisa tu conexión a internet o inténtalo de nuevo.",
  whatsappNumber = DEFAULT_WA,
  onRetry,
}) {
  const waHref = waLink(
    whatsappNumber,
    "Hola IronGain SV, tengo un problema cargando la tienda web y quiero consultar por un producto."
  );

  return (
    <div className="conn-error" role="alert">
      <div className="conn-error__box">
        <div className="conn-error__icon" aria-hidden="true">
          <WifiOff size={28} />
        </div>
        <h2>{title}</h2>
        <p className="muted">{message}</p>
        <div className="conn-error__actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
          >
            <RefreshCw size={16} aria-hidden="true" /> Reintentar
          </button>
          <a className="btn btn-wa-solid" href={waHref} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon width="16" height="16" /> Pedir por WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(err) {
    console.error("[IronGain] Error inesperado en la vista:", err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="conn-error" role="alert" style={{ minHeight: "100vh" }}>
          <div className="conn-error__box">
            <div className="conn-error__icon" aria-hidden="true">
              <AlertTriangle size={28} />
            </div>
            <h2>Algo salió mal al mostrar esta vista</h2>
            <p className="muted">
              Puedes recargar la página o escribirnos directo por WhatsApp para atender tu pedido de inmediato.
            </p>
            <div className="conn-error__actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.reload();
                }}
              >
                <RefreshCw size={16} aria-hidden="true" /> Reintentar
              </button>
              <a
                className="btn btn-wa-solid"
                href={waLink(DEFAULT_WA, "Hola IronGain SV, necesito ayuda para hacer un pedido.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon width="16" height="16" /> Ir a WhatsApp
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
