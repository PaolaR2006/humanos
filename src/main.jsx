import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotorProvider } from "./motor/useMotor.jsx";
import App from "./App.jsx";
import ProteccionErrores from "./componentes/ProteccionErrores.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotorProvider>
      <ProteccionErrores>
        <App />
      </ProteccionErrores>
    </MotorProvider>
  </StrictMode>
);
