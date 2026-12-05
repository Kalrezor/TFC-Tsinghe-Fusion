import React from "react";
import { useNavigate } from "react-router-dom";
import styles from "./PoliticaCookies.module.css";

const PoliticaCookies = () => {
  const navigate = useNavigate();

  return (
    <main className="editorial-legal-page">
      <div className="editorial-legal-card">
        <h1>Política de Cookies</h1>

        <div className={styles.academicNotice}>
          <strong>Proyecto de demostración.</strong> Esta web es la demo de un
          Trabajo de Fin de Ciclo. No usa cookies de publicidad ni de analítica.
        </div>

        <p>
          <strong>1. QUÉ SE GUARDA EN TU NAVEGADOR</strong>
          <br />
          Las cookies y el almacenamiento local son pequeños datos que una web
          guarda en tu navegador. Esta demo solo guarda lo imprescindible para
          funcionar:
        </p>
        <ul>
          <li>
            <strong>Sesión de Firebase Authentication (Google):</strong>{" "}
            mantiene la sesión iniciada entre visitas. Sin ella tendrías que
            entrar cada vez.
          </li>
          <li>
            <strong>Inicio de sesión con Google:</strong> si eliges entrar con
            Google, Google puede usar sus propias cookies durante ese proceso.
          </li>
          <li>
            <strong>Aviso de cookies:</strong> recuerda que ya has visto este
            aviso para no volver a mostrarlo.
          </li>
          <li>
            <strong>Registro en curso:</strong> un dato temporal que se borra al
            cerrar la pestaña y que sirve para terminar de completar el perfil.
          </li>
        </ul>
        <p>
          Al ser técnicas y necesarias para el funcionamiento, no requieren
          consentimiento previo.
        </p>

        <p>
          <strong>2. CÓMO BORRARLAS</strong>
          <br />
          Puedes borrar o bloquear las cookies y los datos del sitio desde la
          configuración de tu navegador (en la sección de privacidad). Si lo
          haces, se cerrará tu sesión y la web te volverá a mostrar el aviso.
        </p>

        <button
          onClick={() => navigate(-1)}
          className={`editorial-button ${styles.backButton}`}
        >
          Volver a la página anterior
        </button>
      </div>
    </main>
  );
};

export default PoliticaCookies;
