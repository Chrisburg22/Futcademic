---
title: "Futcademic — Credencial del Alumno"
subtitle: "PRD del número de alumno, la credencial con QR y el registro de asistencia por escaneo"
date: "7 de diciembre de 2026"
author:
  - name: "Equipo de Producto"
---

# PRD: Credencial del Alumno

## 1. Definición del producto

### 1.1 En una frase

La **Credencial del Alumno** es la identificación con número y código QR que el alumno presenta en la puerta para que administración lo deje entrar, y cuyo escaneo registra su asistencia a ese entrenamiento o partido.

### 1.2 Tipo de producto

**Herramienta (software).** Administración opera el escáner desde el panel; la familia recibe un PDF imprimible y una credencial digital. No es un torniquete, ni un lector de hardware, ni un sistema de control de acceso certificado.

### 1.3 El comprador

- **Quién:** dueño o director de una academia con 50–500 alumnos, 4–12 categorías y 1–5 sedes, que hoy no sabe con certeza quién entró a la sede ni si el pase de lista refleja la realidad.
- **Antes:** el encargado reconoce a los niños de vista, deja entrar a quien llega acompañado, y el profesor marca el pase de lista de memoria al final de la sesión — o no lo marca. La asistencia que ve el padre es la que alguien recordó.
- **Después (día 30):** nadie entra sin credencial. La asistencia se arma sola en la puerta y el profesor solo corrige excepciones. El admin puede responder "¿mi hijo fue el martes?" con un registro con hora, no con una suposición.

### 1.4 Experiencia del día 1

**Para administración:**

1. Entra a Alumnos → "Generar credenciales" y elige una categoría o toda la escuela.
2. El sistema asigna el número de alumno a quien no lo tenga y genera su token de credencial.
3. Descarga el PDF: una credencial por alumno con foto, nombre, categoría, número y QR.
4. Imprime y entrega, o manda el PDF por WhatsApp a cada tutor.
5. El día del entrenamiento abre el panel en la puerta —en la tablet de la sede o **en su propio teléfono**— entra a Asistencias → "Escanear" y elige la sede. El panel muestra el evento activo de esa sede y su categoría.
6. Toca **"Activar cámara"**. El navegador pide permiso una vez por dispositivo; a partir de ahí la cámara trasera queda encendida mientras la pantalla esté abierta. Quien escanea es la persona que está en la puerta, admin o profesor, con el dispositivo que trae en la mano: no hay un lector fijo ni una estación dedicada.
7. Escanea el QR de cada alumno que llega. La pantalla responde en verde con foto y nombre —**déjalo pasar**— o en rojo con el motivo.
8. Al cerrar la puerta abre el pase de lista: los escaneados ya vienen marcados presentes. Marca a mano a quien llegó sin credencial y guarda.

**Para la familia:**

1. El tutor recibe el PDF o entra a su cuenta y abre la credencial del alumno en pantalla.
2. La muestra en la puerta.

### 1.4.1 Happy path: los 284 alumnos que ya existen

Este es el camino de una sola corrida sobre la base actual, con lo que de verdad hay en ella.

**Administración, una vez:**

1. Alumnos → **"Generar credenciales"**. Elige *toda la escuela*.
2. La pantalla dice qué va a pasar antes de hacerlo: *"284 alumnos activos. 284 recibirán número y credencial. 0 tienen foto."*
3. Confirma. El sistema asigna número y token a los 284 en una sola operación y deja constancia de la corrida.
4. **"Descargar PDF"**: un pliego con las 284 credenciales, ocho por hoja.
5. Correrlo otra vez no rompe nada: a quien ya tiene número y token no se le toca, y el resumen dice *"284 ya tenían credencial, 0 nuevas"*. Es la salida normal cuando se dan de alta tres alumnos en marzo.

**La entrega, y por qué el WhatsApp no es un botón de envío:**

6. Desde la ficha de un alumno, **"Compartir credencial"** abre el selector de compartir del teléfono —WhatsApp incluido— con la credencial de ese alumno ya adjunta. El admin elige el contacto a mano.
7. **No existe "mandar la credencial a cada tutor" automático, y no es una decisión de diseño: es que no hay a quién mandarla.** Medido el 8 de diciembre de 2026 en la academia real: de 284 alumnos activos, **0 tienen teléfono propio, 0 tienen teléfono de contacto de emergencia y hay 0 usuarios con rol `padre`**. Un envío por lote necesita, primero, los teléfonos; y después, la API de WhatsApp Business con plantillas aprobadas, que es un proyecto aparte. Lo que sí funciona sin un solo dato nuevo es el paso 6.

**La familia y el alumno:**

