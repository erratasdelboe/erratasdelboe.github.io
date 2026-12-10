"use strict";

// Nombres de los tipos de defecto, comunes a la lista y a la página de cifras.
const CATEGORIES = {
  1: "Remisiones rotas", 2: "Definiciones contradictorias", 3: "Fechas y cifras", 4: "Numeración",
  5: "Remisiones circulares", 6: "Contradicciones",
};
const SUBCATEGORIES = {
  remision_a_norma_derogada_sin_equivalencia: "Remite a una norma derogada, sin cláusula que la sustituya",
  remision_a_precepto_derogado: "Remite a un precepto derogado",
  remision_a_precepto_inexistente: "Remite a un precepto que no existe",
  remision_a_subdivision_inexistente: "Remite a un apartado o letra que no existe",
  remision_relativa_rota: "Remisión relativa rota",
  cita_numero_fecha_incoherente: "Número o fecha de la ley citada que no cuadran",
  enumeracion_anunciada_no_coincide: "Enumeración anunciada que no coincide",
  fecha_imposible: "Fecha que no existe",
  horquilla_invertida: "Horquilla con el mínimo mayor que el máximo",
  tramos_solapados: "Tramos de una escala que se solapan",
  tramos_con_hueco: "Escala de tramos con un hueco",
  plazo_incoherente: "El mismo plazo con dos valores",
  fecha_incoherente: "La misma fecha con dos valores",
  cifra_incoherente: "La misma cifra con dos valores",
  definicion_duplicada_contradictoria: "El mismo término definido dos veces de forma incompatible",
  contradiccion_directa: "Contradicción directa",
  remision_circular: "Dos preceptos que se remiten mutuamente",
  autorremision: "Un apartado o letra que se remite a sí mismo",
  numeracion_duplicada_preceptos: "Preceptos con el mismo número",
  numeracion_apartados_repetido: "Apartados repetidos",
  numeracion_apartados_salto: "Apartados con un salto",
  numeracion_apartados_desorden: "Apartados desordenados",
  numeracion_letras_repetido: "Letras repetidas",
  numeracion_letras_salto: "Letras con un salto",
  numeracion_letras_desorden: "Letras desordenadas",
  disposicion_unica_y_numerada: "Disposición «única» que lleva número",
  numeracion_ordinales_repetido: "Ordinales repetidos",
  numeracion_ordinales_salto: "Ordinales con un salto",
  numeracion_ordinales_desorden: "Ordinales desordenados",
};
