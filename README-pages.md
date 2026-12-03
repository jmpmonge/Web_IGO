# MONAD — páginas del sitio

El sitio se construye desde `src/` y `locales/` mediante `node scripts/build.js`.

Las páginas independientes de Ciencia/Guías y La marca están excluidas de la publicación. Las ideas de marca se concentran en la Home; las explicaciones sobre funciones y lectura de datos se integran en Vision y Bienestar.

La navegación común se repite en los templates de `src/`; el footer se comparte desde `src/partials/footer.html`. Las rutas de Ciencia/Guías y La marca se conservan en el código fuente como archivo, pero no se generan en `dist/`.