8. **El alumno sí puede ver su credencial hoy.** El rol `alumno` existe, el login por username está implementado (`resolveStudentUsername`) y el backend resuelve su propia ficha con la invariante **`users.id === students.id`**. Medido: **44 de los 284 alumnos tienen cuenta ligada** (45 usuarios con rol `alumno`, 44 con fila de alumno). Para esos 44, la credencial digital es una pantalla más en una sesión que ya funciona.
9. **El padre no.** Requiere `students.parent_id`, y hoy son **0 de 284**. La pantalla se puede construir, pero nace sin un solo usuario que la vea, así que vive en la Fase 2 junto con el resto de lo que depende de tutores. El camino para habilitarla ya existe y no es parte de este PRD: el botón "Conectar padre" invita al tutor por correo.

**Resumen del happy path, por quién:** el admin genera e imprime para 284; comparte uno a uno desde el teléfono; 44 alumnos lo ven al iniciar sesión; 0 padres, hasta que alguien vincule tutores.

### 1.5 Qué recibe cada quién

| Quién | Qué recibe | Formato | Frecuencia |
|---|---|---|---|
| Academia | Credenciales listas para imprimir | PDF, una hoja por alumno o pliego de 8 | A demanda, por categoría o escuela |
| Academia | Registro de accesos con hora | Pantalla y asistencia precargada | En cada evento |
| Familia | Asistencia del alumno con hora de entrada | Portal del tutor | En cada evento |
| Familia | Credencial digital del alumno | Pantalla en el portal del tutor | Permanente |
| Alumno | Número de alumno | Visible en la credencial y en su ficha | Permanente, no cambia |

### 1.6 Qué deja de hacer la academia

- Reconocer de vista a 300 niños y decidir en la puerta si entran.
- Reconstruir la asistencia al final del entrenamiento desde la memoria del profesor.
- Discutir con un tutor si el alumno asistió o no sin evidencia que mostrar.

### 1.7 Qué sigue haciendo la academia

- Decidir a quién deja entrar sin credencial: el sistema avisa, no ejecuta la política.
- Pasar lista para cerrar la sesión. El escaneo cubre quien llegó con credencial; las excepciones son humanas.
- Imprimir y entregar las credenciales físicas, y reponer las perdidas.
- Tomar la foto del alumno. Sin foto, la credencial identifica menos.

---

## 2. Problema

Administración no puede controlar quién entra a la sede y la asistencia no es confiable. Hoy el pase de lista lo llena el profesor cuando se acuerda, sobre la categoría completa, y sobrescribe el día entero cada vez que se guarda. Nadie registra la hora de llegada ni distingue "no vino" de "no se marcó". El resultado: los padres no confían en la asistencia que ven, las rachas y los logros se construyen sobre datos incompletos, y cualquier persona puede entrar a una sede acompañando a un alumno.

El alumno ya tiene identidad en el sistema (`students.id`, un username), pero nada de eso es presentable en una puerta: el `username` no se lee a distancia y el UUID no se dicta.

---

## 3. Criterios de éxito

| # | Métrica | Meta | Plazo |
|---|---|---|---|
| 1 | Alumnos activos con número y credencial generada | 100 % | 7 días tras liberar |
| 2 | Asistencias del evento creadas por escaneo (no a mano) | ≥ 70 % | 30 días |
| 3 | Tiempo de escaneo por alumno en la puerta | ≤ 3 s del QR al veredicto | desde el día 1 |
| 4 | Eventos donde el pase de lista pisa escaneos previos | 0 | desde el día 1 |
| 5 | Credenciales regeneradas por pérdida o sospecha de préstamo | medible y con bitácora | 30 días |

El criterio 4 no es cosmético: es la condición para que el feature exista. Si guardar el pase de lista borra lo escaneado, el escaneo no sirve de nada.

---

## 4. Historias de usuario

1. Como **admin**, necesito generar números de alumno y credenciales de toda una categoría en un paso, para no capturar 40 credenciales una por una.
2. Como **encargado de puerta**, necesito escanear el QR y ver en menos de tres segundos la foto, el nombre y un veredicto claro, para decidir si lo dejo pasar sin detener la fila.
3. Como **encargado de puerta**, necesito que el escaneo quede registrado como asistencia de ese entrenamiento o partido, para no volver a pasar lista de lo mismo.
4. Como **profesor**, necesito abrir el pase de lista y encontrar precargado a quien ya entró, para solo corregir excepciones y no perder lo escaneado al guardar.
5. Como **tutor**, necesito ver la credencial de mi hijo en mi cuenta, para mostrarla en la puerta el día que olvidamos la impresa.
6. Como **admin**, necesito regenerar el token de una credencial perdida y que la anterior deje de servir, para que nadie entre con la credencial de otro.
7. Como **admin**, necesito que el sistema me avise cuando escaneo a un alumno inactivo o que no pertenece a esa categoría, para aplicar la política de la academia en la puerta.

