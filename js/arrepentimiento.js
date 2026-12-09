// Botón de arrepentimiento: arma el mensaje y abre WhatsApp
(function () {
            var form = document.getElementById("formArrepentimiento");
            if (!form) return;
            form.addEventListener("submit", function (e) {
              e.preventDefault();
              var v = function (n) { return (form.elements[n] && form.elements[n].value || "").trim(); };
              var fecha = new Date().toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
              var msg = "*SOLICITUD DE ARREPENTIMIENTO (Ley 24.240)*\n\n" +
                "Nombre: " + v("nombre") + "\n" +
                "Email: " + v("email") + "\n" +
                "Teléfono: " + v("telefono") + "\n" +
                "Pedido / prenda: " + v("pedido") + "\n" +
                (v("motivo") ? "Motivo: " + v("motivo") + "\n" : "") +
                "Fecha de la solicitud: " + fecha;
              window.open("https://wa.me/5493454262796?text=" + encodeURIComponent(msg), "_blank");
            });
          })();
