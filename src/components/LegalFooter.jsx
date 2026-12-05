import React from "react";
import { Link } from "react-router-dom";

const LegalFooter = () => (
  <footer className="editorial-footer editorial-legal-footer">
    <div className="editorial-legal-links">
      <Link to="/aviso-legal">Aviso Legal</Link>
      <Link to="/politica-privacidad">Política de Privacidad</Link>
      <Link to="/politica-cookies">Política de Cookies</Link>
    </div>
    <div className="editorial-legal-copy">
      Proyecto de demostración (Trabajo de Fin de Ciclo de DAM). No es la web
      oficial de ningún restaurante.
    </div>
  </footer>
);

export default LegalFooter;