---

## 5. Alcance

### 5.1 Fase 1 — Dentro del alcance

1. **Número de alumno.** Columna nueva en `students`, único por escuela, legible y dictable. Formato `FUT-2026-0147`: prefijo de la escuela, año de ingreso y consecutivo de cuatro dígitos. **Lo genera el sistema; el admin no lo captura ni lo edita.** Se asigna al alta y de forma retroactiva a los alumnos existentes. No cambia nunca y **no se reutiliza**: si un alumno se da de baja y regresa, recibe un número nuevo y el anterior queda retirado.
2. **Contador por escuela.** Tabla propia (`school_student_counters` o equivalente) que guarda el último consecutivo emitido por escuela y año. **No se puede calcular con `MAX()` sobre `students`:** `DELETE /students/:id` borra la fila y `deleted_students` no guarda el número, así que al borrar al último alumno el consecutivo retrocedería y reasignaría un número ya usado. El contador solo avanza.
3. **Token de credencial.** Valor aleatorio opaco, distinto del `student_id` y del número de alumno, único, regenerable, con fecha de emisión y de revocación. Es lo único que viaja en el QR.
4. **Generación de credenciales.** Endpoint y pantalla para asignar número y token por categoría o por escuela completa, idempotente: correrlo dos veces no reasigna números ni invalida tokens vigentes.
5. **PDF imprimible.** Credencial con foto (`avatar_url`), nombre, categoría, número de alumno, QR y escudo de la escuela. Descarga individual y por lote.
6. **Credencial digital.** Pantalla en el portal del tutor y en la ficha del alumno con la misma información y el QR en tamaño escaneable.
   - **El alumno la ve al iniciar sesión.** Entra dentro del alcance de Fase 1 porque el camino ya existe: rol `alumno`, login por username y la invariante `users.id === students.id` con la que el backend resuelve su propia ficha. Son 44 de 284 hoy, pero son 44 reales.
   - **El tutor la ve en su portal.** Queda en Fase 2: depende de `students.parent_id`, que hoy es 0 de 284.
7. **Compartir una credencial desde la ficha.** Botón que entrega el PDF de ese alumno al selector de compartir del sistema (`navigator.share` con archivo, y descarga como respaldo donde no exista). El admin elige el contacto en WhatsApp a mano. **No se promete envío por lote a los tutores:** no hay teléfonos en la base —0 de 284 alumnos con teléfono propio o de emergencia, 0 usuarios `padre`— y hacerlo de verdad exigiría la API de WhatsApp Business con plantillas aprobadas, que es otro proyecto.
8. **Escáner en el panel.** Pantalla con cámara que lee el QR, resuelve el token contra el evento activo y devuelve veredicto con foto y nombre. Debe funcionar en un celular o tablet sostenido con una mano. **Abre con selector de sede**, porque varias sedes operan en el mismo horario y la fecha y hora no bastan para identificar el evento. Si la sede elegida tiene un solo evento activo, queda preseleccionado.
9. **La cámara es la del dispositivo de quien escanea.** No hay lector fijo: el admin o el profesor activa la cámara trasera de su propio teléfono o de la tablet de la sede, desde el navegador. El permiso se pide una vez por dispositivo y la pantalla dice qué hacer si el navegador ya lo tiene denegado. Requiere servir el panel por HTTPS, porque `getUserMedia` no existe en un origen no seguro — en la red de una sede con un panel servido por HTTP, el escáner no enciende.
10. **Captura manual del número, en la misma pantalla.** Cuando no hay cámara, el permiso está denegado, la lente está rota o el QR está borrado, el encargado teclea el número de alumno y el escáner resuelve por número en lugar de por token. Es parte del alcance, no un parche: el número se diseñó legible y dictable precisamente para esto, y sin este camino una cámara que falla detiene la fila. Queda registrado que la marca entró por captura manual.
11. **Permisos de escaneo.** `super_admin` y `admin` escanean en cualquier sede de su escuela. **El profesor solo escanea los eventos de las categorías que tiene asignadas**, y queda registrado como quién escaneó (`teacher_id` en la asistencia). Tres precisiones que impone el esquema:
    - **No existe "la sede del profesor".** `venues` no tiene profesor: el vínculo es con categorías, por `category_teachers`. La sede sale del evento, así que la regla se implementa como "los eventos de mis categorías" y el selector de sede le muestra solo las sedes donde hoy hay uno.
    - **Son varias, no una.** `category_teachers` es muchas a muchas (único por par categoría-profesor), así que un profesor puede tener dos o tres categorías y, por tanto, más de una sede válida el mismo día.
    - **Se suma al permiso que ya existe.** `teacher_permissions.can_take_attendance` ya está en la base, con default `true`. El profesor que lo tenga en `false` no escanea nada, aunque tenga categorías asignadas. No se inventa un permiso nuevo.
