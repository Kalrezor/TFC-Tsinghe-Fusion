# Tsinghe Cocina Fusión · Digitalización del restaurante

Aplicación web para digitalizar la gestión de un restaurante de cocina fusión: carta online, reservas, gestión de mesas y panel de administración.

Trabajo de Fin de Ciclo (TFC) del ciclo de **Desarrollo de Aplicaciones Multiplataforma (DAM)**.

> **Proyecto de demostración.** No es la web oficial de ningún restaurante ni se usa con clientes reales: las reservas, ofertas y datos de contacto son de prueba. El nombre "Tsinghe" y la carta se usan solo para dar contexto realista a la demo.

## Funcionalidades

**Público**

- Página de inicio y carta online con buscador, ficha de cada plato y filtro para excluir alérgenos.
- Registro e inicio de sesión con email y contraseña o con Google, y recuperación de contraseña por correo.
- Aviso legal, política de privacidad y banner de consentimiento de cookies.

**Comensal**

- Reserva de mesa y consulta de sus reservas, con confirmación por correo.
- Perfil de usuario.
- Calculadora para dividir la cuenta.
- Chatbot que responde sobre la carta, las ofertas y las reservas con los datos de Firestore.

**Administrador**

- Gestión de la carta: platos, categorías, alérgenos e imágenes.
- Gestión de mesas, aforo y asignación de mesas a reservas, incluida la unión de mesas.
- Gestión de todas las reservas, con filtros y cambio de estado. El cliente recibe un correo cuando su reserva se confirma o se cancela.
- Gestión de ofertas con imagen y pop-up.
- Activación del chatbot por rol.

## Tecnologías

| Parte         | Tecnología                                              |
| ------------- | ------------------------------------------------------- |
| Frontend      | React 18, React Router, Vite, CSS Modules, Tailwind CSS |
| Backend       | Firebase Cloud Functions (Node.js)                      |
| Base de datos | Cloud Firestore                                         |
| Autenticación | Firebase Authentication (email y Google)                |
| Correo        | Nodemailer (Gmail)                                      |
| Despliegue    | Firebase Hosting y GitHub Actions                       |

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

| Variable                        | Descripción                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `VITE_FIREBASE_API_KEY`         | API key de la app web de Firebase                                                            |
| `VITE_RESTAURANT_SUPPORT_PHONE` | Teléfono de contacto de demo que muestran el chatbot y el aviso de grupos grandes (opcional) |

Las Cloud Functions envían los correos con una cuenta de Gmail:

- `GMAIL_USER`: dirección de la cuenta, en `functions/.env` (ver `functions/.env.example`).
- `GMAIL_APP_PASSWORD`: contraseña de aplicación, guardada en Secret Manager con `firebase functions:secrets:set GMAIL_APP_PASSWORD`.

### Scripts

| Comando             | Descripción                         |
| ------------------- | ----------------------------------- |
| `npm run dev`       | Servidor de desarrollo              |
| `npm run build`     | Build de producción en `dist/`      |
| `npm run preview`   | Previsualiza el build               |
| `npm run lint`      | ESLint                              |
| `npm run emulators` | Emuladores de Firestore y Functions |

## Despliegue

Cada push a `main` compila y despliega la web en Firebase Hosting con GitHub Actions. Hay que configurar estos _secrets_ en el repositorio:
`FIREBASE_SERVICE_ACCOUNT` y `VITE_FIREBASE_API_KEY`.

Las Cloud Functions se despliegan aparte. Las que se llaman desde la web solo aceptan peticiones de la propia web, comprueban la sesión del usuario y leen los datos de Firestore en vez de fiarse de lo que envía el navegador:

```bash
cd functions && npm install && firebase deploy --only functions
```

## Documentación

- [Manual de usuario](docs/MANUAL_USUARIO.md)

## Equipo y autoría

[![Angel](https://img.shields.io/badge/Angel-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AngelCastillo27) [![Juan Carlos](https://img.shields.io/badge/Juan_Carlos-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/juanCarlosMartinezZevallos) [![Alejandro](https://img.shields.io/badge/Alejandro-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Kalrezor)

- **Versión del TFC (abril–junio de 2026):** desarrollada en equipo por Alejandro Caloto, Angel Castillo y Juan Carlos Martínez Zevallos, y presentada en junio de 2026. Se conserva tal cual en la etiqueta [`v1.0-tfc`](../../tree/v1.0-tfc); las contribuciones de cada miembro están en el historial de commits.
- **Mantenimiento posterior (desde diciembre de 2026):** correcciones, seguridad, rendimiento y limpieza del código, por Alejandro Caloto, partiendo del trabajo del equipo.

### Recursos

- Las imágenes y los vídeos de la web se generaron con IA por los tres miembros del equipo.
- El nombre del restaurante y la carta se usan solo con fines de demostración.

## Licencia

[PolyForm Noncommercial 1.0.0](LICENSE): se puede ver, estudiar y probar el código, siempre conservando el aviso de autoría, pero **no se permite ningún uso comercial**, como venderlo, cobrar por él o usarlo para un negocio real. Para cualquier otro uso, contacta con los autores.
