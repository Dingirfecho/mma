# Cómo publicar Dónde Entreno

Las dos apps salen de la misma web (`apps/web`) y llevan todo adentro. Los números de versión están en `apps/app/package.json`; el número de build sube solo en cada envío.

- Id de la app: `fit.artesmarciales.dondeentreno`. Lo confirmaste el 24 de diciembre de 2026. **No se puede cambiar después del primer envío.**
- Nombre en las tiendas y bajo el ícono: `Dónde Entreno`.

## Todo desde GitHub, solo con el navegador

No hace falta ninguna Mac. Las claves se cargan en [Settings → Secrets and variables → Actions](https://github.com/Dingirfecho/mma/settings/secrets/actions), con *New repository secret*. Nunca se pegan en un chat ni se suben al repo.

**1. Claves de Apple.** La misma clave de rol **Admin** que usa la Maratón de la Muzza sirve para todas las apps. Con rol App Manager falla la firma.

| Secret | Qué es |
|---|---|
| `APPLE_APP_STORE` | todo el texto del archivo `.p8` |
| `APPLE_KEY_ID`, `APPLE_ISSUER_ID` | en [App Store Connect, Integrations](https://appstoreconnect.apple.com/access/integrations/api) |
| `APPLE_TEAM_ID` | en [developer.apple.com, Membership](https://developer.apple.com/account#MembershipDetailsCard) |

**2. Clave de Android.**

1. Cargar `ANDROID_KEYSTORE_PASSWORD`: una contraseña nueva de 20 caracteres o más, hecha y guardada en un gestor de contraseñas.
2. Correr **Crear clave de Android** en *Actions*, una sola vez.
3. Al pie de la ejecución, descargar `clave-android`. Cargar todo el texto de `ANDROID_KEYSTORE.txt` como `ANDROID_KEYSTORE` y guardar el `.jks`.
4. Borrar el archivo `clave-android` de la ejecución. El repo es público: el archivo está cifrado con la contraseña, pero no hace falta dejarlo.

**3. Crear la app en cada tienda.** Es lo único que Apple y Google piden hacer a mano.

- App Store Connect: *Apps*, botón +, con el identificador de arriba. Si no aparece en la lista, correr antes **Cargar ficha de Apple**: lo registra.
- Play Console: *Crear app*.

**4. Correr los envíos** en *Actions*.

- **Publicar apps**, iPhone: firma y sube a TestFlight. Android, la primera vez: desmarcar *Subir a Google Play*, descargar `android-aab` y subirlo a mano en *Prueba interna*.
- **Cargar ficha de Apple**: abre la versión nueva si la anterior ya está publicada, y carga textos, novedades, capturas, categoría, precio, países (todos menos China) y el último build. No envía a revisión.
- **Cargar notas de Apple**: las respuestas para quien revisa, desde `store/notas-apple.txt`. También dice en qué estado está la versión.
- **Enviar a revisión de Apple**: manda la versión preparada. Solo con el sí de Fede.
- **Cargar ficha de Google Play**: textos, imágenes y contacto. Necesita `GOOGLE_PLAY_STORE` (el JSON de la cuenta de servicio) y que esa cuenta tenga permiso sobre esta app.

Si la cuenta de Play es **personal y creada después del 13 de noviembre de 2023**, Google exige una prueba cerrada con al menos 12 personas durante 14 días seguidos antes de publicar ([regla de Google](https://support.google.com/googleplay/android-developer/answer/14151465)).

Desde una Mac, `scripts/cargar-claves-apple.sh`, `scripts/crear-clave-android.sh` y `scripts/enviar-iphone.sh` hacen lo mismo.

## Qué poner en las fichas

| Campo | Dónde está |
|---|---|
| Textos en los seis idiomas | `store/texts/` |
| Capturas de iPhone (6,9"), iPad (13") y Android | `store/screenshots/<idioma>/` |
| Ícono y banner de Google Play | `store/play-icon-512.png`, `store/play-banner-1024x500.png` |

Todas las respuestas de los formularios, campo por campo, están en `store/FICHAS.md`.

## Probar sin las tiendas

Cada pull request compila las dos apps (**Compilar**, en Actions). Al pie de la ejecución queda `donde-entreno-prueba-android`, un `.apk` que se instala directo en un teléfono Android.

En la Mac, con Node 24, Xcode y Android Studio:

    cd apps/app
    npm install
    npm run ios       # o: npm run android
