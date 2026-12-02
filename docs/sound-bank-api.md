# Contrato del banco compartido

El servicio se sirve en el mismo origen que la aplicación. Los archivos de audio y `catalog.json` se guardan en `BANK_DATA_DIR`, normalmente `/data/sounds`. Las escrituras de catálogo se serializan y se reemplazan de forma atómica. Una exclusión temporal en disco coordina escrituras cuando dos contenedores coinciden durante un reemplazo; las lecturas recuperan el catálogo actual del volumen. Los identificadores no se reutilizan.

| Método y ruta               | Entrada                                                                               | Resultado                                                |
| --------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `GET /api/bank`             | Ninguna                                                                               | `200 { sounds: Sound[] }`, solo entradas activas         |
| `POST /api/bank`            | Formulario multipart con `file`, `name`, `category` opcional y `duration` en segundos | `201 Sound`                                              |
| `PATCH /api/bank/{id}`      | JSON con `name` y `category` opcional                                                 | `200 Sound`                                              |
| `DELETE /api/bank/{id}`     | Ninguna                                                                               | `204`, retira el sonido del catálogo; conserva sus bytes |
| `GET /api/bank/{id}/audio`  | `Range` opcional                                                                      | `200` o `206` con tipo de audio y longitud               |
| `HEAD /api/bank/{id}/audio` | Igual a GET                                                                           | Encabezados sin cuerpo                                   |

`Sound` incluye `id`, `name`, `category`, `duration`, `sourceType: shared`, `purpose: sound`, `sourcePath`, `createdAt` y `size`. No se exponen rutas de disco.

Errores JSON: `{ error: string }`. Códigos: `400` para cuerpo ilegible, `403` para una carga iniciada desde otro origen web, `404` para entradas inexistentes o retiradas al editarlas, `413` para cargas superiores a 50 MB, `415` para cuerpos de tipo incorrecto, `422` para metadatos o archivos no válidos, `507` si el volumen se queda sin espacio. Las lecturas y cargas nunca modifican los concursos locales. Por decisión del usuario, no se requiere clave ni cuenta: cualquiera que abra `/banco/` puede administrar el catálogo.

Los archivos aceptados son MP3, WAV, OGG y M4A. Se verifica su firma de archivo y se asigna el tipo de contenido desde el servidor. El cliente comprueba además que su navegador puede leer el audio. No hay conversión de formatos. Si otra escritura mantiene ocupado el catálogo más de 15 segundos se devuelve `503` para reintentar; una reserva abandonada se recupera después de dos minutos. Un catálogo dañado no se reinicia ni se sobrescribe automáticamente.