12. **Eventos sin sede, para el profesor.** `events.venue_id` y `trainings.venue_id` son nullable. Un evento de su categoría sin sede no aparece en el selector, así que el profesor se quedaría sin poder escanear nada. El escáner le ofrece además la opción "sin sede asignada" con los eventos de sus categorías que no tienen `venue_id`, y el aviso de que esa sesión no distingue entre sedes.
13. **Ventana horaria.** El escaneo cuenta desde 1 h antes de `start_time` hasta 1 h después. Fuera de la ventana el escáner avisa y pide confirmación explícita, no rechaza. **Si el evento no tiene `start_time`** —la columna es nullable en `events` y `trainings`— se acepta cualquier escaneo del día, con el mismo aviso.
14. **Alumno de otra categoría.** Se registra con aviso amarillo en pantalla: el encargado ve "no es su categoría" y decide. La asistencia se guarda con el `category_id` **del evento**, no el del alumno, porque la marca pertenece a la sesión a la que entró.
15. **Registro de acceso y asistencia.** El escaneo crea la marca `present: true` con hora de registro para ese alumno y ese evento. La hora se guarda como `timestamptz`, no como `time`, para que no dependa de la zona del servidor.
16. **Hora visible para la familia.** El portal del tutor muestra la hora de entrada del alumno, no solo presente o ausente.
17. **Pase de lista no destructivo.** Cambiar el borrado masivo actual por un upsert, y precargar en la pantalla de pase de lista lo ya escaneado. Es un cambio en código existente, no un feature nuevo, y es obligatorio.
18. **Revocación.** Regenerar el token de un alumno invalida el anterior y queda en bitácora quién lo hizo y cuándo.

### 5.2 Fase 2 — Explícitamente después

1. **El alumno escanea un QR del evento.** Requiere la app móvil, que hoy está fuera del alcance del repo (`mobile/` no se toca). Se decidió soportar los dos flujos, pero el segundo no se puede construir en esta fase: sin app, el alumno no tiene dónde escanear. Entra cuando `mobile/` vuelva al alcance.
2. **Registro de salida.** Hoy solo se registra la entrada.
3. **Aviso al tutor cuando el alumno entra.** Depende de notificaciones, que no existen.
4. **Credencial con validez por temporada o por estado de pago.** Bloquear la entrada por adeudo es una decisión de negocio que no se ha tomado.

### 5.3 Fuera del alcance

- Lectores de hardware, torniquetes, NFC o tarjetas de proximidad.
- QR dinámico firmado que rote cada 30–60 s. Impide el préstamo de credenciales, pero exige app móvil. **El riesgo que esto deja abierto se asume:** un QR estático fotografiado se puede prestar. La mitigación es la foto en la pantalla del escáner — el encargado ve a quién espera y a quién tiene enfrente.
- Credencial para profesores, tutores o personal.
- Impresión desde el sistema. La academia imprime el PDF con sus medios.
- Reconocimiento facial o biometría.

---

## 6. Criterios de aceptación

