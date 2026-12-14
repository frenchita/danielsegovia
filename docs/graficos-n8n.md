# Gráficos en las notas: documentación para el flujo de n8n

Para el agente que mantiene el flujo. Describe un componente nuevo y **opcional** para `content_html` en danielsegovia.com. El endpoint, la autenticación y el resto de los campos no cambian.

## Resumen

- Un gráfico es una **tabla HTML común con una clase**: `<table class="chart-bar">`. El sitio la dibuja; no hay que generar imágenes, SVG ni JavaScript.
- Hay tres tipos: `chart-bar` (barras), `chart-line` (líneas) y `chart-stats` (cifras destacadas).
- **No va un gráfico en cada nota.** Solo cuando hay datos reales que se entienden mejor dibujados. La mayoría de las notas no lleva ninguno.
- Si una tabla no cumple las reglas, **la nota se guarda igual**: ese gráfico queda como tabla común y la respuesta lo explica en `warnings`.

## Qué cambiar en el flujo

1. **Prompt del modelo que redacta:** agregar el bloque de la sección "Texto para el prompt".
2. **Nodos que limpian o transforman el HTML:** si existen, tienen que conservar `class` en `<table>` y el tag `<caption>`.
3. **Traducción al inglés:** repetir el gráfico en las dos versiones, con los textos traducidos y los números en el formato de cada idioma (ver "Números").
4. **Después del POST:** revisar `warnings` en la respuesta. Si trae elementos, registrarlos o avisar. No hace falta reintentar: la nota ya está guardada.

## Cuándo usar cada tipo

| Clase | Para qué | Columnas | Filas de datos |
|---|---|---|---|
| `chart-bar` | Comparar cantidades entre cosas: productos, empresas, países | 2: nombre y valor | 3 a 12 |
| `chart-line` | Mostrar la evolución en el tiempo | 2 a 4: período y de 1 a 3 series | 3 a 36 |
| `chart-stats` | Destacar de 2 a 4 cifras clave | 2 o 3: nombre, cifra y detalle opcional | 2 a 4 |

## Reglas para los tres tipos

1. La clase va en `<table>`, una sola y escrita exactamente como en la lista.
2. `<caption>` es obligatorio: es el título del gráfico.
3. La primera fila es el encabezado, con todas sus celdas en `<th>`.
4. Todas las filas tienen la misma cantidad de celdas. Sin `colspan`, `rowspan` ni tablas anidadas.
5. La primera columna y los valores no pueden estar vacíos. El detalle de `chart-stats` sí puede.

## Números (solo `chart-bar` y `chart-line`)

- **Formato según el idioma de la versión:**

| Versión | Miles | Decimales | Ejemplo |
|---|---|---|---|
| `es` | punto | coma | `1.234,5` |
| `en` | coma | punto | `1,234.5` |

- **Atención:** en español `1.250` es mil doscientos cincuenta, y en inglés `1,250` también. La API no puede detectar ese error si se copia el número sin convertirlo.
- **Un solo número por celda.** No sirven rangos (`10-20`) ni textos (`alto`, `n/d`).
- **La misma unidad en todas las celdas, escrita igual:** `38%`, `US$ 12.000`, `830 ms`. Mezclar `1,2 B` con `800 M` no es válido: hay que convertir todo a la misma escala.
- **`chart-bar` no admite negativos.** `chart-line` sí.
- **Orden:** en `chart-bar`, de mayor a menor, salvo que las categorías tengan un orden propio. En `chart-line`, cronológico y con **períodos parejos**: el sitio separa los puntos a la misma distancia, así que saltearse un año deforma la curva.

En `chart-stats` la cifra es texto libre de hasta 16 caracteres, con al menos un dígito: `-38%`, `US$ 1,2 M`, `3x`. Puede mezclar unidades.

## Ejemplos

Los datos son inventados, solo para mostrar el formato.

**Barras**

```html
<table class="chart-bar">
  <caption>Tiempo de build por herramienta</caption>
  <thead><tr><th>Herramienta</th><th>Tiempo</th></tr></thead>
  <tbody>
    <tr><td>Herramienta A</td><td>1.240 s</td></tr>
    <tr><td>Herramienta B</td><td>830 s</td></tr>
    <tr><td>Herramienta C</td><td>412 s</td></tr>
  </tbody>
</table>
```

**Líneas** (cada columna después de la primera es una serie)

```html
<table class="chart-line">
  <caption>Adopción por tecnología</caption>
  <thead><tr><th>Año</th><th>Opción A</th><th>Opción B</th></tr></thead>
  <tbody>
    <tr><td>2022</td><td>19%</td><td>38%</td></tr>
    <tr><td>2023</td><td>31%</td><td>33,5%</td></tr>
    <tr><td>2024</td><td>44%</td><td>29%</td></tr>
  </tbody>
</table>
```

