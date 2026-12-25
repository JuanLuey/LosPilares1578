# Predicación Pública – Congregación Los Pilares 1578
Versión inicial (MVP). HTML/CSS/JavaScript y Supabase PostgreSQL. No requiere Maven ni servidor propio.

## 1. Base de datos
1. En https://supabase.com/dashboard crea una cuenta y un proyecto Free. Guarda tu contraseña de BD en privado. Elige región cercana si está disponible.
2. Abre SQL Editor > New query. En un proyecto nuevo, copia todo database.sql y ejecuta Run una sola vez; después ejecuta consultas.sql. Si database.sql ya se ejecutó anteriormente, ejecuta solo consultas.sql. Ejecuta consultas.sql de nuevo cuando se actualice; este archivo también habilita las extensiones `unaccent` y `pg_trgm` para la búsqueda flexible de nombres.
3. En Authentication > Users crea el usuario encargado con correo y contraseña. Deshabilita el registro público en la configuración de autenticación.
4. En SQL Editor ejecuta (sustituye el correo):
   `insert into public.encargados(id) select id from auth.users where email='TU_CORREO';`
5. En Connect o Settings > API Keys copia la URL del proyecto y la clave publishable (o anon legacy). Edita config.js. Nunca uses service_role ni secret keys en la web.

## 2. Prueba local
Abre la carpeta en VS Code. Con Python instalado ejecuta `python -m http.server 8000` desde la carpeta. Abre http://localhost:8000/?admin=1. También puedes usar Live Server. Requiere internet.

## 3. Publicación gratuita
Crea un repositorio privado en https://github.com y sube los archivos de esta carpeta (no el ZIP). En https://vercel.com importa el repositorio, selecciona Other como framework, sin comando de build y publica. Verifica que las condiciones del plan Hobby permitan este uso; si no, considera Cloudflare Pages Free. Los planes gratuitos tienen límites y pueden cambiar. Supabase puede pausar proyectos inactivos.

## 4. Uso
Entra a la URL publicada con ?admin=1. Configura los seis puntos, seis carritos y puntos de recojo de ejemplo; agrega participantes. Al escribir un participante, el formulario avisa si encuentra nombres parecidos y permite guardarlos cuando son personas distintas; un nombre igual, aun con cambios de tildes, mayúsculas o espacios, se bloquea para evitar duplicados. Registra las actividades semanales (reuniones, casa en casa u otras) en Restricciones. Si un turno coincide con una actividad u otro turno que usa el mismo punto, carrito o participante, el formulario muestra un aviso informativo y permite guardarlo. En Programa maestro selecciona día, horas, punto, carrito y cero, dos o tres participantes. Cero significa libre. Cupo 2 permite cerrar una pareja; cupo 3 permite un tercero. Los turnos se repiten semanalmente sin generar registros por fecha. Para cambiar una asignación edita el turno. Para desactivar recursos, primero modifica o elimina sus turnos.

Comparte la URL principal para consultar disponibilidad. En Consulta, «Consultar horario de participante» busca participantes activos con dos o más letras de cualquier parte del nombre, sin distinguir mayúsculas, minúsculas o tildes, y admite pequeñas diferencias de escritura. El resultado muestra su horario, lugar ocupado y acompañantes. «Buscar disponibilidad» permite elegir un día y una hora en intervalos de 30 minutos, desde las 06:00 hasta las 20:00; muestra los turnos que coinciden y los lugares de predicación activos que están libres. Si la hora consultada está dentro de una reunión, predicación de casa en casa u otra actividad configurada, se presenta un aviso informativo sin bloquear los resultados. Ambas consultas incluyen un botón para limpiar los campos, resultados y mensajes anteriores. Un horario y lugar solo se consideran disponibles cuando no tienen ningún participante asignado; si ya hay una persona, se muestran como no disponibles aunque el turno tenga capacidad adicional. Al final de la consulta aparecen, como referencia semanal, etiquetas con las reuniones, la predicación de casa en casa y las demás actividades configuradas. La búsqueda por nombre es pública y revela el horario, punto de predicación y nombres de los acompañantes; compártela solo si tienes autorización. No revela la dirección de recojo. En Participantes, Copiar enlace genera un enlace individual sin contraseña; compártelo en privado. Revocar enlace invalida el anterior. No compartas enlaces individuales públicamente: cualquiera que los tenga puede consultar los datos asociados. La consulta general no expone direcciones de recojo. Obtén autorización para almacenar y compartir estos datos.

## 5. Pruebas de aceptación antes de usar datos reales
- Intentar registrar el mismo participante cambiando tildes, mayúsculas o espacios: debe bloquearse.
- Escribir un nombre con una posible falta ortográfica: debe mostrar coincidencias parecidas y permitir guardar si es otra persona.
- Crear dos participantes ficticios y un turno; comprobar enlace individual en ventana privada.
- Crear turno libre y verificar consulta general.
- Buscar un participante por nombre y comprobar que aparecen su horario, lugar, módulo/carrito y acompañantes.
- Buscar por día y hora: comprobar el módulo/carrito y probar un turno sin participantes, otro con al menos uno y una hora sin turno.
- Comprobar que un turno con cualquier participante se muestre como no disponible, aunque conserve cupos.
- Intentar un turno cruzado con reunión o casa en casa: debe mostrar un aviso y permitir guardarlo.
- Intentar un turno cruzado con punto, carrito o participante: debe mostrar un aviso y permitir guardarlo.
- Intentar asignar un solo participante: debe fallar.
- Revocar enlace y comprobar que el anterior no muestra asignaciones.
- Comprobar que un usuario sin autorización no puede administrar.
- Exportar CSV (abrir en Excel) e imprimir a PDF desde navegador.

## 6. Alcance y pendientes
Esta primera versión incluye programa recurrente, catálogos, restricciones semanales, consultas y seguridad básica. No incluye todavía excepciones por fechas, reemplazos temporales automáticos, historial de versiones, disponibilidad individual, márgenes de traslado ni exportación XLSX nativa. Los cambios son inmediatos. No se ha desplegado ni probado contra una instancia real de Supabase. Haz pruebas con datos ficticios y respalda la BD antes de usarla en producción. No hay cuentas ni contraseñas preconfiguradas. Los seis puntos de recojo son ejemplos editables; pueden compartirse entre carritos.
