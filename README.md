# Tsinghe Cocina Fusión · Digitalización de un restaurante

Aplicación web para digitalizar un restaurante de cocina fusión: carta online con alérgenos, reservas con aviso por correo, gestión de mesas y un panel de administración. Hecha con React y Firebase.

Trabajo de Fin de Ciclo (TFC) del ciclo de **Desarrollo de Aplicaciones Multiplataforma (DAM)**.

**[Ver la demo online](https://digitalizacion-tsinge-fusion.web.app)**

> **Proyecto de demostración.** No es la web oficial de ningún restaurante ni se usa con clientes reales: las reservas, ofertas y datos de contacto son de prueba. El nombre "Tsinghe" y la carta se usan solo para dar contexto realista a la demo.

![Página de inicio](docs/capturas/inicio.webp)

<table>
  <tr>
    <td width="50%" align="center"><b>Carta: ficha de un plato con sus alérgenos</b></td>
    <td width="50%" align="center"><b>Chatbot con los datos de la app</b></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/carta.webp" alt="Ficha de un plato de la carta con su precio y alérgenos"></td>
    <td><img src="docs/capturas/chatbot.webp" alt="Chatbot respondiendo con las próximas reservas del comensal y las ofertas"></td>
  </tr>
  <tr>
    <td align="center"><b>Gestión de reservas (administrador)</b></td>
    <td align="center"><b>Gestión de mesas</b></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/admin-reservas.webp" alt="Panel del administrador con las reservas del turno de cena"></td>
    <td><img src="docs/capturas/mesas.webp" alt="Listado de mesas con su capacidad y estado"></td>
  </tr>
  <tr>
    <td align="center"><b>Reserva desde el móvil</b></td>
    <td align="center"><b>Correo de reserva confirmada</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/capturas/reserva-movil.webp" alt="Formulario de reserva del comensal en un móvil" width="260"></td>
    <td align="center"><img src="docs/capturas/correo.webp" alt="Correo que recibe el cliente cuando se confirma su reserva"></td>
  </tr>
</table>

## Funcionalidades

**Público**

- Página de inicio y carta online con buscador, ficha de cada plato y filtro para excluir alérgenos.
- Registro e inicio de sesión con email y contraseña o con Google, confirmación del email y recuperación de contraseña por correo.
- Aviso legal, política de privacidad y aviso de cookies técnicas.

**Comensal**

- Reserva de mesa (hasta 30 días vista) y consulta o cancelación de sus reservas, con aviso por correo cuando se confirman o se cancelan.
- Perfil de usuario.
- Calculadora para dividir la cuenta.
- Chatbot que responde sobre la carta, las ofertas y sus reservas con los datos de Firestore.

**Administrador**

- Gestión de la carta: platos, categorías, alérgenos e imágenes (se comprimen en el navegador antes de subirlas).
- Gestión de mesas, disponibilidad por turno y asignación de mesas a reservas, incluida la unión de mesas.
- Gestión de todas las reservas, con filtros y cambio de estado.
- Gestión de ofertas con imagen y pop-up en la página de inicio.
- Activación del chatbot.

La web está adaptada a móvil, tablet y escritorio. El uso paso a paso está en el [manual de usuario](docs/MANUAL_USUARIO.md).

## Seguridad

- **Reglas de Firestore y Storage** ([`firebase/`](firebase/)): cada usuario solo lee sus propios datos y reservas; un comensal no puede darse permisos de administrador; las reservas se validan en el servidor (fechas, horarios, número de personas y campos permitidos).
- **Cloud Functions**: solo aceptan peticiones de la propia web, comprueban la sesión del usuario y leen los datos de Firestore en vez de fiarse de lo que envía el navegador.
- **Secretos fuera del código**: la contraseña del correo está en Secret Manager y las claves en variables de entorno que no se suben al repositorio.
- **Chatbot sin IA externa**: responde con reglas y los datos que el usuario ya puede leer, con límites de longitud y de mensajes por minuto.

## Tecnologías

| Parte         | Tecnología                                              |
| ------------- | ------------------------------------------------------- |
| Frontend      | React 18, React Router, Vite, CSS Modules, Tailwind CSS |
| Backend       | Firebase Cloud Functions (Node.js)                      |
| Base de datos | Cloud Firestore                                         |
| Archivos      | Cloud Storage para Firebase                             |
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
│   └── firebase/         # Configuración de Firebase
├── functions/            # Cloud Functions (correos, reservas, usuarios, imágenes)
├── firebase/             # Reglas de seguridad de Firestore y Storage, índices
├── demo/                 # Datos de ejemplo y carga para el modo demo
├── public/               # Imágenes y vídeos de la web, favicon
├── docs/                 # Manual de usuario y capturas
└── firebase.json         # Configuración de Firebase y de los emuladores
```

## Probar el proyecto

### Opción 1: la demo online

[digitalizacion-tsinge-fusion.web.app](https://digitalizacion-tsinge-fusion.web.app): puedes ver la carta y registrarte como comensal para hacer reservas de prueba.

### Opción 2: en local, sin cuenta de Firebase

Con los emuladores de Firebase y datos de ejemplo: la carta, mesas, reservas y dos usuarios de prueba. Requisitos: Node.js 22 o superior, [Firebase CLI](https://firebase.google.com/docs/cli) y Java 21.

```bash
git clone https://github.com/Kalrezor/TFC-Tsinghe-Fusion.git
cd TFC-Tsinghe-Fusion
npm install
cd functions && npm install && cd ..
npm run demo
```

Abre [localhost:5173](http://localhost:5173) y entra con uno de estos usuarios:

| Usuario                | Contraseña | Rol           |
| ---------------------- | ---------- | ------------- |
| `admin@example.com`    | `demo1234` | Administrador |
| `comensal@example.com` | `demo1234` | Comensal      |

- Los datos viven solo en los emuladores: se vuelven a cargar cada vez que se arranca y se pierden al pararlo (`Ctrl+C`).
- Los correos no se envían: las funciones lo anotan en la consola y en la interfaz de los emuladores ([localhost:4000](http://localhost:4000)).
- Al arrancar sale un aviso de que no se puede leer `GMAIL_APP_PASSWORD` de Secret Manager. Es normal: en la demo no se usa.
- Las fotos de la carta se cargan desde la demo online.

### Opción 3: con tu propio proyecto de Firebase

1. Crea un proyecto en la [consola de Firebase](https://console.firebase.google.com) con Authentication (email y Google), Firestore, Storage y Functions (plan Blaze).
2. Copia `.env.example` a `.env` y rellena la configuración de la app web (Configuración del proyecto > Tus apps).
3. Cambia el id del proyecto en `.firebaserc` y añade la dirección de tu web a `APP_URL` y `ALLOWED_ORIGINS` en `functions/lib/http.js`.
4. Despliega reglas, índices y funciones:
   ```bash
   firebase deploy --only firestore,storage,functions
   ```
5. Correo: pon la cuenta de Gmail en `functions/.env` (ver `functions/.env.example`) y su contraseña de aplicación con `firebase functions:secrets:set GMAIL_APP_PASSWORD`.
6. Arranca la web con `npm run dev`, regístrate y, para tener un administrador, cambia `role` a `"admin"` en tu documento de `users` desde la consola de Firestore.

### Variables de entorno

| Variable                        | Descripción                                                              |
| ------------------------------- | ------------------------------------------------------------------------ |
| `VITE_FIREBASE_*`               | Configuración de la app web de Firebase (ver `.env.example`)             |
| `VITE_RESTAURANT_SUPPORT_PHONE` | Teléfono que muestran el chatbot y el aviso de grupos grandes (opcional) |

### Scripts

| Comando           | Descripción                                       |
| ----------------- | ------------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo                            |
| `npm run demo`    | Emuladores con datos de ejemplo y la web en local |
| `npm run build`   | Build de producción en `dist/`                    |
| `npm run preview` | Previsualiza el build                             |
| `npm run lint`    | ESLint                                            |
| `npm run format`  | Prettier                                          |

## Despliegue

Cada push a `main` compila y despliega la web en Firebase Hosting con GitHub Actions (secrets `FIREBASE_SERVICE_ACCOUNT` y `VITE_FIREBASE_API_KEY`). Las reglas y las Cloud Functions se despliegan aparte con `firebase deploy --only firestore,storage,functions`.

## Equipo y autoría

[![Angel](https://img.shields.io/badge/Angel-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AngelCastillo27) [![Juan Carlos](https://img.shields.io/badge/Juan_Carlos-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/juanCarlosMartinezZevallos) [![Alejandro](https://img.shields.io/badge/Alejandro-161b22?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Kalrezor)

- **Versión del TFC (abril–junio de 2026):** desarrollada en equipo por Alejandro Caloto, Angel Castillo y Juan Carlos Martínez Zevallos, y presentada en junio de 2026. Se conserva tal cual en la etiqueta [`v1.0-tfc`](../../tree/v1.0-tfc); las contribuciones de cada miembro están en el historial de commits.
- **Mantenimiento posterior (desde diciembre de 2026):** seguridad, correcciones, rendimiento, adaptación a móvil, modo demo y limpieza del código, por Alejandro Caloto, partiendo del trabajo del equipo.

### Recursos

- Las imágenes y los vídeos de la web se generaron con IA por los tres miembros del equipo.
- El nombre del restaurante y la carta se usan solo con fines de demostración.

## Licencia

[PolyForm Noncommercial 1.0.0](LICENSE): se puede ver, estudiar y probar el código, siempre conservando el aviso de autoría, pero **no se permite ningún uso comercial**, como venderlo, cobrar por él o usarlo para un negocio real. Para cualquier otro uso, contacta con los autores.
