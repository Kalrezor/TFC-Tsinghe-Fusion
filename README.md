# Tsinghe Cocina Fusión · Digitalización del restaurante

Aplicación web para digitalizar la gestión de un restaurante de cocina fusión: carta online, reservas, gestión de mesas y panel de administración.

Trabajo de Fin de Ciclo (TFC) del ciclo de **Desarrollo de Aplicaciones Multiplataforma (DAM)**.

## Funcionalidades

**Público**
- Página de inicio y carta online con buscador, ficha de cada plato y filtro para excluir alérgenos.
- Registro e inicio de sesión con email y contraseña o con Google, y recuperación de contraseña por correo.
- Aviso legal, política de privacidad y banner de consentimiento de cookies.

**Comensal**
- Reserva de mesa y consulta de sus reservas, con confirmación por correo.
- Perfil de usuario.
- Calculadora para dividir la cuenta.
- Chatbot con IA (Google Gemini) que responde sobre la carta y las reservas.

**Administrador**
- Gestión de la carta: platos, categorías, alérgenos e imágenes.
- Gestión de mesas, aforo y asignación de mesas a reservas, incluida la unión de mesas.
- Gestión de todas las reservas, con filtros y cambio de estado. El cliente recibe un correo cuando su reserva se confirma o se cancela.
- Gestión de ofertas con imagen y pop-up.
- Activación del chatbot por rol.

## Tecnologías

| Parte | Tecnología |
| --- | --- |
| Frontend | React 18, React Router, Vite, CSS Modules, Tailwind CSS |
| Backend | Firebase Cloud Functions (Node.js) |
| Base de datos | Cloud Firestore |
| Autenticación | Firebase Authentication (email y Google) |
| Correo | Nodemailer y Resend |
| IA | Google Gemini |
| Despliegue | Firebase Hosting y GitHub Actions |

## Estructura

```
├── src/
│   ├── components/    # Componentes reutilizables
│   ├── pages/         # Vistas (públicas, comensal y administración)
│   ├── services/      # Acceso a Firestore y lógica de negocio
│   ├── hooks/         # Hooks personalizados (sesión, reservas, mesas…)
│   ├── styles/        # Estilos globales, temas, vistas y módulos CSS
│   └── firebase/      # Inicialización de Firebase
├── functions/         # Cloud Functions (correos, reservas, usuarios…)
├── public/            # Recursos estáticos (iconos de alérgenos, favicon)
├── docs/              # Manual de usuario
├── firestore.rules    # Reglas de seguridad de Firestore
└── firebase.json      # Configuración de Firebase
```

## Puesta en marcha

Requisitos: Node.js 20 o superior y [Firebase CLI](https://firebase.google.com/docs/cli).

```bash
git clone <url-del-repositorio>
cd TFC-Digitalizacion-Tsinghe-Fusion
npm install
cp .env.example .env    # rellena las variables
npm run dev
```

### Variables de entorno

| Variable | Descripción |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | API key de la app web de Firebase |
| `VITE_GEMINI_API_KEY` | API key de Google AI Studio para el chatbot |
| `VITE_GEMINI_MODEL` | Modelo de Gemini que usa el chatbot |
| `VITE_GOOGLE_CLIENT_ID` | Client ID de OAuth para el inicio de sesión con Google |
| `VITE_RESTAURANT_SUPPORT_PHONE` | Teléfono de contacto que muestra el chatbot |

Las Cloud Functions usan `GMAIL_USER` y `GMAIL_PASS` para enviar correos.

### Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Previsualiza el build |
| `npm run lint` | ESLint |
| `npm run emulators` | Emuladores de Firestore y Functions |

## Despliegue

Cada push a `main` compila y despliega la web en Firebase Hosting con GitHub Actions. Hay que configurar estos *secrets* en el repositorio:
`FIREBASE_SERVICE_ACCOUNT_DIGITALIZACION_TSINGE_FUSION`, `VITE_FIREBASE_API_KEY`, `VITE_GEMINI_API_KEY` y `VITE_GOOGLE_CLIENT_ID`.

Las Cloud Functions se despliegan aparte:

```bash
cd functions && npm install && firebase deploy --only functions
```

## Documentación

- [Manual de usuario](docs/MANUAL_USUARIO.md)

## Autores

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/Kalrezor">
        <img src="https://github.com/Kalrezor.png?size=100" width="100" alt="Kalrezor" /><br />
        <b>Kalrezor</b>
      </a><br />
      Alejandro Caloto
    </td>
    <td align="center">
      <a href="https://github.com/AngelCastillo27">
        <img src="https://github.com/AngelCastillo27.png?size=100" width="100" alt="AngelCastillo27" /><br />
        <b>AngelCastillo27</b>
      </a><br />
      Angel Castillo
    </td>
    <td align="center">
      <a href="https://github.com/juanCarlosMartinezZevallos">
        <img src="https://github.com/juanCarlosMartinezZevallos.png?size=100" width="100" alt="juanCarlosMartinezZevallos" /><br />
        <b>juanCarlosMartinezZevallos</b>
      </a><br />
      Juan Carlos Martínez Zevallos
    </td>
  </tr>
</table>
