// Datos del proyecto de Supabase (Project Settings > API). Vacío = la app guarda solo en el móvil.
// La clave es la PÚBLICA (anon / publishable). La secreta (service_role) no se pone nunca aquí.
// Se entra con el nombre, sin correo. Supabase exige uno, así que se forma solo (ver correoDe en nube.js):
// «María López» -> maria.lopez@example.com.
// Fase de pruebas (decisión del usuario, 17/12/2026): todos comparten esta contraseña y la app la pone sola.
// Está a la vista de cualquiera que tenga el enlace; antes de usarlo en serio, cambiar a una contraseña por persona.
export const CLAVE_USUARIOS = '123456';
export const USUARIOS = ['Angel', 'Miguel', 'Noelia']; // los que salen como botón; en el móvil se pueden crear más
export const SUPABASE_URL = 'https://piuzikcxixelghingfsd.supabase.co';   // https://xxxxxxxx.supabase.co
export const SUPABASE_CLAVE = 'sb_publishable_N-wMGTvI3eQ0os6gxrRIkg_IJfqhidE';
