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

- Busca por nombre, barrio, calle, zona o disciplina, en una lista y en un mapa propio.
- "Cerca mío" ordena por distancia en línea recta. La ubicación no sale del navegador.
- Cada lugar tiene su enlace para compartir (`#la-cueva`) y dice de dónde salió el dato.
- Está en español, inglés, portugués, francés, griego e hindi.

## Qué tan confiable es cada dato

| Marca | Qué significa |
|---|---|
| Cotejado | Está en la web del propio gimnasio o en dos fuentes distintas |
| En una guía | Figura en una sola guía de gimnasios |
| Sin confirmar | Viene de Overture Maps, casi siempre de una página pública de Facebook |

La disciplina de los lugares sin confirmar se dedujo del nombre o del rubro. Cuando no se pudo, la ficha pide preguntar.

## Cambiar los datos

- `scripts/lacueva.json`: ficha y horarios de La Cueva.
- `scripts/curado.json`: los gimnasios cotejados a mano, los que hay que excluir y las disciplinas corregidas.
- `apps/web/js/config.js`: nombre y dominio.
- `apps/web/js/i18n/`: los textos. `node scripts/check-i18n.mjs` avisa si falta algo en algún idioma.

Después de tocar los dos primeros hay que rehacer los datos. La primera vez baja la zona desde Overture Maps:

```
pip install pyarrow shapely
python3 scripts/build_data.py /tmp/overture
```

## Fuentes

- Lugares, límites y avenidas: [Overture Maps](https://overturemaps.org), versión 2026-12-16, con datos de Meta, Foursquare, Microsoft y © OpenStreetMap contributors (ODbL).
- Webs de los gimnasios: La Cueva, Breakers MMA, MMA GOA, United Fight Center, PFC, Sukata, KMT, Club Center y Fusion Gym.
- Guías: Wellhub, dondepracticar.com.ar, bjj.space, matdrop.com, gimnasios.com y la lista de escuelas de mmaargentina.com.ar.
- Tipografías: Sofia Sans y Khand (OFL).
