# Contribuciones

## Requisitos

- Node.js 18+
- pnpm 8+

```bash
git clone https://github.com/ajroas/ha-floorplan-card
cd ha-floorplan-card
pnpm install
```

## Desarrollo

```bash
pnpm dev           # tarjeta (http://localhost:5173)
pnpm dev:editor    # editor visual (http://localhost:5173/editor/)
```

## Tests

```bash
pnpm test          # watch mode
pnpm test:ui       # interfaz gráfica
pnpm test:coverage # reporte de cobertura
```

Los 422 tests deben pasar antes de cualquier PR.

## Build

```bash
pnpm build         # genera dist/floorplan-card.js + dist/editor/
```

## Estructura del proyecto

Ver [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para una descripción completa de los módulos y el flujo de datos.

## Formato de configuración

Ver [docs/CONFIG_FORMAT.md](docs/CONFIG_FORMAT.md) para el schema completo de la tarjeta.

## Convenciones

- **Unidades**: centímetros en toda la configuración.
- **Coordenadas**: X horizontal, Z profundidad, Y altura.
- **Nuevo tipo de entidad**: seguir los pasos en [ARCHITECTURE.md](docs/ARCHITECTURE.md#puntos-de-extensión).
- **Strings visibles al usuario**: añadir a `src/i18n/en.js` y `src/i18n/es.js` antes de usarlos.
- **Sin comentarios explicativos**: el código se documenta con nombres claros y tests. Solo añadir comentario si el "por qué" no es obvio.

## Pull requests

1. Abre un issue primero para cambios grandes.
2. Rama desde `main`.
3. `pnpm test` verde antes de abrir el PR.
4. Describe qué cambia y por qué, no cómo.
