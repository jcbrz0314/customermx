/**
 * Formatea una fecha "solo día" (columna DATE de Postgres) sin conversión de zona horaria.
 *
 * La API serializa los DATE como "YYYY-MM-DDT00:00:00Z". Si se pasa directo a `new Date()`,
 * el navegador lo convierte a hora local y en México (UTC-6) se muestra el día anterior.
 * Aquí se toma únicamente la parte YYYY-MM-DD y se formatea tal cual.
 */
export const formatDateOnly = (value: string | null | undefined): string => {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
};
