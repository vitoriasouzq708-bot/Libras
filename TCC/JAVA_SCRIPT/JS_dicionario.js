
document.addEventListener("DOMContentLoaded", function () {

    // Elementos da página
    const cards = document.querySelectorAll(".videos-container .card");
    const videos = document.querySelectorAll(".videos-container .video");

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

        // Evita erros caso algum card esteja incompleto
        if (!video || !botaoCentro || !botaoReproduzir) {
            console.warn("Card de vídeo incompleto:", card);
            return;
        }


        // Reproduzir vídeo
        function reproduzir() {

            if (video.ended) {
                video.currentTime = 0;
            }

            // Pausa os outros vídeos
            videos.forEach(function (outroVideo) {
                if (outroVideo !== video) {
                    outroVideo.pause();
                }
            });

            const resultado = video.play();

            if (resultado !== undefined) {
                resultado.catch(function (erro) {
                    console.error(
                        "Não foi possível reproduzir:",
                        video.currentSrc,
                        erro
                    );
                });
            }
        }


        // Pausar vídeo
        function pausar() {
            video.pause();
        }


        // Botão central
        botaoCentro.addEventListener("click", function () {

            if (video.paused) {
                reproduzir();
            } else {
                pausar();
            }

        });


        // Botão inferior
        botaoReproduzir.addEventListener("click", function () {

            if (video.paused) {
                reproduzir();
            } else {
                pausar();
            }

        });


        // Quando começar a reproduzir
        video.addEventListener("play", function () {

            card.classList.add("tocando");

            botaoCentro.textContent = "❚❚";
            botaoReproduzir.textContent = "❚❚ Pausar";

            botaoCentro.setAttribute(
                "aria-label",
                "Pausar " + card.dataset.nome
            );

        });


        // Quando pausar
        video.addEventListener("pause", function () {

            card.classList.remove("tocando");

            botaoCentro.textContent = "▶";
            botaoReproduzir.textContent = "▶ Reproduzir";

            botaoCentro.setAttribute(
                "aria-label",
                "Reproduzir " + card.dataset.nome
            );

        });


        // Quando terminar
        video.addEventListener("ended", function () {

            card.classList.remove("tocando");

            botaoCentro.textContent = "▶";
            botaoReproduzir.textContent = "▶ Reproduzir";

        });


        // Erro ao carregar vídeo
        video.addEventListener("error", function () {

            console.error(
                "Erro ao carregar o vídeo:",
                video.currentSrc || video.querySelector("source")?.src
            );

        });

    });



    // ==========================================
    // PESQUISA E FILTROS
    // ==========================================

    function filtrarCards() {

        const texto = pesquisa.value
            .toLowerCase()
            .trim();

        let quantidade = 0;


        cards.forEach(function (card) {

            const nome = (card.dataset.nome || "").toLowerCase();
            const categoria = card.dataset.categoria;

            const correspondeTexto = nome.includes(texto);

            const correspondeCategoria =
                filtroAtual === "todos" ||
                categoria === filtroAtual;

            const mostrar =
                correspondeTexto && correspondeCategoria;


            if (mostrar) {

                card.style.display = "";
                quantidade++;

            } else {

                const video = card.querySelector(".video");

                if (video) {
                    video.pause();
                }

                card.style.display = "none";

            }

        });


        // Atualiza contador
        contador.textContent =
            quantidade + (quantidade === 1 ? " opção" : " opções");


        // Mensagem de nenhum resultado
        semResultados.hidden = quantidade !== 0;

    }


    // Pesquisa
    if (pesquisa) {
        pesquisa.addEventListener("input", filtrarCards);
    }


    // Filtros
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

    if (menuToggle && lista) {

        menuToggle.addEventListener("click", function () {

            lista.classList.toggle("aberto");

            const aberto = lista.classList.contains("aberto");

            menuToggle.setAttribute("aria-expanded", aberto);

            menuToggle.textContent = aberto ? "✕" : "☰";

        });


        // Fecha o menu ao clicar em um link
        lista.querySelectorAll("a").forEach(function (link) {

            link.addEventListener("click", function () {
                lista.classList.remove("aberto");
                menuToggle.setAttribute("aria-expanded", "false");
                menuToggle.textContent = "☰";
            });

        });

    }


    // Inicializa pesquisa e contador
    filtrarCards();

});
adocument.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // ELEMENTOS DA PÁGINA
    // ==========================================

    // Só os cards de VÍDEO (os cards informativos também usam a classe .card)
    const cards = document.querySelectorAll(".videos-container .card");
    const videos = document.querySelectorAll(".videos-container .video");

    const pesquisa = document.getElementById("pesquisa");
    const filtros = document.querySelectorAll(".filtro");
    const contador = document.getElementById("contador");
    const semResultados = document.getElementById("sem-resultados");
    const botaoLimpar = document.getElementById("limpar-filtros");

    const menuToggle = document.querySelector(".menu-toggle");
    const lista = document.querySelector(".list");
    const botaoTopo = document.getElementById("topo");

    let filtroAtual = "todos";

    // Remove acentos e maiúsculas: "Saudação" == "saudacao"
    function normalizar(texto) {
        return (texto || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();
    }

    // Nomes legíveis das categorias (a busca também encontra por eles)
    const nomesCategorias = {
        cumprimento: "cumprimento cumprimentos",
        apresentacao: "apresentacao apresentacoes",
        conversa: "conversa conversas"
    };

    // ==========================================
    // CONTROLE DOS VÍDEOS
    // ==========================================

    cards.forEach(function (card) {
        const video = card.querySelector(".video");
        const areaVideo = card.querySelector(".video-area");
        const botaoCentro = card.querySelector(".play-centro");
        const botaoReproduzir = card.querySelector(".btn-reproduzir");

        // Evita erros caso algum card esteja incompleto
        if (!video || !botaoCentro || !botaoReproduzir) {
            console.warn("Card de vídeo incompleto:", card);
            return;
        }

        function reproduzir() {
            if (video.ended) {
                video.currentTime = 0;
            }

            // Pausa todos os outros vídeos
            videos.forEach(function (outro) {
                if (outro !== video) {
                    outro.pause();
                }
            });

            const resultado = video.play();

            if (resultado !== undefined) {
                resultado.catch(function (erro) {
                    // AbortError acontece quando o usuário pausa logo em seguida: não é um erro real
                    if (erro.name !== "AbortError") {
                        console.error("Não foi possível reproduzir:", video.currentSrc, erro);
                    }
                });
            }
        }

        function alternar() {
            if (video.paused) {
                reproduzir();
            } else {
                video.pause();
            }
        }

        function atualizarEstado(tocando) {
            card.classList.toggle("tocando", tocando);

            botaoCentro.textContent = tocando ? "❚❚" : "▶";
            botaoCentro.setAttribute(
                "aria-label",
                (tocando ? "Pausar " : "Reproduzir ") + card.dataset.nome
            );

            botaoReproduzir.textContent = tocando ? "❚❚ Pausar" : "▶ Reproduzir";
        }

        botaoCentro.addEventListener("click", alternar);
        botaoReproduzir.addEventListener("click", alternar);
        video.addEventListener("click", alternar);

        video.addEventListener("play", function () {
            atualizarEstado(true);
        });

        video.addEventListener("pause", function () {
            atualizarEstado(false);
        });

        video.addEventListener("ended", function () {
            atualizarEstado(false);
        });

        // Se o arquivo não existir (ex.: nome com maiúscula errada), mostra um aviso no card
        const source = video.querySelector("source");

        function mostrarErro() {
            console.error("Não foi possível carregar:", (source && source.src) || video.currentSrc);

            if (card.classList.contains("com-erro")) {
                return;
            }

            card.classList.add("com-erro");

            const aviso = document.createElement("div");
            aviso.className = "video-erro";
            aviso.textContent = "Não foi possível carregar este vídeo. Tente novamente mais tarde.";

            if (areaVideo) {
                areaVideo.appendChild(aviso);
            }
        }

        video.addEventListener("error", mostrarErro);

        // Em <video><source>, o erro dispara no <source>, não no <video>
        if (source) {
            source.addEventListener("error", mostrarErro);
        }
    });

    // Pausa os vídeos quando a aba fica em segundo plano
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            videos.forEach(function (video) {
                video.pause();
            });
        }
    });

    // ==========================================
    // PESQUISA E FILTROS DAS SAUDAÇÕES
    // ==========================================

    function filtrarCards() {
        const texto = normalizar(pesquisa ? pesquisa.value : "");
        let quantidade = 0;

        cards.forEach(function (card) {
            const nome = normalizar(card.dataset.nome);
            const categoria = card.dataset.categoria || "";
            const textoCategoria = nomesCategorias[categoria] || normalizar(categoria);

            const correspondeTexto =
                nome.includes(texto) || textoCategoria.includes(texto);

            const correspondeCategoria =
                filtroAtual === "todos" || categoria === filtroAtual;

            if (correspondeTexto && correspondeCategoria) {
                card.hidden = false;
                quantidade++;
            } else {
                const video = card.querySelector(".video");

                if (video) {
                    video.pause();
                }

                card.hidden = true;
            }
        });

        if (contador) {
            contador.textContent = quantidade + (quantidade === 1 ? " opção" : " opções");
        }

        if (semResultados) {
            semResultados.hidden = quantidade !== 0;
        }
    }

    function definirFiltro(nome) {
        filtroAtual = nome;

        filtros.forEach(function (item) {
            const ativo = item.dataset.filtro === nome;

            item.classList.toggle("ativo", ativo);
            item.setAttribute("aria-pressed", String(ativo));
        });
    }

    if (pesquisa) {
        pesquisa.addEventListener("input", filtrarCards);

        // Esc limpa a pesquisa
        pesquisa.addEventListener("keydown", function (evento) {
            if (evento.key === "Escape") {
                pesquisa.value = "";
                filtrarCards();
            }
        });

        // Atalho "/" foca na pesquisa (quando não está digitando em outro campo)
        document.addEventListener("keydown", function (evento) {
            const alvo = evento.target;
            const digitando =
                alvo instanceof HTMLElement &&
                (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.isContentEditable);

            if (evento.key === "/" && !digitando && !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
                evento.preventDefault();
                pesquisa.focus();
            }
        });
    }

    filtros.forEach(function (filtro) {
        filtro.addEventListener("click", function () {
            definirFiltro(filtro.dataset.filtro);
            filtrarCards();
        });
    });

    // Botão "Limpar pesquisa e filtros" da mensagem de sem resultados
    if (botaoLimpar) {
        botaoLimpar.addEventListener("click", function () {
            if (pesquisa) {
                pesquisa.value = "";
                pesquisa.focus();
            }

            definirFiltro("todos");
            filtrarCards();
        });
    }

    // Garante que o contador começa correto
    filtrarCards();

    // ==========================================
    // MENU MOBILE
    // ==========================================

    function fecharMenu() {
        if (!menuToggle || !lista) {
            return;
        }

        lista.classList.remove("aberto");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Abrir menu");
        menuToggle.textContent = "☰";
    }

    if (menuToggle && lista) {
        menuToggle.addEventListener("click", function (evento) {
            evento.stopPropagation();

            const aberto = lista.classList.toggle("aberto");

            menuToggle.setAttribute("aria-expanded", String(aberto));
            menuToggle.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
            menuToggle.textContent = aberto ? "✕" : "☰";
        });

        // Fecha ao clicar em um link do menu
        lista.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", fecharMenu);
        });

        // Fecha ao clicar fora do menu
        document.addEventListener("click", function (evento) {
            if (!lista.contains(evento.target)) {
                fecharMenu();
            }
        });

        // Fecha com a tecla Esc e devolve o foco ao botão
        document.addEventListener("keydown", function (evento) {
            if (evento.key === "Escape" && lista.classList.contains("aberto")) {
                fecharMenu();
                menuToggle.focus();
            }
        });

        // Fecha ao voltar para a tela grande
        window.addEventListener("resize", function () {
            if (window.innerWidth > 650) {
                fecharMenu();
            }
        });
    }

    // ==========================================
    // BOTÃO VOLTAR AO TOPO
    // ==========================================

    if (botaoTopo) {
        function atualizarTopo() {
            botaoTopo.hidden = window.scrollY < 500;
        }

        window.addEventListener("scroll", atualizarTopo, { passive: true });
        atualizarTopo();

        botaoTopo.addEventListener("click", function () {
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }
});