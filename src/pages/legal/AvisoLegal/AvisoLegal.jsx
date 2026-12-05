import React from "react";
import { Link, useNavigate } from "react-router-dom";
import styles from "./AvisoLegal.module.css";

const AvisoLegal = () => {
  const navigate = useNavigate();

  return (
    <main className="editorial-legal-page">
      <div className="editorial-legal-card">
        <h1>Aviso Legal</h1>

        <div className={styles.academicNotice}>
          <strong>Proyecto de demostración.</strong> Esta web es la demo de un
          Trabajo de Fin de Ciclo (TFC) del ciclo de Desarrollo de Aplicaciones
          Multiplataforma (DAM). No es la web oficial de ningún restaurante, no
          vende nada y no presta servicios reales: las reservas que se hacen
          aquí no llegan a ningún restaurante.
        </div>

        <p>
          <strong>1. QUIÉN ESTÁ DETRÁS DE ESTA WEB</strong>
          <br />
          Esta web no pertenece a ninguna empresa. Es un proyecto académico y
          personal de sus autores:
        </p>
        <ul>
          <li>
            <strong>Versión del TFC (abril-junio de 2026):</strong> Alejandro
            Caloto, Angel Castillo y Juan Carlos Martínez Zevallos.
          </li>
          <li>
            <strong>Mantenimiento posterior (desde diciembre de 2026):</strong>{" "}
            Alejandro Caloto.
          </li>
          <li>
            <strong>Contacto:</strong> tsinghe.fusion.demo@gmail.com
          </li>
        </ul>

        <p>
          <strong>2. EL RESTAURANTE</strong>
          <br />
          El nombre "Tsinghe Cocina Fusión" y la carta se usan solo para dar a
          la demo un contexto realista. Esta web no tiene relación comercial con
          ningún restaurante ni habla en su nombre. Los precios, ofertas,
          horarios y datos de contacto que aparecen son de prueba.
        </p>

        <p>
          <strong>3. USO DE LA DEMO</strong>
          <br />
          Puedes registrarte y probar las funciones (carta, reservas, perfil).
          Te pedimos que no introduzcas datos sensibles y que no uses la web
          para:
        </p>
        <ol>
          <li>Actividades ilícitas o contrarias a la buena fe.</li>
          <li>Publicar contenidos ofensivos o que vulneren derechos ajenos.</li>
          <li>
            Intentar dañar o saturar el sistema, o acceder a datos de otros
            usuarios.
          </li>
        </ol>
        <p>
          Los autores pueden borrar cuentas, reservas o datos de prueba, o
          cerrar la demo, en cualquier momento y sin previo aviso.
        </p>

        <p>
          <strong>4. PROTECCIÓN DE DATOS</strong>
          <br />
          Los datos que se introducen en la demo se tratan como se explica en la{" "}
          <Link to="/politica-privacidad">Política de Privacidad</Link>.
        </p>

        <p>
          <strong>5. PROPIEDAD INTELECTUAL</strong>
          <br />
          El código de la web es de sus autores y se publica bajo la licencia{" "}
          <strong>PolyForm Noncommercial 1.0.0</strong>: se puede ver, estudiar
          y probar conservando el aviso de autoría, pero no está permitido
          ningún uso comercial (venderlo, cobrar por él o usarlo para un negocio
          real) sin permiso de los autores.
        </p>
        <p>
          Las imágenes y los vídeos de la web los generaron con inteligencia
          artificial los tres miembros del equipo para este proyecto.
        </p>

        <p>
          <strong>6. SIN GARANTÍAS</strong>
          <br />
          La demo se ofrece tal cual, con fines de aprendizaje y portfolio.
          Puede tener errores, dejar de estar disponible o perder datos, y los
          autores no responden de los daños que eso pueda causar.
        </p>

        <p>
          <strong>7. ENLACES</strong>
          <br />
          Si la web enlaza a otros sitios, los autores no controlan esos sitios
          ni responden de su contenido.
        </p>

        <p>
          <strong>8. CAMBIOS Y LEGISLACIÓN</strong>
          <br />
          Este aviso puede cambiar cuando cambie el proyecto; la versión válida
          es la que se ve en esta página. Se rige por la legislación española.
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

export default AvisoLegal;
