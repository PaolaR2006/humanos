import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" permite abrir la versión compilada (dist/) desde cualquier carpeta
export default defineConfig({ plugins: [react()], base: "./" });
