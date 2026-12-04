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
| Correo | Nodemailer (Gmail) |
| IA | Google Gemini |
| Despliegue | Firebase Hosting y GitHub Actions |

## Estructura

```
├── src/
│   ├── pages/
│   │   ├── public/       # Inicio, carta, login, registro, recuperar contraseña
│   │   ├── legal/        # Aviso legal, privacidad y cookies
│   │   ├── comensal/     # Reservas del comensal
│   │   ├── admin/        # Carta, ofertas, mesas y reservas (administración)
│   │   └── dashboard/    # Panel común con menú lateral según el rol
│   ├── components/       # Componentes compartidos (navegación, chatbot, footer…)
│   ├── services/         # Acceso a Firestore y lógica de negocio
│   ├── hooks/            # Hooks personalizados (sesión, reservas, mesas…)
│   ├── styles/           # Estilos globales; cada componente lleva su .module.css al lado
│   └── firebase/         # Inicialización de Firebase
├── functions/         # Cloud Functions (correos, reservas, usuarios…)
├── public/            # Recursos estáticos (iconos de alérgenos, favicon)
├── docs/              # Manual de usuario
├── firebase/          # Reglas de seguridad de Firestore y Storage, índices
└── firebase.json      # Configuración de Firebase
```

## Puesta en marcha

Requisitos: Node.js 22 LTS y [Firebase CLI](https://firebase.google.com/docs/cli).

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

Las Cloud Functions envían los correos con una cuenta de Gmail:

- `GMAIL_USER`: dirección de la cuenta, en `functions/.env` (ver `functions/.env.example`).
- `GMAIL_APP_PASSWORD`: contraseña de aplicación, guardada en Secret Manager con `firebase functions:secrets:set GMAIL_APP_PASSWORD`.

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
`FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_API_KEY`, `VITE_GEMINI_API_KEY` y `VITE_GOOGLE_CLIENT_ID`.

Las Cloud Functions se despliegan aparte. Las que se llaman desde la web solo aceptan peticiones de la propia web, comprueban la sesión del usuario y leen los datos de Firestore en vez de fiarse de lo que envía el navegador:

```bash
cd functions && npm install && firebase deploy --only functions
```

## Documentación

- [Manual de usuario](docs/MANUAL_USUARIO.md)

## Licencia

Distribuido bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).

## Equipo

[![Angel](https://img.shields.io/badge/Angel-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AngelCastillo27) [![Juan Carlos](https://img.shields.io/badge/Juan_Carlos-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/juanCarlosMartinezZevallos) [![Alejandro](https://img.shields.io/badge/Alejandro-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Kalrezor)

La aplicación se desarrolló en equipo entre abril y junio de 2026 como Trabajo de Fin de Ciclo; las contribuciones de cada miembro están en el historial de commits. Actualmente se están corrigiendo errores de seguridad y de funcionamiento.
