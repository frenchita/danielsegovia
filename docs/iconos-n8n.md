# Iconos en las notas: documentación para el flujo de n8n

Para el agente que mantiene el flujo. El formato del POST a danielsegovia.com **no cambia**: los iconos salen de los `tags` que la nota ya lleva.

## Resumen

- El sitio tiene un catálogo cerrado de iconos: logos de productos y empresas, y pictogramas para temas (seguridad, regulación, pagos).
- **El icono se elige por el nombre del tag.** Si el tag está en el catálogo, aparece solo. No hay que enviar imágenes, SVG ni campos nuevos.
- Los tags que son **tecnologías** también forman una fila con icono y nombre al comienzo de la nota, y en el home si es la nota destacada.
- Un tag que no está en el catálogo se muestra con `#`, como hasta ahora. Nunca produce un error ni un `warning`.

## El catálogo

`GET https://danielsegovia.com/api/icons`, público y sin token:

```json
{
  "technologies": ["OpenAI", "Claude", "AWS Lambda", "PostgreSQL"],
  "topics": [
    { "es": "Brechas de datos", "en": "Data breaches" },
    { "es": "Regulación", "en": "Regulation" }
  ]
}
```

(Ejemplo recortado.)

- `technologies`: productos, empresas y herramientas. Se escriben **igual en los dos idiomas**.
- `topics`: temas. Cada uno tiene un nombre por idioma: `es` va en `translations.es.tags` y `en` en `translations.en.tags`.

El sitio también reconoce variantes comunes (`Postgres`, `Kafka`, `GDPR`), pero conviene usar los nombres del catálogo: así no se crean dos páginas de etiqueta para lo mismo.

## Qué cambiar en el flujo

1. **Antes de redactar:** agregar un nodo HTTP Request con `GET https://danielsegovia.com/api/icons`. Consultarlo en cada ejecución, sin copiar la lista en el flujo: el catálogo va a crecer.
2. **Si esa consulta falla:** seguir sin la lista. La nota se publica igual. En el nodo, activar la opción de continuar ante un error.
3. **Prompt del modelo que elige los tags:** agregar el bloque de "Texto para el prompt" y pasarle las dos listas.
4. **Traducción al inglés:** las tecnologías quedan igual y los temas usan su nombre `en` del catálogo. No traducirlos libremente.
5. **HTML de la nota:** no cambia. No agregar iconos, logos, emojis ni `<svg>` en `content_html`: la API elimina los SVG.

## Reglas para los tags

1. De 2 a 5 por nota (la API acepta hasta 10).
2. **Solo lo que la nota trata de verdad.** Un producto mencionado al pasar no lleva tag. El icono es una consecuencia, nunca el motivo para elegir un tag.
3. **El orden importa:** primero lo principal. La fila de tecnologías respeta ese orden y muestra hasta 5.
4. Si el catálogo tiene un nombre para lo que se quiere decir, usar ese nombre exacto.
5. Si no lo tiene, escribir el tag correcto igual. No reemplazarlo por otro parecido solo para que tenga icono: una nota sobre CockroachDB no lleva el tag `PostgreSQL`.
6. Una nota sin tecnologías (por ejemplo, sobre una ley) lleva solo temas. La fila no aparece y está bien.
7. No repetir lo mismo con dos nombres: `Google Gemini` o `Gemini`, no los dos.

## Ejemplo

Nota sobre cómo procesar mensajes de una cola con Lambda. Solo se muestran los tags; el resto del POST queda igual:

```json
{
  "translations": {
    "es": { "tags": ["AWS Lambda", "Amazon SQS", "Node.js", "Resiliencia"] },
    "en": { "tags": ["AWS Lambda", "Amazon SQS", "Node.js", "Resilience"] }
  }
}
```

Resultado: la fila muestra AWS Lambda, Amazon SQS y Node.js. `Resiliencia` es un tema, así que lleva su icono solo en la lista de etiquetas.

## Texto para el prompt

Para pegar en las instrucciones del modelo que elige los tags. Las dos marcas `{{…}}` se reemplazan por las listas que devuelve `/api/icons`:

```text
TAGS E ICONOS

Elegí de 2 a 5 tags por nota, del más importante al menos importante.
El sitio muestra un icono junto a cada tag que esté en estas listas. No agregues iconos, logos, emojis ni SVG en el texto de la nota.

TECNOLOGÍAS (se escriben igual en español y en inglés):
{{technologies}}

TEMAS (usá "es" en la versión en español y "en" en la versión en inglés):
{{topics}}

Reglas:
1. Poné un tag solo si la nota trata de eso. Si algo se menciona al pasar, no lleva tag. Nunca agregues un tag para que aparezca un icono.
2. Si lo que necesitás está en las listas, copiá el nombre exacto.
3. Si no está, escribí igual el tag correcto. No lo cambies por otro parecido.
4. Si la nota trata sobre una tecnología, un producto o una empresa, ponelo primero.
5. No repitas la misma idea con dos nombres.
6. Las dos versiones llevan los mismos tags, en el mismo orden.
```

## Cómo comprobarlo

1. Abrir `https://danielsegovia.com/api/icons` y ver que devuelve las dos listas.
2. Ejecutar el flujo con una nota en `"status": "draft"` y revisar que los tags enviados que existen en el catálogo estén escritos igual que ahí.
3. Al publicarla, los iconos aparecen cuando termina el rebuild del sitio, en unos minutos.

Si un producto que aparece seguido no tiene icono, pasar el nombre a quien mantiene el sitio para sumarlo al catálogo.