| # | Condición | Cómo se prueba |
|---|---|---|
| 1 | Todo alumno activo de la escuela tiene número único y token vigente | Correr la generación sobre una escuela con 40 alumnos; verificar unicidad en base y que no haya nulos |
| 2 | Correr la generación dos veces no cambia números ni tokens ya emitidos | Comparar los valores antes y después de la segunda corrida |
| 2b | La generación dice qué va a hacer antes de hacerlo, y qué hizo al terminar | Correrla sobre toda la escuela: debe anunciar cuántos recibirán número y cuántos no tienen foto, y al terminar cuántas credenciales son nuevas y cuántas ya existían |
| 3 | El PDF de un alumno muestra foto, nombre, categoría, número y un QR que el escáner lee | Imprimir, escanear la hoja impresa, no solo la pantalla |
| 4 | Escanear un token válido en un evento del día crea la asistencia con `present: true` y hora | Escanear y consultar `GET /attendances/category/:id?date=` |
| 5 | Escanear dos veces al mismo alumno en el mismo evento no duplica la asistencia | Escanear dos veces; debe haber una sola fila y un aviso de "ya registrado" |
| 6 | Guardar el pase de lista después de escanear no borra lo escaneado | Escanear 5 alumnos, abrir el pase de lista, guardar sin tocar nada, verificar que siguen presentes |
| 7 | Un token revocado es rechazado con motivo visible | Regenerar el token, escanear el QR viejo, debe salir en rojo |
| 8 | Un token de otra escuela es rechazado | Escanear el QR de un alumno de otra escuela; debe fallar por tenant, no por "no encontrado" |
| 9 | Escanear a un alumno inactivo avisa, pero deja decidir al encargado | Poner un alumno en `inactivo` y escanearlo |
| 9b | Escanear a un alumno de otra categoría avisa en amarillo y registra con el `category_id` del evento | Escanear un alumno de la categoría de abajo en el evento de arriba; verificar la fila en `attendances` |
| 9c | Escanear fuera de la ventana de ±1 h pide confirmación y no registra solo | Escanear 3 h después de `start_time` |
| 9d | Un evento sin `start_time` acepta el escaneo del día con aviso | Crear un evento sin hora y escanear |
| 9e | Borrar al último alumno de una escuela no hace que el siguiente reciba su número | Dar de alta, borrar, dar de alta otra vez; los números deben diferir |
| 9f | Un profesor puede escanear y queda registrado como quién escaneó | Escanear con token de `profesor`; verificar `teacher_id` |
| 9g | El tutor ve la hora de entrada de su hijo | Entrar como padre tras un escaneo |
| 10 | Escanear sin evento del día avisa en lugar de registrar en el vacío | Escanear un día sin entrenamiento programado |
| 10b | "Compartir credencial" entrega el PDF de ese alumno al selector del sistema | Abrir la ficha en un teléfono y comprobar que WhatsApp aparece como destino con el archivo adjunto; en escritorio sin `navigator.share`, que descargue |
| 10c | Un alumno con cuenta ve su propia credencial y la de nadie más | Iniciar sesión como alumno, abrir su credencial y después pedir la de otro alumno por `id` |
| 11 | El tutor ve la credencial de su hijo y de nadie más | Entrar como padre y pedir la credencial de un alumno ajeno |
| 11b | El admin y el profesor activan la cámara de su propio dispositivo y escanean desde ahí | Abrir el escáner en dos teléfonos distintos, uno con sesión de `admin` y otro de `profesor`, y escanear con cada uno |
| 11c | Con el permiso de cámara denegado, la pantalla lo dice y ofrece capturar el número | Denegar el permiso en el navegador, abrir el escáner y registrar una asistencia tecleando el número |
| 11d | Registrar por número manual deja constancia de que no vino de un escaneo | Capturar un número a mano y revisar el origen en la fila de `attendances` |
| 11e | Un profesor solo ve y escanea los eventos de sus categorías | Asignar una categoría de dos a un profesor, abrir el escáner con su sesión y comprobar que la otra no aparece ni se puede escanear |
| 11f | Un profesor con `can_take_attendance = false` no escanea | Poner el flag en `false` y abrir el escáner con su sesión |
| 12 | Un alumno escaneado en una sede no queda registrado en el evento de otra | Dos eventos el mismo día y hora en sedes distintas; el escáner abre con selector de sede |

---

## 7. Dependencias

| Dependencia | Estado | Impacto si falta |
|---|---|---|
| `students` con número de alumno y token | **No existe.** Requiere migración | Bloqueante |
| `attendances` con hora y origen de la marca (`escaneo` \| `manual`) | **No existe.** `attendances` solo tiene `date` | Sin esto no se distingue lo escaneado de lo marcado a mano |
| Upsert en el pase de lista | **No existe.** Hoy borra y reinserta | Bloqueante: el escaneo se pierde al guardar |
| Evento o sesión del día resoluble por sede y categoría | Existe a medias. `trainings` resuelve contra `events`, pero el `training_id` puede quedar `NULL` | Si queda nulo, la asistencia no se ancla a la sesión |
| Foto del alumno (`avatar_url`) | Existe la columna; no todos la tienen | La credencial pierde su valor como identificación |
| Cámara en el panel web | No hay nada. Requiere `getUserMedia` y un decodificador de QR | Bloqueante para el escaneo |
| Escudo de la escuela para el PDF | Existe | Cosmético |
| Contador de consecutivos por escuela | **No existe.** Requiere tabla nueva | Sin él los números se reasignan al borrar alumnos |
| `events.start_time` / `trainings.start_time` con hora | Existen, pero son **nullable** | Sin hora no hay ancla para la ventana de ±1 h; se cae al modo "todo el día" |
| `venues` y `events.venue_id` para el selector de sede | `venues` existe; `events.venue_id` es nullable | Un evento sin sede no se puede filtrar en el selector |
| `attendances` con hora en `timestamptz` | **No existe** | La hora que ve el tutor dependería de la zona del servidor |
| App móvil (`mobile/`) | Fuera de alcance | Bloquea la Fase 2, no la Fase 1 |

