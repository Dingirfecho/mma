# Dónde Entreno

Guía de gimnasios de MMA, jiu jitsu, boxeo y artes marciales de CABA y Gran Buenos Aires. Va a vivir en artesmarciales.fit.

La Cueva Dojo (Av. Gaona 3198) aparece siempre primera, con cualquier filtro.

## Verla

No hay que compilar nada, pero la página usa módulos y necesita un servidor:

```
python3 -m http.server 8000
```

Después, abrir `http://localhost:8000/apps/web/`.

## Qué hace

- Muestra la ciudad como una maqueta isométrica con las avenidas, el río y los barrios reales. Cada gimnasio tiene su edificio y se llega caminando.
- Empieza en la puerta de La Cueva, donde recibe Fede.
- Tiene un creador de personajes con ropa de artes marciales y razas de fantasía y del folklore japonés, coreano y chino.
- La guía busca por nombre, barrio, calle, zona o disciplina.
- "¿Qué me conviene entrenar?" hace tres preguntas y recomienda un arte marcial, explica por qué y dice dónde, con La Cueva primero. Se puede enlazar directo con `#elegir`.
- "Cerca mío" ordena por distancia en línea recta. La ubicación no sale del dispositivo.
- Guarda favoritos y lugares donde ya se entrenó. Se exportan como imagen o como copia para otro equipo.
- La música es original y se sintetiza en el navegador.
- Cada lugar tiene su enlace para compartir (`#la-cueva`) y dice de dónde salió el dato.
- Está en español, inglés, portugués, francés, griego e hindi.

## Qué tan confiable es cada dato

| Marca | Qué significa |
|---|---|
| Cotejado | Está en la web del propio gimnasio o en dos fuentes distintas |
| En una guía | Figura en una sola guía de gimnasios |
| Sin confirmar | Viene de Overture Maps, casi siempre de una página pública de Facebook |

La disciplina de los lugares sin confirmar se dedujo del nombre o del rubro. Cuando no se pudo, la ficha pide preguntar.

## Apps de iPhone y Android

Son la misma web, empaquetada con Capacitor (`apps/app`, `apps/ios`, `apps/android`). Cómo publicarlas: `PUBLICAR.md`. Qué responder en cada formulario: `store/FICHAS.md`. Las capturas y los íconos se rehacen con `store/make-screenshots.cjs` y `apps/app/make-assets.cjs`.

## Cambiar los datos

- `scripts/lacueva.json`: ficha y horarios de La Cueva.
- `scripts/curado.json`: los gimnasios cotejados a mano, los que hay que excluir y las disciplinas corregidas.
- `apps/web/js/config.js`: nombre y dominio.
- `apps/web/js/guide.js`: Fede y el número de WhatsApp.
- `apps/web/js/pick.js`: qué artes se recomiendan para cada motivo. Los textos están en `pick`, en cada idioma.
- `apps/web/js/beings.js`: las razas. `wardrobe.js` y `people.js`: la ropa.
- `apps/web/js/i18n/`: los textos. `node scripts/check-i18n.mjs` avisa si falta algo en algún idioma.

Después de tocar los dos primeros hay que rehacer los datos. La primera vez baja la zona desde Overture Maps:

```
pip install pyarrow shapely
python3 scripts/build_data.py /tmp/overture
python3 scripts/build_world.py /tmp/overture
```

La ciudad de cerca (calles con nombre, manzanas, alturas y árboles) está en `apps/web/data/ciudad/`, un archivo cada 1200 metros. Se rehace con estos dos pasos, que tardan alrededor de una hora:

```
pip install rasterio pyproj numpy
python3 scripts/fetch_city.py /tmp/ov
python3 scripts/build_city.py /tmp/ov
```

Qué es real y qué no: las calles, sus nombres, las manzanas, la altura de cada medio lote y los árboles salen de datos medidos. Los colores, las fachadas, los techos, los autos y la gente son ilustrativos. La excepción es la puerta de La Cueva: su cartel sale de una foto (`apps/web/img/la-cueva.webp`).

## Fuentes

- Lugares, límites y avenidas: [Overture Maps](https://overturemaps.org), versión 2026-12-16, con datos de Meta, Foursquare, Microsoft y © OpenStreetMap contributors (ODbL).
- Edificios: [Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/), de Google, año 2023 (CC BY 4.0). Alturas medidas en fotos satelitales, adaptadas a medio lote.
- Árboles: High Resolution Canopy Height Maps, de Meta y World Resources Institute (CC BY 4.0).
- Webs de los gimnasios: La Cueva, Breakers MMA, MMA GOA, United Fight Center, PFC, Sukata, KMT, Club Center y Fusion Gym.
- Guías: Wellhub, dondepracticar.com.ar, bjj.space, matdrop.com, gimnasios.com y la lista de escuelas de mmaargentina.com.ar.
- Tipografías: Alegreya y Tiro Devanagari Hindi (OFL). Gráficos: three.js (MIT).