**Cifras destacadas**

```html
<table class="chart-stats">
  <caption>La migración en números</caption>
  <thead><tr><th>Métrica</th><th>Valor</th><th>Detalle</th></tr></thead>
  <tbody>
    <tr><td>Menos latencia</td><td>-38%</td><td>de 210 a 130 ms</td></tr>
    <tr><td>Ahorro anual</td><td>US$ 1,2 M</td><td>en infraestructura</td></tr>
  </tbody>
</table>
```

## POST completo

`POST https://danielsegovia.com/api/posts`, con `Authorization: Bearer <API_TOKEN>` y `Content-Type: application/json; charset=utf-8`.

```json
{
  "category": "arquitectura",
  "status": "draft",
  "translations": {
    "es": {
      "slug": "ejemplo-de-nota-con-grafico",
      "title": "Ejemplo de nota con un gráfico de barras",
      "excerpt": "Nota de ejemplo que muestra cómo enviar un gráfico de barras dentro del contenido HTML.",
      "tags": ["Rendimiento"],
      "content_html": "<p>La herramienta A tarda el triple que la C, y la diferencia se nota en cada deploy.</p><table class=\"chart-bar\"><caption>Tiempo de build por herramienta</caption><thead><tr><th>Herramienta</th><th>Tiempo</th></tr></thead><tbody><tr><td>Herramienta A</td><td>1.240,5 s</td></tr><tr><td>Herramienta B</td><td>830 s</td></tr><tr><td>Herramienta C</td><td>412 s</td></tr></tbody></table><p>Con builds así de lentos, el equipo deja de desplegar seguido.</p>"
    },
    "en": {
      "slug": "sample-post-with-a-chart",
      "title": "Sample post with a bar chart",
      "excerpt": "Sample post that shows how to send a bar chart inside the HTML content.",
      "tags": ["Performance"],
      "content_html": "<p>Tool A takes three times as long as tool C, and you feel it on every deploy.</p><table class=\"chart-bar\"><caption>Build time by tool</caption><thead><tr><th>Tool</th><th>Time</th></tr></thead><tbody><tr><td>Tool A</td><td>1,240.5 s</td></tr><tr><td>Tool B</td><td>830 s</td></tr><tr><td>Tool C</td><td>412 s</td></tr></tbody></table><p>With builds this slow, the team stops deploying often.</p>"
    }
  }
}
```

## Respuesta

`POST`, `PUT` y `PATCH` de notas ahora devuelven `warnings`, siempre como array:

```json
{ "created": true, "post": { "id": 123 }, "warnings": [] }
```

Un gráfico que no se pudo interpretar:

```json
"warnings": [
  "translations.es: chart-bar se guardó como tabla común: \"31.5%\" no usa el formato numérico de \"es\" (ejemplo: 1.234,5)"
]
```

Los códigos de estado no cambian. Un problema en un gráfico nunca produce un `422`. Para corregirlo, se reenvía el POST con el mismo slug en español.

## Texto para el prompt

Para pegar en las instrucciones del modelo que redacta:

```text
GRÁFICOS (opcionales)

La mayoría de las notas no lleva gráfico. Agregá uno solo si se cumplen las tres condiciones:
1. El material de referencia trae los números exactos. Nunca inventes, estimes, redondees ni completes un dato para poder armar el gráfico.
2. Los valores son comparables entre sí: misma métrica, misma unidad y mismo criterio de medición.
3. El gráfico se entiende más rápido que una frase. Si alcanza con una frase, escribí la frase.
Si falta un solo dato, no hagas el gráfico. Usá como máximo dos por nota.

Un gráfico es una tabla HTML con una clase:
- <table class="chart-bar">: comparar cantidades. 2 columnas (nombre, valor), de 3 a 12 filas, de mayor a menor, sin negativos.
- <table class="chart-line">: evolución en el tiempo. Primera columna el período y hasta 3 series, de 3 a 36 filas, en orden cronológico y sin saltear períodos.
- <table class="chart-stats">: de 2 a 4 cifras clave. Columnas: nombre, cifra (máximo 16 caracteres) y detalle opcional.

Formato obligatorio: <caption> con el título, un encabezado con <th> y todas las filas con la misma cantidad de celdas.
En chart-bar y chart-line, cada celda de valor lleva un solo número y todas usan la misma unidad, escrita igual.
En español los números van como 1.234,5 y en inglés como 1,234.5. Si la nota tiene versión en inglés, repetí ahí el mismo gráfico, con los textos traducidos y los números convertidos.
Antes o después del gráfico, explicá en el texto qué conclusión se saca. No repitas todos los números.
```