---

## 8. Riesgos

| Riesgo | Por qué importa | Mitigación |
|---|---|---|
| Un QR estático fotografiado se presta entre alumnos | El control de acceso deja de ser confiable y la asistencia miente | La foto en la pantalla del escáner. Bitácora de escaneos para detectar patrones. El QR firmado queda para la Fase 2 |
| El pase de lista destructivo borra escaneos | Rompe el feature completo y de forma silenciosa | Es la dependencia bloqueante del punto 8 del alcance. Prueba de aceptación 6 |
| La cámara del navegador falla, o el panel no se sirve por HTTPS | La fila se detiene y el entrenamiento arranca sin registro | Dentro del alcance (5.1, ítem 10): capturar el número de alumno a mano en la misma pantalla, con el origen registrado |
| Sin foto, la credencial no identifica | Se vuelve un papel con un número, y el QR estático se puede prestar sin que nadie lo note | **Medido: 0 de 284 alumnos activos tienen foto.** Ya no es un riesgo, es el estado actual. Hay que capturar fotos o asumir que la Fase 1 valida tokens, no personas |
| Eventos sin `start_time` dejan la ventana sin ancla | La ventana de ±1 h es la que hace que el registro pruebe presencia; sin hora se degrada a "cualquier momento del día" | **Medido: 56 de 57 trainings desde septiembre no tienen hora.** La salida es que el escáner escriba la hora de inicio en el primer escaneo, en lugar de leerla (ver 9.2) |
| Ningún alumno tiene tutor vinculado | La credencial digital y la hora visible al tutor no tienen destinatario: cero usuarios | **Medido: 0 de 284.** Ambas se mueven a Fase 2. La palanca es el botón "Conectar padre", que ya existe y nadie ha usado |
| La hora visible al tutor convierte esto en control de puntualidad | Cada retardo queda registrado y a la vista, y la academia tendrá que responder por esa cifra ante los padres | Decisión tomada a conciencia. Conviene avisar a las familias antes de encender la pantalla, no después del primer reclamo |
| Asistencias con el `category_id` del evento ensucian las cifras por categoría | `GET /attendances/category/:id?date=` listará al alumno prestado en la categoría ajena, y sus stats por categoría se corren | Aceptado: la asistencia pertenece a la sesión. Si hace falta separar, se añade una columna que marque la asistencia como "invitado" |
| Nadie escanea porque es más rápido no hacerlo | El feature se construye y se abandona | Criterio de éxito 2: si a los 30 días menos del 70 % de las asistencias vienen de escaneo, el problema es la pantalla, no la gente |

---

## 9. Decisiones tomadas

Las siete preguntas abiertas de la primera versión están resueltas. Se dejan asentadas con su consecuencia, porque varias cuestan trabajo de construcción.

| # | Decisión | Consecuencia |
|---|---|---|
| 1 | El número lo **genera el sistema**, formato `FUT-2026-0147`. No editable | Si la academia ya usa una matrícula propia, convivirán dos números para el mismo alumno. Nadie ha confirmado que no exista esa matrícula |
| 2 | Los números **nunca se reutilizan**. Quien regresa recibe uno nuevo | Obliga a un contador por escuela: `MAX()` sobre `students` retrocede al borrar alumnos. La familia que regresa cambia de credencial |
| 3 | Alumno de otra categoría: **se registra con aviso amarillo** | La asistencia se guarda con el `category_id` del evento. Las cifras por categoría incluyen alumnos prestados |
| 4 | Ventana de escaneo: **1 h antes a 1 h después** de `start_time` | Requiere `start_time`, que es nullable. Sin hora se acepta todo el día con aviso |
| 5 | Pueden escanear **admin y profesor** | El profesor queda como `teacher_id` de la asistencia. No se crea rol de recepción |
| 6 | El tutor **ve la hora de entrada** | El producto pasa de asistencia a puntualidad. La hora debe guardarse en `timestamptz` |
| 7 | **Varias sedes en paralelo** | El escáner abre con selector de sede. Un evento sin `venue_id` no aparece en el selector |

### 9.1 Lo que decían los datos

Las tres incógnitas se midieron contra la base de producción el 7 de diciembre de 2026. El resultado cambia el orden de la Fase 1.

La base tiene 20 escuelas, pero solo una opera de verdad: **Gallos San Rafael Serratos**, con 309 alumnos y 781 asistencias. Una segunda, *Master Fut MR*, tiene 79 alumnos y 17 asistencias. El resto son demos y smoke tests. Las cifras de abajo son de la academia real, no del total.

