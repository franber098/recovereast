// Sin descuento por transferencia por ahora (PENDIENTE: confirmar con el vendedor).

// Lista única de categorías. Menú, filtros, tarjetas de la home y footer
// se arman desde acá y solo muestran las que tienen al menos un producto.
// Para sumar una categoría nueva, alcanza con agregarla acá
// y cargar prendas con ese id en PRODUCTOS.
const CATEGORIAS = [
  { id: "remeras", label: "Remeras", labelPlural: "Remeras" },
  { id: "buzos", label: "Buzos y camperas", labelPlural: "Buzos y camperas" },
  { id: "shorts", label: "Shorts", labelPlural: "Shorts" },
  { id: "zapatillas", label: "Zapatillas", labelPlural: "Zapatillas" },
];

const PRODUCTOS = [
  {
    id: "rem-metallica-skull",
    nombre: "Remera Metallica Skull & Flores",
    categoria: "remeras",
    marcaOriginal: "Metallica (merch)",
    decada: "90s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 52, largo: 70 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Algodón firme, estampa de calavera y flores sin craquelado fuerte. Cuello apenas cedido.", // PROVISORIO
    precio: 28000, // PROVISORIO
    fotos: [
      "img/productos/rem-metallica-skull-frente.webp",
      "img/productos/rem-metallica-skull-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-metallica-skull-frente-thumb.webp",
      "img/productos/rem-metallica-skull-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Merch de Metallica con la calavera y las flores. Algodón pesado, de esas que se usan solas y no hace falta explicarlas.", // PROVISORIO
  },
  {
    id: "rem-quiksilver-blanca",
    nombre: "Remera Quiksilver Logo Circular Blanca",
    categoria: "remeras",
    marcaOriginal: "Quiksilver",
    decada: "00s", // PROVISORIO
    talle: "L", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 54, largo: 71 }, // PROVISORIO
    estado: "9/10", // PROVISORIO
    detalleEstado: "Blanca pareja, sin manchas en las axilas ni amarillo en el cuello. Logo circular nítido.", // PROVISORIO
    precio: 22000, // PROVISORIO
    fotos: [
      "img/productos/rem-quiksilver-blanca-frente.webp",
      "img/productos/rem-quiksilver-blanca-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-quiksilver-blanca-frente-thumb.webp",
      "img/productos/rem-quiksilver-blanca-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Quiksilver blanca con el logo circular al frente. Base limpia para combinar con un short de baño o un jean gastado.", // PROVISORIO
  },
  {
    id: "rem-harley-victoria",
    nombre: "Remera Harley-Davidson Victoria B.C.",
    categoria: "remeras",
    marcaOriginal: "Harley-Davidson",
    decada: "90s", // PROVISORIO
    talle: "XL", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 58, largo: 74 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "La gráfica grande de la espalda está completa. Frente más simple, sin agujeros ni costuras abiertas.", // PROVISORIO
    precio: 35000, // PROVISORIO
    fotos: [
      "img/productos/rem-harley-victoria-frente.webp",
      "img/productos/rem-harley-victoria-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-harley-victoria-frente-thumb.webp",
      "img/productos/rem-harley-victoria-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Harley-Davidson de Victoria, British Columbia. El estampado grande está en la espalda: por delante es más tranquila, por detrás hace todo el ruido.", // PROVISORIO
  },
  {
    id: "rem-quiksilver-azul",
    nombre: "Remera Quiksilver Azul Logo Frente",
    categoria: "remeras",
    marcaOriginal: "Quiksilver",
    decada: "90s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 51, largo: 69 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Azul todavía intenso, sin desteñido en hombros. Logo del frente bien centrado.", // PROVISORIO
    precio: 21000, // PROVISORIO
    fotos: [
      "img/productos/rem-quiksilver-azul-frente.webp",
      "img/productos/rem-quiksilver-azul-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-quiksilver-azul-frente-thumb.webp",
      "img/productos/rem-quiksilver-azul-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Quiksilver en azul con el logo al frente. Corte clásico de los 90, de esas que entran fácil en la rotación de todos los días.", // PROVISORIO
  },
  {
    id: "rem-black-sabbath",
    nombre: "Remera Black Sabbath",
    categoria: "remeras",
    marcaOriginal: "Black Sabbath (merch)",
    decada: "90s", // PROVISORIO
    talle: "L", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 53, largo: 72 }, // PROVISORIO
    estado: "7/10", // PROVISORIO
    detalleEstado: "Estampa legible, con un desgaste suave propio de la época. Sin roturas.", // PROVISORIO
    precio: 32000, // PROVISORIO
    fotos: [
      "img/productos/rem-black-sabbath-frente.webp",
    ],
    fotosThumb: [
      "img/productos/rem-black-sabbath-frente-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Merch de Black Sabbath. Una sola foto útil, del frente: la estampa se ve completa y el algodón tiene ese peso de remera de recital.", // PROVISORIO
  },
  {
    id: "rem-billabong-adventure",
    nombre: "Remera Billabong Adventure Division",
    categoria: "remeras",
    marcaOriginal: "Billabong",
    decada: "00s", // PROVISORIO
    talle: "L", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 54, largo: 71 }, // PROVISORIO
    estado: "9/10", // PROVISORIO
    detalleEstado: "Frente limpio y palmeras de la espalda sin saltos de tinta. Costuras firmes.", // PROVISORIO
    precio: 24000, // PROVISORIO
    fotos: [
      "img/productos/rem-billabong-adventure-frente.webp",
      "img/productos/rem-billabong-adventure-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-billabong-adventure-frente-thumb.webp",
      "img/productos/rem-billabong-adventure-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Billabong Adventure Division. El frente es discreto; las palmeras están en la espalda y son las que arman el look.", // PROVISORIO
  },
  {
    id: "rem-nike-justdoit",
    nombre: "Remera Nike Just Do It",
    categoria: "remeras",
    marcaOriginal: "Nike",
    decada: "90s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 50, largo: 68 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Slogan nítido, cuello sin deformar y tela sin pelotitas.", // PROVISORIO
    precio: 23000, // PROVISORIO
    fotos: [
      "img/productos/rem-nike-justdoit-frente.webp",
      "img/productos/rem-nike-justdoit-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-nike-justdoit-frente-thumb.webp",
      "img/productos/rem-nike-justdoit-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Nike con el Just Do It de siempre. Calce más bien recto, para usar adentro del jean o suelta.", // PROVISORIO
  },
  {
    id: "rem-quiksilver-palmeras",
    nombre: "Remera Quiksilver Palmeras",
    categoria: "remeras",
    marcaOriginal: "Quiksilver",
    decada: "00s", // PROVISORIO
    talle: "XL", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 57, largo: 73 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Estampa de palmeras pareja, sin manchas de sol en los hombros.", // PROVISORIO
    precio: 24000, // PROVISORIO
    fotos: [
      "img/productos/rem-quiksilver-palmeras-frente.webp",
      "img/productos/rem-quiksilver-palmeras-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-quiksilver-palmeras-frente-thumb.webp",
      "img/productos/rem-quiksilver-palmeras-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Quiksilver con palmeras, talle holgado. Sirve para la calle tanto como para tirarse encima después del agua.", // PROVISORIO
  },
  {
    id: "rem-harley-huntington",
    nombre: "Remera Harley-Davidson Huntington Beach",
    categoria: "remeras",
    marcaOriginal: "Harley-Davidson",
    decada: "90s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 56, largo: 74 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Gráfica de Huntington Beach completa, sin cortes en el ruedo ni agujeros.", // PROVISORIO
    precio: 36000, // PROVISORIO
    fotos: [
      "img/productos/rem-harley-huntington-frente.webp",
      "img/productos/rem-harley-huntington-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-harley-huntington-frente-thumb.webp",
      "img/productos/rem-harley-huntington-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Harley-Davidson Huntington Beach. Pieza de ruta con onda de costa: el frente identifica, la espalda cuenta el resto.", // PROVISORIO
  },
  {
    id: "rem-chrome-hearts-foti",
    nombre: "Remera Chrome Hearts \"Foti\"",
    categoria: "remeras",
    marcaOriginal: "Chrome Hearts",
    decada: "00s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 52, largo: 70 }, // PROVISORIO
    estado: "9/10", // PROVISORIO
    detalleEstado: "Tela oscura sin brillos de uso. Estampa Foti nítida de ambos lados.", // PROVISORIO
    precio: 48000, // PROVISORIO
    fotos: [
      "img/productos/rem-chrome-hearts-foti-frente.webp",
      "img/productos/rem-chrome-hearts-foti-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/rem-chrome-hearts-foti-frente-thumb.webp",
      "img/productos/rem-chrome-hearts-foti-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Chrome Hearts con la gráfica Foti. Una de las más buscadas del perchero: cruz, calavera y esa letra gótica que se reconoce de lejos.", // PROVISORIO
  },
  {
    id: "cam-redwings-tatar21",
    nombre: "Camiseta Hockey Detroit Red Wings Tatar #21",
    categoria: "remeras",
    marcaOriginal: "Reebok / NHL",
    decada: "10s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 56, largo: 76 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Nombre y número 21 sin descosidos. Tela de hockey con el brillo propio, no gastada en los codos.", // PROVISORIO
    precio: 42000, // PROVISORIO
    fotos: [
      "img/productos/cam-redwings-tatar21-frente.webp",
      "img/productos/cam-redwings-tatar21-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/cam-redwings-tatar21-frente-thumb.webp",
      "img/productos/cam-redwings-tatar21-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Camiseta de los Detroit Red Wings, Tatar número 21, Reebok de la NHL. Se usa como remera ancha, encima de una musculosa o sola.", // PROVISORIO
  },
  {
    id: "buz-raiders-nfl",
    nombre: "Campera Raiders NFL",
    categoria: "buzos",
    marcaOriginal: "Reebok / NFL",
    decada: "10s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { ancho: 60, largo: 70 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Cierre sano, puños elásticos con resto de ajuste y escudo de los Raiders sin peladuras.", // PROVISORIO
    precio: 62000, // PROVISORIO
    fotos: [
      "img/productos/buz-raiders-nfl-frente.webp",
      "img/productos/buz-raiders-nfl-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/buz-raiders-nfl-frente-thumb.webp",
      "img/productos/buz-raiders-nfl-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Campera de los Raiders, Reebok NFL. Negra, con el peso de una campera de equipo para la calle cuando refresca.", // PROVISORIO
  },
  {
    id: "sho-billabong-negro-dorado",
    nombre: "Short Billabong Negro y Dorado",
    categoria: "shorts",
    marcaOriginal: "Billabong",
    decada: "00s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { cintura: 40, largo: 50 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Negro parejo y detalles dorados sin saltos. Cordón y ojales en buen estado.", // PROVISORIO
    precio: 20000, // PROVISORIO
    fotos: [
      "img/productos/sho-billabong-negro-dorado-frente.webp",
      "img/productos/sho-billabong-negro-dorado-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/sho-billabong-negro-dorado-frente-thumb.webp",
      "img/productos/sho-billabong-negro-dorado-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Short de baño Billabong en negro con detalles dorados. Cintura con cordón, listo para el agua o para la vereda.", // PROVISORIO
  },
  {
    id: "sho-billabong-franja",
    nombre: "Short Billabong Franja Lateral",
    categoria: "shorts",
    marcaOriginal: "Billabong",
    decada: "00s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { cintura: 41, largo: 51 }, // PROVISORIO
    estado: "9/10", // PROVISORIO
    detalleEstado: "Franja lateral continua, sin desteñido ni hilos sueltos en el ruedo.", // PROVISORIO
    precio: 18000, // PROVISORIO
    fotos: [
      "img/productos/sho-billabong-franja-frente.webp",
    ],
    fotosThumb: [
      "img/productos/sho-billabong-franja-frente-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Billabong con la franja de lado. Una sola foto útil: el frente alcanza para ver el corte y la tira.", // PROVISORIO
  },
  {
    id: "sho-billabong-metallica",
    nombre: "Short Billabong x Metallica",
    categoria: "shorts",
    marcaOriginal: "Billabong",
    decada: "00s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { cintura: 40, largo: 50 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Gráfica de la colaboración completa, sin craquelado. Tela de baño todavía con cuerpo.", // PROVISORIO
    precio: 26000, // PROVISORIO
    fotos: [
      "img/productos/sho-billabong-metallica-frente.webp",
    ],
    fotosThumb: [
      "img/productos/sho-billabong-metallica-frente-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Colaboración Billabong x Metallica. Hay una sola foto útil, del frente, y ahí se ve la gráfica entera.", // PROVISORIO
  },
  {
    id: "sho-billabong-hibisco",
    nombre: "Short Billabong Hibiscos Blanco",
    categoria: "shorts",
    marcaOriginal: "Billabong",
    decada: "00s", // PROVISORIO
    talle: "34", // PROVISORIO: verificar talle de etiqueta
    medidas: { cintura: 43, largo: 52 }, // PROVISORIO
    estado: "9/10", // PROVISORIO
    detalleEstado: "Base blanca sin manchas amarillas. Hibiscos con el color todavía vivo.", // PROVISORIO
    precio: 19000, // PROVISORIO
    fotos: [
      "img/productos/sho-billabong-hibisco-frente.webp",
      "img/productos/sho-billabong-hibisco-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/sho-billabong-hibisco-frente-thumb.webp",
      "img/productos/sho-billabong-hibisco-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Billabong blanco con hibiscos, talle 34 de etiqueta. Floral pero de playa, no de camisa de oficina.", // PROVISORIO
  },
  {
    id: "sho-graffiti-negro",
    nombre: "Short Negro Letras Graffiti",
    categoria: "shorts",
    marcaOriginal: "Quiksilver", // PROVISORIO: en la tabla la marca figuraba sin confirmar; el bolsillo del frente muestra el logo Quiksilver
    decada: "00s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { cintura: 42, largo: 51 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Letras graffiti en amarillo y blanco, forro rojo en la cintura y bolsillo cargo. La espalda está fotografiada doblada, con etiqueta colgando.", // PROVISORIO
    precio: 22000, // PROVISORIO
    fotos: [
      "img/productos/sho-graffiti-negro-frente.webp",
      // Misma prenda que la espalda: short negro, cordón blanco, forro rojo y las mismas letras graffiti.
      "img/productos/sho-graffiti-negro-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/sho-graffiti-negro-frente-thumb.webp",
      "img/productos/sho-graffiti-negro-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Short negro con letras graffiti en el lateral y en la espalda. El frente tiene bolsillo cargo y cordón blanco; atrás la gráfica se ve más grande.", // PROVISORIO
  },
  {
    id: "sho-billabong-camuflado",
    nombre: "Short Billabong Camuflado",
    categoria: "shorts",
    marcaOriginal: "Billabong",
    decada: "00s", // PROVISORIO
    talle: "PROVISORIO", // PROVISORIO: verificar talle de etiqueta
    medidas: { cintura: 41, largo: 50 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Camuflado parejo, sin decoloración en la entrepierna ni costuras abiertas.", // PROVISORIO
    precio: 20000, // PROVISORIO
    fotos: [
      "img/productos/sho-billabong-camuflado-frente.webp",
      "img/productos/sho-billabong-camuflado-espalda.webp",
    ],
    fotosThumb: [
      "img/productos/sho-billabong-camuflado-frente-thumb.webp",
      "img/productos/sho-billabong-camuflado-espalda-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Billabong camuflado, de los que funcionan en la arena y también con una remera lisa en la ciudad.", // PROVISORIO
  },
  {
    id: "zap-nike-blazer-mid",
    nombre: "Zapatillas Nike Blazer Mid Negras",
    categoria: "zapatillas",
    marcaOriginal: "Nike",
    decada: "00s", // PROVISORIO
    talle: "US 10", // PROVISORIO: verificar talle de etiqueta
    medidas: { largo: 28 }, // PROVISORIO
    estado: "8/10", // PROVISORIO
    detalleEstado: "Capellada negra pareja, suela con desgaste de uso pero sin despegue. Medialuna del costado visible.", // PROVISORIO
    precio: 75000, // PROVISORIO
    fotos: [
      "img/productos/zap-nike-blazer-mid-frente.webp",
    ],
    fotosThumb: [
      "img/productos/zap-nike-blazer-mid-frente-thumb.webp",
    ],
    vendido: false,
    nuevo: true,
    fechaIngreso: "2026-11-09",
    descripcion: "Nike Blazer Mid negras, talle US 10. Silueta alta de siempre, con una sola foto útil de frente.", // PROVISORIO
  },
];

if (typeof module !== "undefined") {
  module.exports = { PRODUCTOS, CATEGORIAS };
}
