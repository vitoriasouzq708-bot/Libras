document.addEventListener("DOMContentLoaded", function () {
    const cards = document.querySelectorAll(".card");
    const pesquisa = document.getElementById("pesquisa");
    const filtros = document.querySelectorAll(".filtro");
    const contador = document.getElementById("contador");
    const semResultados = document.getElementById("sem-resultados");
    const menuToggle = document.querySelector(".menu-toggle");
    const lista = document.querySelector(".list");

    let filtroAtual = "todos";

    // ==========================================
    // CONTROLE DOS VÍDEOS
    // ==========================================

    cards.forEach(function (card) {
        const video = card.querySelector(".video");
        const botaoCentro = card.querySelector(".play-centro");
        const botaoReproduzir = card.querySelector(".btn-reproduzir");

        // ==========================================
        // FUNÇÃO PARA REPRODUZIR O VÍDEO
        // ==========================================

        function reproduzir() {
            if (video.ended) {
                video.currentTime = 0;
            }

            // Pausa todos os outros vídeos
            document.querySelectorAll(".video").forEach(function (outroVideo) {
                if (outroVideo !== video) {
                    outroVideo.pause();
                }
            });

            video.play().catch(function (erro) {
                console.error("Não foi possível reproduzir o vídeo:", erro);
            });
        }

        // ==========================================
        // FUNÇÃO PARA PAUSAR O VÍDEO
        // ==========================================

        function pausar() {
            video.pause();
        }

        // ==========================================
        // BOTÃO CENTRAL
        // ==========================================

        botaoCentro.addEventListener("click", function () {
            if (video.paused) {
                reproduzir();
            } else {
                pausar();
            }
        });

        // ==========================================
        // BOTÃO REPRODUZIR DO CARD
        // ==========================================

        botaoReproduzir.addEventListener("click", function () {
            if (video.paused) {
                reproduzir();
            } else {
                pausar();
            }
        });

        // ==========================================
        // EVENTO: VÍDEO COMEÇOU A TOCAR
        // ==========================================

        video.addEventListener("play", function () {
            card.classList.add("tocando");
            botaoCentro.textContent = "❚❚";
            botaoCentro.setAttribute("aria-label", "Pausar " + card.dataset.nome);
        });

        // ==========================================
        // EVENTO: VÍDEO FOI PAUSADO
        // ==========================================

        video.addEventListener("pause", function () {
            card.classList.remove("tocando");
            botaoCentro.textContent = "▶";
            botaoCentro.setAttribute("aria-label", "Reproduzir " + card.dataset.nome);
        });

        // ==========================================
        // EVENTO: VÍDEO TERMINOU
        // ==========================================

        video.addEventListener("ended", function () {
            card.classList.remove("tocando");
            botaoCentro.textContent = "▶";
            botaoCentro.setAttribute("aria-label", "Reproduzir " + card.dataset.nome);
        });

        // ==========================================
        // ERRO AO CARREGAR VÍDEO
        // ==========================================

        video.addEventListener("error", function () {
            console.error("Não foi possível carregar:", video.currentSrc);
        });
    });

    // ==========================================
    // PESQUISA DAS SAUDAÇÕES
    // ==========================================

    function filtrarCards() {
        const texto = pesquisa.value.toLowerCase().trim();
        let quantidade = 0;

        cards.forEach(function (card) {
            const nome = card.dataset.nome.toLowerCase();
            const categoria = card.dataset.categoria;

            const correspondeTexto = nome.includes(texto);
            const correspondeCategoria = filtroAtual === "todos" || categoria === filtroAtual;

            if (correspondeTexto && correspondeCategoria) {
                card.style.display = "";
                quantidade++;
            } else {
                card.style.display = "";

                const video = card.querySelector(".video");
                video.pause();

                card.style.display = "none";
            }
        });

        // Atualiza o contador de resultados
        contador.textContent = quantidade + (quantidade === 1 ? " opção" : " opções");

        // Mostra mensagem quando não encontrar resultados
        semResultados.hidden = quantidade !== 0;
    }

    // ==========================================
    // CAMPO DE PESQUISA
    // ==========================================

    pesquisa.addEventListener("input", filtrarCards);

    // ==========================================
    // FILTROS POR CATEGORIA
    // ==========================================

    filtros.forEach(function (filtro) {
        filtro.addEventListener("click", function () {
            filtros.forEach(function (item) {
                item.classList.remove("ativo");
            });

            filtro.classList.add("ativo");
            filtroAtual = filtro.dataset.filtro;

            filtrarCards();
        });
    });

    // ==========================================
    // MENU MOBILE
    // ==========================================

    if (menuToggle) {
        menuToggle.addEventListener("click", function () {
            lista.classList.toggle("aberto");

            const aberto = lista.classList.contains("aberto");

            menuToggle.setAttribute("aria-expanded", aberto);
            menuToggle.textContent = aberto ? "✕" : "☰";
        });
    }
});