| Medición | Resultado | Qué implica |
|---|---|---|
| Alumnos activos con foto | **0 de 284** | La mitigación contra el préstamo de credenciales no existe |
| Trainings desde septiembre con `start_time` | **1 de 57** | La ventana de ±1 h no tiene ancla en el 98 % de los casos |
| Eventos programados a futuro | **0** | Nadie usa `events` para planear; los `trainings` nacen desde el pase de lista |
| Alumnos activos con tutor vinculado (`parent_id`) | **0 de 284** | La credencial digital y la hora visible al tutor no tienen a quién mostrarse |

La última fila no estaba entre las preguntas y es la más grave: **dos decisiones de la sección 9 quedaron sin destinatario.** El botón "Conectar padre" existe y se liberó hace poco, así que el mecanismo está; lo que no hay es un solo tutor vinculado. Construir el portal del tutor hoy es construir para cero usuarios.

### 9.2 Consecuencia: reordenar la Fase 1

Lo que se midió no invalida el feature, pero sí separa lo construible de lo que depende de trabajo operativo ajeno al código.

**Construible hoy, con valor desde el día uno:** número de alumno, contador por escuela, token, generación por lote, PDF imprimible, escáner con selector de sede, registro de asistencia por escaneo y el pase de lista no destructivo. Esto resuelve el problema que originó la petición —controlar la puerta y dejar de inventar la asistencia— sin depender de nadie más.

**Depende de capturar fotos:** el veredicto con foto en el escáner. Son 284 fotos que alguien tiene que tomar y subir. Mientras no existan, el escáner valida un token, no a una persona: quien tenga la foto del QR de otro entra. Hay que decidir si eso se asume en la Fase 1 o si la captura de fotos entra al alcance.

**Depende de vincular tutores:** la credencial digital en el portal del tutor y la hora de entrada visible para la familia. Se mueven a Fase 2, no por dificultad técnica, sino porque hoy tendrían cero usuarios. Entran cuando haya tutores vinculados, y la palanca para eso es el botón "Conectar padre" que ya existe.

**Depende de que los eventos tengan hora:** la ventana de ±1 h. Con 56 de 57 trainings sin `start_time`, el fallback "todo el día" dejaría de ser la excepción y sería la norma, y entonces el registro no prueba presencia. La salida real es que el escáner **escriba** la hora en el `training` que crea o resuelve, en lugar de leerla: el primer escaneo del día fija la hora de inicio de esa sesión. Eso vuelve la ventana autosuficiente y no exige cambiar cómo la academia planea.

## 9.3 Backlog

Las historias están en `docs/scrum/user-stories.csv` con prefijo `CRED-`, siguiendo el formato y el idioma del backlog existente.

| Bloque | Historias | Puntos |
|---|---|---|
| Núcleo de Fase 1 (número, token, PDF, escáner, asistencia, upsert) | CRED-001 a CRED-013 y CRED-018 a CRED-021 | **80** |
| Captura de fotos, si entra al alcance | CRED-014 | 8 |
| Bloqueadas (Fase 2: portal del tutor y app móvil) | CRED-015 a CRED-017 | 21 |

Las tres historias bloqueadas llevan `blocked = true` y el motivo medido en la descripción, para que nadie las tome por error en una planeación.

Las de mayor peso son el escáner con selector de sede (CRED-009, 13 puntos) y el PDF por lote (CRED-005, 8). CRED-009 incluye encender la cámara del dispositivo de quien escanea y manejar los tres estados del permiso; CRED-018 (3) es su plan B: teclear el número cuando la cámara no está disponible. CRED-019 (5) acota al profesor a los eventos de sus categorías; va en backend, porque filtrar solo en la pantalla dejaría el endpoint abierto a escanear la sesión de otro. Las dos más importantes y menos visibles son CRED-006 —cambiar el borrado del pase de lista por upsert— y CRED-011 —que el escáner escriba la hora de inicio—: sin la primera el feature se pierde solo, y sin la segunda la ventana horaria no existe en la práctica.

**Pendiente de confirmación con el director:** si la academia está en receso. Las estimaciones no cambian con la respuesta, pero el orden sí: en receso, CRED-014 (fotos) se trabaja antes del arranque de temporada y el feature nace completo; fuera de receso, hay que decidir si se libera el escaneo sin fotos o se espera.

---

## 10. Evidencia

