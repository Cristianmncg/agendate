export const calculators=[
 ['punto-de-equilibrio','Equilibrio','Calculadora de punto de equilibrio','¿Cuántas ventas necesitas para cubrir tus costos? Cambia el precio y observa cuántas operaciones exige el nuevo margen.'],
 ['precios','Precios','Calculadora de precios y descuentos','Compara el margen de contribución y el recargo sobre el costo. Prueba un descuento para ver cuánto más tendrías que vender.'],
 ['ventas','Ventas','Calculadora de conversión de ventas','Relaciona prospectos, clientes nuevos y gasto de captación para comparar el costo de conseguir una venta entre canales.'],
 ['estados-financieros','Estados financieros','Simulador de estados financieros','Proyecta resultados, flujo de caja y balance de un mes. Cambia la proporción de cobros para ver por qué ganar dinero y tener efectivo son cosas distintas.'],
 ['roi','ROI','Calculadora de retorno de inversión (ROI)','Introduce tu inversión, el retorno bruto y los gastos posteriores. Compara la ganancia neta con el capital inicial durante el mismo periodo.'],
 ['costo-marginal','Costo marginal','Calculadora de costo marginal','Compara el costo total antes y después de ampliar la producción. Estima cuánto cuesta cada unidad adicional del lote.'],
 ['elasticidad','Elasticidad','Calculadora de elasticidad precio de la demanda','Compara precios y cantidades de dos periodos. Antes de atribuir el cambio al precio, revisa si hubo promociones o estacionalidad.'],
 ['van-tir','VAN y TIR','Calculadora de VAN, TIR y recuperación','Evalúa los flujos de un proyecto frente a tu inversión inicial. Prueba otra tasa de descuento para observar cómo cambia el valor actual neto.'],
 ['ebitda-roa-roe','EBITDA, ROA y ROE','Calculadora de EBITDA, ROA y ROE','Revisa el resultado operativo y compara la rentabilidad sobre activos y patrimonio con cifras del mismo periodo.'],
 ['ltv-cac','LTV y CAC','Calculadora de LTV y CAC','Estima cuánto aporta un cliente durante su permanencia y compáralo con el costo de adquirirlo. Prueba qué sucede si aumentan las bajas.'],
 ['freemium','Freemium','Simulador de modelo freemium','Calcula cuántos usuarios de pago necesitas para sostener el plan gratuito. Explora cómo cambia el resultado con otra tasa de conversión.'],
 ['escenarios','Escenarios','Comparador de escenarios financieros','Contrasta los resultados de distintos escenarios de venta. Identifica qué supuestos conviene revisar antes de comprometer recursos.'],
 ['flujo-de-caja','Flujo de caja','Simulador de flujo de caja a seis meses','Proyecta el efectivo disponible mes a mes. Revisa cuándo podrías quedarte sin caja aunque aumenten las ventas.'],
 ['comparar-decisiones','Decisiones','Matriz para comparar dos decisiones','Evalúa dos alternativas según su valor para el cliente, viabilidad, rapidez de aprendizaje y facilidad para dar marcha atrás.'],
 ['aporte-por-pedido','Aporte por pedido','Calculadora de aporte por pedido','Compara dos combinaciones de precio, volumen y costo variable. Descubre si vender más aumenta el aporte total antes de gastos fijos.']
].map(([slug,label,title,description])=>({path:'/laboratorio/'+slug,label,title,description}));
export const calculatorIndex=path=>calculators.findIndex(c=>c.path===path.replace(/\/$/,''));

