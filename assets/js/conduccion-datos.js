/* Catálogo del CEA. Valores comerciales en COP enteros. Sin un dato confirmado,
   se omite o se ofrece la consulta con el asesor. Incluye la vigencia al fijar tarifas.
   Las edades son para la licencia, no representan una edad de matrícula.
   Referencias: Resolución 20223040045295, arts. 5.2.1.4 y 5.2.1.5, y Ley 769, art. 19. */
window.COINPRE_CEA = (() => {
  'use strict';
  // TARIFARIO EDITABLE. Cambia null por el valor sin puntos ni comillas. Nunca rellenar con cifras de ejemplo.
  // price en COP, horas en números (0 si no aplica), validThrough opcional en formato 'AAAA-MM-DD'.
  const rates = {
    A2: { price: null, theory: null, practice: null, workshop: null, validThrough: null },
    B1: { price: null, theory: null, practice: null, workshop: null, validThrough: null },
    C1: { price: null, theory: null, practice: null, workshop: null, validThrough: null },
    RF: { price: null, theory: null, practice: null, workshop: null, validThrough: null },
    P: { price: null, theory: null, practice: null, workshop: null, validThrough: null },
    R: { price: null, theory: null, practice: null, workshop: null, validThrough: null },
  };
  // Opcional. El total de dos cursos solo aparece si hay un valor conjunto confirmado.
  const combinedRates = {
    B1: { price: null, validThrough: null }, // B1 + A2
    C1: { price: null, validThrough: null }, // C1 + A2
  };
  // Horarios de atención en Bogotá. El domingo es el día 0.
  const officeHours = [
    { days: [1, 2, 3, 4], label: 'Lunes a jueves', time: '8:00 a. m. a 4:30 p. m.' },
    { days: [5], label: 'Viernes', time: '8:00 a. m. a 4:00 p. m.' },
    { days: [6], label: 'Sábados', time: '8:00 a. m. a 1:00 p. m.' },
    { days: [0], label: 'Domingos', time: 'Cerrado' },
  ];
  // Rutas relativas a assets/images. La primera imagen es la portada de la sede.
  // Al sustituir una ilustración por la fotografía real, cambia illustrative a false.
  const spaces = [
    {
      title: 'Recepción',
      image: 'conduccion/sede-recepcion.webp',
      alt: 'Recepción con mostrador azul y zona de espera',
      illustrative: true,
    },
    {
      title: 'Aula de teoría',
      image: 'conduccion/sede-aula.webp',
      alt: 'Aula con pupitres y panel de señales de tránsito',
      illustrative: true,
    },
    {
      title: 'Señalización',
      image: 'conduccion/sede-senales.webp',
      alt: 'Maqueta de una intersección con semáforos y señales',
      illustrative: true,
    },
    {
      title: 'Taller',
      image: 'coinpre-autos.webp',
      alt: 'Grupo de COINPRE en una práctica de mecánica con el capó abierto',
      illustrative: false,
    },
    {
      title: 'Vehículos',
      image: 'coinpre-motos.webp',
      alt: 'Carro y moto de enseñanza de COINPRE',
      illustrative: false,
    },
  ];
  const auto = ['Legislación y señales de tránsito', 'Mecánica básica', 'Primeros auxilios'];
  const base = {
    medical: true,
    tuition: null,
    includes: [],
    excludes: [],
    deposit: null,
    installments: null,
    paymentTerms: null,
    promotion: null,
    duration: null,
    documents: [],
    model: null,
    label: 'Categoría',
  };
  const courses = [
    {
      code: 'A2',
      name: 'Motocicletas',
      short: 'Moto',
      use: 'Particular',
      age: 16,
      vehicle: 'Motocicletas, motociclos y mototriciclos',
      model: 'moto',
      image: 'services/coinpre-a2-motos.webp',
      alt: 'Moto de enseñanza de COINPRE con rines dorados',
      summary: 'Para conducir motos, incluso de más de 125 cm³.',
      topics: [
        'Equilibrio y control de la moto',
        'Frenado y maniobras de esquive',
        'Protección y revisión de la moto',
      ],
      guidance: 'Si buscas tu primera licencia de moto, consulta cómo iniciar el proceso para A2.',
    },
    {
      code: 'B1',
      name: 'Automóvil particular',
      short: 'Carro particular',
      use: 'Particular',
      age: 16,
      vehicle: 'Automóviles, camperos, camionetas, microbuses, motocarros y cuatrimotos',
      model: 'auto',
      image: 'services/coinpre-b1-autos.webp',
      alt: 'Automóvil blanco de enseñanza de COINPRE para B1',
      summary: 'Para conducir carro, camioneta o campero de uso particular.',
      topics: auto,
      guidance: 'Elige B1 si vas a conducir un vehículo liviano de uso particular.',
    },
    {
      code: 'C1',
      name: 'Automóvil de servicio público',
      short: 'Carro público',
      use: 'Público',
      age: 18,
      vehicle: 'Automóviles, camperos, camionetas y microbuses',
      model: 'city',
      image: 'services/coinpre-c1-autos.webp',
      alt: 'Vehículo de enseñanza de COINPRE para C1',
      summary: 'Para conducir vehículos livianos de servicio público, como un taxi.',
      topics: auto,
      guidance: 'Si ya tienes B1, indícalo al asesor para revisar la recategorización a C1.',
    },
    {
      code: 'RF',
      name: 'Clases de refuerzo',
      short: 'Refuerzo',
      use: 'Práctica guiada',
      label: 'Servicio',
      medical: false,
      vehicle: 'Automóvil',
      image: 'conduccion/refuerzo.svg',
      alt: 'Volante de práctica',
      summary: 'Vuelve a sentirte cómodo al volante. Cuéntanos qué maniobras quieres practicar con un instructor.',
      topics: ['Control del vehículo', 'Maniobras y parqueo', 'Conducción en ciudad'],
      guidance:
        'Indica tu experiencia al volante y qué te gustaría reforzar. Te ayudamos a elegir las clases que necesitas.',
    },
    {
      code: 'P',
      name: 'Prueba de conducción',
      short: 'Prueba de manejo',
      use: 'Evaluación de manejo',
      label: 'Servicio',
      medical: false,
      vehicle: 'Automóvil',
      image: 'conduccion/prueba.svg',
      alt: 'Lista de evaluación de conducción',
      summary: 'Evalúa cómo conduces un carro e identifica las habilidades que puedes mejorar.',
      topics: ['Manejo del vehículo', 'Observación del entorno', 'Maniobras al volante'],
      guidance:
        'Cuéntanos para qué necesitas la prueba. Esta evaluación de manejo es independiente de los exámenes oficiales para obtener la licencia.',
    },
    {
      code: 'R',
      name: 'Recategorización',
      short: 'Recategorización',
      label: 'Trámite',
      use: 'Según categoría',
      age: null,
      vehicle: 'Depende de la categoría de destino',
      image: 'conduccion/recategorizar.svg',
      alt: 'Ilustración del cambio de categoría de la licencia',
      summary: 'Para cambiar la categoría de una licencia que ya tienes.',
      topics: ['Licencia actual', 'Categoría que buscas', 'Tipo de servicio'],
      guidance:
        'Necesitas una licencia previa. El asesor revisará contigo la categoría de origen y la que necesitas.',
    },
  ].map((course) => {
    const { price, validThrough, theory, practice, workshop } = rates[course.code];
    return { ...base, ...course, price, validThrough, hours: { theory, practice, workshop } };
  });

  return {
    courses,
    combinedRates,
    officeHours,
    spaces,
    // Orientación de trámite en Bogotá. Los certificados del CEA y del CRC son independientes.
    journeys: {
      first: [
        [
          'Elige curso y revisa el RUNT',
          'Elige carro, moto o ambos. Antes de las clases, verifica tu inscripción en el RUNT. Si te falta el registro, te ayudamos a agendar la cita en la Ventanilla Única. Lleva tu documento original.',
          'Cómo inscribirte',
          'https://bogota.gov.co/mi-ciudad/movilidad/inscribete-en-runt-en-bogota-en-la-ventanilla-unica-de-servicios',
        ],
        [
          'Fórmate en COINPRE',
          'Debes saber leer y escribir y tener 16 años para A2 o B1, o 18 para C1. Formaliza la matrícula, completa el curso y aprueba las evaluaciones de teoría y práctica.',
          'Elegir categoría',
          '#categorias',
        ],
        [
          'Examen médico',
          'Tu curso incluye el examen médico en un Centro de Reconocimiento de Conductores (CRC) autorizado. Verifica que el resultado figure en el RUNT.',
          'Consultar el RUNT',
          'https://www.runt.gov.co/actores/ciudadano/consulta-por-tipo-de-documento',
        ],
        [
          'Cita de expedición',
          'Verifica los certificados en el RUNT y el paz y salvo por multas. Te ayudamos a agendar en la Ventanilla Única. Lleva tu documento original, paga los derechos y registra foto, firma y huellas.',
          'Agendar en la VUS',
          'https://www.ventanillamovilidad.com.co/',
        ],
      ],
      upgrade: [
        [
          'Revisa tu licencia',
          'Confirma en el RUNT tu categoría actual. Para subir a B2 necesitas B1 o C1. Para subir a C2 debes tener C1. El servicio público exige al menos 18 años.',
          'Consultar el RUNT',
          'https://www.runt.gov.co/actores/ciudadano/consulta-por-tipo-de-documento',
        ],
        [
          'Curso de ascenso',
          'Indica qué licencia tienes y cuál necesitas. Completa el curso de la nueva categoría y aprueba las evaluaciones de teoría y práctica correspondientes.',
          'Ver recategorización',
          '#r',
        ],
        [
          'Aptitud y certificados',
          'El curso de ascenso incluye la valoración médica en un CRC autorizado. Comprueba en el RUNT el registro de los certificados médicos y de formación.',
          'Ver requisitos',
          'https://bogota.gov.co/mi-ciudad/movilidad/tramite-de-recategorizacion-de-la-licencia-de-conduccion-en-bogota',
        ],
        [
          'Actualiza tu licencia',
          'Ponte a paz y salvo por multas. Te ayudamos a agendar la recategorización en la Ventanilla Única. Paga los derechos y lleva tu documento de identidad original.',
          'Iniciar en la VUS',
          'https://www.ventanillamovilidad.com.co/paso-a-pasos/recategoriza-licencia-tramite-desde-cualquier-lugar',
        ],
      ],
    },
  };
})();