| Afirmación | Fuente | Estado |
|---|---|---|
| No existe número de alumno ni credencial en el sistema | `schema.sql`, tabla `students` | **Verificado** |
| El único `credentials.ts` del backend genera contraseñas temporales, no credenciales | `backend/api/services/credentials.ts` | **Verificado** |
| El pase de lista borra las marcas del día y reinserta | `backend/api/controllers/attendance.controller.ts` | **Verificado** |
| `attendances` no guarda hora, solo `date` | `schema.sql`, tabla `attendances` | **Verificado** |
| Las rachas (`current_streak`) no las escribe el backend | Bóveda, nota *Asistencias* | **Verificado**: el escaneo tampoco las escribirá sin trabajo adicional |
| `start_time` es nullable en `events` y `trainings` | `schema.sql` | **Verificado**: la ventana de ±1 h no siempre tiene ancla |
| `deleted_students` no guarda el número de alumno | `schema.sql` | **Verificado**: por eso el consecutivo necesita contador propio |
| `venues` existe y `events.venue_id` es nullable | `schema.sql` | **Verificado**: el selector de sede no ve eventos sin sede |
| El alumno puede iniciar sesión y resolver su propia ficha | `backend/api/controllers/auth.controller.ts` (`resolveStudentUsername`) y `services/access.ts` (`users.id === students.id`) | **Verificado**: su credencial digital es una pantalla más en una sesión que ya existe |
| 44 de 284 alumnos activos tienen cuenta ligada | Medición 8 dic 2026 (45 usuarios rol `alumno`, 44 con fila en `students`) | **Verificado**: la vista del alumno nace con usuarios reales, a diferencia de la del tutor |
| No hay un solo teléfono en la academia real | Medición 8 dic 2026: 0 de 284 con `phone`, 0 con `emergency_contact_phone`, 0 usuarios `padre` | **Verificado**: el envío por lote a tutores no tiene destinatarios |
| `users.username` se usa en el código pero no está en `schema.sql` | `auth.controller.ts` contra `schema.sql` | **Deriva conocida**: el login de alumno depende de esa columna |
| El profesor se liga a categorías, no a sedes | `schema.sql`, `category_teachers` (muchas a muchas) y `venues` (sin profesor) | **Verificado**: "su sede" se deriva del evento, y puede ser más de una |
| `teacher_permissions.can_take_attendance` ya existe, default `true` | `schema.sql` | **Verificado**: el permiso de escaneo se suma a este, no lo sustituye |
| El panel debe servirse por HTTPS para encender la cámara | `getUserMedia`, requisito del navegador | **Verificado** como requisito de plataforma: en un origen no seguro el escáner no enciende |
| El pase de lista recibe `category_id`, `date` y `training_id` del cliente, sin sede | `backend/api/controllers/attendance.controller.ts` | **Verificado**: el escáner tendrá que resolver la sede por su cuenta |
| Administración necesita controlar el acceso a la sede | Petición del solicitante | **Hipótesis**: no hay entrevistas ni incidentes documentados |
| Solo una academia opera de verdad (309 alumnos, 781 asistencias); el resto son demos | Consulta a producción, 2026-12-07 | **Verificado** |
| 0 de 284 alumnos activos tienen `avatar_url` | Consulta a producción, 2026-12-07 | **Verificado** |
| 56 de 57 trainings desde septiembre no tienen `start_time` | Consulta a producción, 2026-12-07 | **Verificado** |
| 0 eventos programados a futuro: los `trainings` nacen desde el pase de lista | Consulta a producción, 2026-12-07 | **Verificado** |
| 0 de 284 alumnos activos tienen `parent_id` | Consulta a producción, 2026-12-07 | **Verificado** |
| No hay trainings registrados desde el 29 de octubre de 2026 | Consulta a producción, 2026-12-07 | **Verificado**: conviene confirmar si la academia está en receso |
| El encargado de puerta tolera escanear 40 credenciales seguidas | — | **Desconocido**: nadie ha cronometrado una fila real |
| Las familias imprimirán y traerán la credencial | — | **Desconocido**: si no la traen, el flujo cae al respaldo manual y el feature no rinde. Hoy no hay canal digital: ningún tutor tiene cuenta vinculada |

Las dos filas de hipótesis y desconocido son las que pueden hundir el feature, y ninguna se resuelve escribiendo código. La más barata de despejar: una semana pidiendo en la puerta el número de alumno dictado, sin QR ni credencial, y contar cuántos lo saben y cuánto tarda la fila.

Antes de eso hay una pregunta más básica que las cifras levantan: **no hay un solo training registrado desde el 29 de octubre.** Si la academia está en receso, este feature se construye para arrancar temporada, y eso da margen para capturar las 284 fotos y vincular tutores antes del día uno. Si no está en receso y simplemente dejaron de pasar lista, entonces el problema a resolver no es la puerta.
