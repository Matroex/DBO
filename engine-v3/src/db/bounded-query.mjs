// Zapytania sprawdzenia gotowości mają limit po stronie klienta: statement_timeout działa na serwerze bazy,
// więc nie pomaga, gdy baza w ogóle nie odpowiada. Po przekroczeniu pula wyrzuca to połączenie.
export const boundedQuery=pool=>({query:(text,values)=>pool.query({text,values,query_timeout:5000})});
