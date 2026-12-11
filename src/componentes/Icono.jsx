// Íconos de línea dibujados a mano (sin emojis). Heredan el color del texto.
const TRAZOS = {
  cita: (
    <>
      <rect x="5" y="7" width="22" height="20" rx="3" />
      <path d="M5 13h22M11 4v6M21 4v6M11 19h4" />
    </>
  ),
  mensaje: (
    <>
      <path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H13l-6 5v-5H8a3 3 0 0 1-3-3z" />
      <path d="M11 12h10M11 16h6" />
    </>
  ),
  pedir: (
    <>
      <path d="M9 8h14l-2 18a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z" />
      <path d="M10 14h12" />
    </>
  ),
  ayuda: (
    <>
      <circle cx="16" cy="16" r="11" />
      <path d="M16 9v9M16 22.5v.5" />
    </>
  ),
  regresar: <path d="M19 8l-8 8 8 8" />,
  persona: (
    <>
      <circle cx="16" cy="11" r="5" />
      <path d="M6 27c1-6 5-9 10-9s9 3 10 9" />
    </>
  ),
  check: <path d="M7 16l6 6 12-13" />,
  llamar: <path d="M9 5h4l2 6-3 2a14 14 0 0 0 7 7l2-3 6 2v4a3 3 0 0 1-3 3C14 26 6 18 6 8a3 3 0 0 1 3-3z" />,
};

export default function Icono({ nombre, tamano = 34 }) {
  return (
    <svg className="icono" width={tamano} height={tamano} viewBox="0 0 32 32" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRAZOS[nombre]}
    </svg>
  );
}
