// ==========================================================================
// RECOVER EAST · CONEXIÓN CON LA BASE (Supabase)
// Pegá acá los 2 datos de Supabase (ver GUIA_PANEL_ADMIN.md). Nada más.
// Mientras estén vacíos, la web muestra las prendas de ejemplo.
// ==========================================================================
const SUPABASE_URL = "https://eioocsyvnbhhzezwqcwn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_C1DIWrg8nHejIX70miqevw_9x8sstO_"; // clave pública: puede estar a la vista

const SUPABASE_LISTO = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const HORAS_VENDIDA = 48;
