import React from "react";
import { useNavigate } from "react-router-dom";
import styles from "./PoliticaPrivacidad.module.css";

const PoliticaPrivacidad = () => {
  const navigate = useNavigate();

  return (
    <main className="editorial-legal-page">
      <div className="editorial-legal-card">
        <h1>Política de Privacidad</h1>

        <div className={styles.academicNotice}>
          <strong>Proyecto de demostración.</strong> Esta web es la demo de un
          Trabajo de Fin de Ciclo y no presta servicios reales. Te recomendamos
          usar datos de prueba (por ejemplo, un nombre inventado y un teléfono
          que no sea el tuyo); solo hace falta un correo real para verificar la
          cuenta.
        </div>

        <p>
          <strong>1. RESPONSABLE</strong>
          <br />
          Los datos los gestionan los autores del proyecto (Alejandro Caloto,
          Angel Castillo y Juan Carlos Martínez Zevallos), a título personal y
          sin ninguna empresa detrás. Contacto: tsinghe.fusion.demo@gmail.com
        </p>

        <p>
          <strong>2. QUÉ DATOS SE GUARDAN Y PARA QUÉ</strong>
        </p>
        <ul>
          <li>
            <strong>Cuenta:</strong> nombre, correo electrónico y teléfono.
            Sirven para iniciar sesión, verificar el correo y recuperar la
            contraseña. La contraseña la guarda Firebase Authentication de forma
            cifrada; los autores no pueden verla. Si entras con Google, se
            recibe tu nombre y tu correo de Google.
          </li>
          <li>
            <strong>Reservas de prueba:</strong> fecha, hora, número de
            personas, observaciones y los datos de contacto de la cuenta. Solo
            sirven para que la demo funcione; no llegan a ningún restaurante.
          </li>
          <li>
            <strong>Correos:</strong> la web envía correos automáticos
            (bienvenida, cambios en una reserva, códigos para cambiar la
            contraseña) desde tsinghe.fusion.demo@gmail.com.
          </li>
        </ul>
        <p>
          No se usan los datos para publicidad, no se venden ni se crean
          perfiles comerciales.
        </p>

        <p>
          <strong>3. BASE LEGAL</strong>
          <br />
          Tu consentimiento al registrarte y usar la demo. Puedes retirarlo en
          cualquier momento pidiendo que se borre tu cuenta.
        </p>

        <p>
          <strong>4. DÓNDE SE GUARDAN</strong>
          <br />
          En los servicios de <strong>Firebase y Google Cloud</strong> (Google),
          que actúa como encargado del tratamiento, y en Gmail para el envío de
          correos. Google puede tratar datos fuera de la Unión Europea con las
          garantías del Marco de Privacidad de Datos UE-EE. UU. y las cláusulas
          contractuales tipo. No se ceden datos a nadie más.
        </p>

        <p>
          <strong>5. CUÁNTO TIEMPO</strong>
          <br />
          Mientras la demo esté activa o hasta que pidas que se borren. Los
          autores pueden borrar los datos de prueba en cualquier momento, y se
          borrarán todos si la demo se cierra.
        </p>

        <p>
          <strong>6. TUS DERECHOS</strong>
          <br />
          Puedes pedir acceso, corrección o borrado de tus datos, limitar u
          oponerte a su uso, o pedir una copia, escribiendo a
          tsinghe.fusion.demo@gmail.com. Si crees que no se han respetado tus
          derechos, puedes reclamar ante la Agencia Española de Protección de
          Datos (www.aepd.es).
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

export default PoliticaPrivacidad;
