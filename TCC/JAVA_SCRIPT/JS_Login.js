//==================================================
// CONECTA LIBRAS
// Sistema de Cadastro e Login
// Parte 1
//==================================================


//----------------------------
// BOTÕES
//----------------------------

const btnCadastrar = document.getElementById("btn-Cadastrar");
const btnEntrar = document.getElementById("btn-Entrar");


//----------------------------
// CAMPOS CADASTRO
//----------------------------

const nomeCadastro = document.getElementById("nomeCadastro");
const telefoneCadastro = document.getElementById("telefoneCadastro");
const emailCadastro = document.getElementById("emailCadastro");
const senhaCadastro = document.getElementById("senhaCadastro");


//----------------------------
// CAMPOS LOGIN
//----------------------------

const emailLogin = document.getElementById("emailLogin");
const senhaLogin = document.getElementById("senhaLogin");


//==================================================
// PEGA TODOS OS USUÁRIOS
//==================================================

function obterUsuarios() {

    const usuarios = localStorage.getItem("usuarios");

    if (usuarios) {

        return JSON.parse(usuarios);

    }

    return [];

}


//==================================================
// SALVA USUÁRIOS
//==================================================

function salvarUsuarios(listaUsuarios) {

    localStorage.setItem(
        "usuarios",
        JSON.stringify(listaUsuarios)
    );

}



//==================================================
// VALIDA EMAIL
//==================================================

function emailValido(email) {

    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return regex.test(email);

}



//==================================================
// CADASTRAR USUÁRIO
//==================================================

btnCadastrar.addEventListener("click", () => {

    const nome = nomeCadastro.value.trim();

    const telefone = telefoneCadastro.value.trim();

    const email = emailCadastro.value.trim().toLowerCase();

    const senha = senhaCadastro.value;


    //----------------------------------------
    // CAMPOS VAZIOS
    //----------------------------------------

    if (
        nome === "" ||
        telefone === "" ||
        email === "" ||
        senha === ""
    ) {

        alert("Preencha todos os campos.");

        return;

    }


   //----------------------------------------
// EMAIL
//----------------------------------------

if (!emailValido(email)) {

    alert("Digite um e-mail válido.");

    return;

}


//----------------------------------------
// TELEFONE
//----------------------------------------

const telefoneLimpo = telefone.replace(/\D/g, "");

if (telefoneLimpo.length !== 11) {

    alert("Digite um número de celular válido com DDD.");

    return;

}


//----------------------------------------
// SENHA
//----------------------------------------

if (senha.length < 6) {

    alert("A senha deve possuir pelo menos 6 caracteres.");

    return;

}

    //----------------------------------------
    // LISTA DE USUÁRIOS
    //----------------------------------------

    const usuarios = obterUsuarios();


    //----------------------------------------
    // EMAIL JÁ EXISTE
    //----------------------------------------

    const existe = usuarios.find(usuario => usuario.email === email);

    if (existe) {

        alert("Este e-mail já está cadastrado.");

        return;

    }


    //----------------------------------------
    // NOVO USUÁRIO
    //----------------------------------------

    const novoUsuario = {

        nome: nome,

        telefone: telefone,

        email: email,

        senha: senha

    };


    //----------------------------------------
    // SALVA
    //----------------------------------------

    usuarios.push(novoUsuario);

    salvarUsuarios(usuarios);


    //----------------------------------------
    // LIMPA CAMPOS
    //----------------------------------------

    nomeCadastro.value = "";

    telefoneCadastro.value = "";

    emailCadastro.value = "";

    senhaCadastro.value = "";


    //----------------------------------------
    // SUCESSO
    //----------------------------------------

    alert("Cadastro realizado com sucesso!");

});



//==================================================
// LOGIN
//==================================================

btnEntrar.addEventListener("click", () => {

    const email = emailLogin.value.trim().toLowerCase();

    const senha = senhaLogin.value;


    //----------------------------------------
    // CAMPOS
    //----------------------------------------

    if (email === "" || senha === "") {

        alert("Preencha e-mail e senha.");

        return;

    }


    //----------------------------------------
    // LISTA
    //----------------------------------------

    const usuarios = obterUsuarios();


    //----------------------------------------
    // PROCURA
    //----------------------------------------

    const usuario = usuarios.find(
        usuario => usuario.email === email
    );


    //----------------------------------------
    // NÃO EXISTE
    //----------------------------------------

    if (!usuario) {

        alert("Usuário não encontrado.");

        return;

    }


    //----------------------------------------
    // SENHA
    //----------------------------------------

    if (usuario.senha !== senha) {

        alert("Senha incorreta.");

        return;

    }


    //----------------------------------------
    // LOGIN OK
    //----------------------------------------

    alert("Bem-vindo, " + usuario.nome + "!");


    // Guarda quem está logado

    localStorage.setItem(

        "usuarioLogado",

        JSON.stringify(usuario)

    );


    // ENTRA NO SITE

    window.location.href = "index.html";

});
//==================================================
// CONECTA LIBRAS
// Sistema de Cadastro e Login
// Parte 2
//==================================================


//==================================================
// MOSTRAR / OCULTAR SENHA
//==================================================

function alternarSenha(idCampo, idIcone) {

    const campo = document.getElementById(idCampo);
    const icone = document.getElementById(idIcone);

    if (!campo || !icone) return;

    if (campo.type === "password") {

        campo.type = "text";
        icone.classList.add("ativo");

    } else {

        campo.type = "password";
        icone.classList.remove("ativo");

    }

}


//==================================================
// MÁSCARA TELEFONE
//==================================================

if (telefoneCadastro) {

    telefoneCadastro.addEventListener("input", () => {

        let valor = telefoneCadastro.value;

        valor = valor.replace(/\D/g, "");

        valor = valor.replace(/^(\d{2})(\d)/g, "($1) $2");

        valor = valor.replace(/(\d{5})(\d)/, "$1-$2");

        telefoneCadastro.value = valor;

    });

}


//==================================================
// RECUPERAÇÃO DE SENHA
//==================================================

function recuperarSenha() {

    const email = prompt("Digite seu e-mail cadastrado:");

    if (email === null) return;

    const usuarios = obterUsuarios();

    const usuario = usuarios.find(
        u => u.email === email.trim().toLowerCase()
    );

    if (!usuario) {

        alert("E-mail não encontrado.");

        return;

    }

    alert(
        "Função preparada!\n\n" +
        "Quando existir um servidor em PHP, " +
        "um e-mail de recuperação será enviado."
    );

}


//==================================================
// VERIFICA SE EXISTE USUÁRIO LOGADO
//==================================================

function verificarLogin() {

    const usuario = localStorage.getItem("usuarioLogado");

    if (!usuario) {

        window.location.href = "login.html";

    }

}


//==================================================
// SAIR DO SISTEMA
//==================================================

function logout() {

    localStorage.removeItem("usuarioLogado");

    alert("Você saiu da sua conta.");

    window.location.href = "login.html";

}


//==================================================
// DADOS DO USUÁRIO LOGADO
//==================================================

function usuarioLogado() {

    const usuario = JSON.parse(
        localStorage.getItem("usuarioLogado")
    );

    return usuario;

}


//==================================================
// EXIBIR NOME DO USUÁRIO
//==================================================

function mostrarNomeUsuario(idElemento) {

    const elemento = document.getElementById(idElemento);

    if (!elemento) return;

    const usuario = usuarioLogado();

    if (usuario) {

        elemento.textContent = usuario.nome;

    }

}


//==================================================
// LIMPAR CAMPOS
//==================================================

function limparCamposCadastro() {

    if (nomeCadastro) nomeCadastro.value = "";
    if (telefoneCadastro) telefoneCadastro.value = "";
    if (emailCadastro) emailCadastro.value = "";
    if (senhaCadastro) senhaCadastro.value = "";

}


function limparCamposLogin() {

    if (emailLogin) emailLogin.value = "";
    if (senhaLogin) senhaLogin.value = "";

}


//==================================================
// ENTER PARA ENTRAR
//==================================================

if (senhaLogin) {

    senhaLogin.addEventListener("keypress", function(event) {

        if (event.key === "Enter") {

            btnEntrar.click();

        }

    });

}


//==================================================
// ENTER PARA CADASTRAR
//==================================================

if (senhaCadastro) {

    senhaCadastro.addEventListener("keypress", function(event) {

        if (event.key === "Enter") {

            btnCadastrar.click();

        }

    });

}


//==================================================
// FIM DO ARQUIVO
//==================================================


//==================================================
// MOSTRAR / OCULTAR SENHA (SVG)
//==================================================

const toggles = document.querySelectorAll(".toggleSenha");

toggles.forEach((toggle) => {

    const input = toggle.parentElement.querySelector("input");

    toggle.addEventListener("click", () => {

        // MOSTRAR SENHA
        if (input.type === "password") {

            input.type = "text";

            // OLHO ABERTO
            toggle.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg"
            height="24px"
            viewBox="0 -960 960 960"
            width="24px"
            fill="#7d78a8">

            <path d="M607.5-372.5Q660-425 660-500t-52.5-127.5Q555-680 480-680t-127.5 52.5Q300-575 300-500t52.5 127.5Q405-320 480-320t127.5-52.5Zm-204-51Q372-455 372-500t31.5-76.5Q435-608 480-608t76.5 31.5Q588-545 588-500t-31.5 76.5Q525-392 480-392t-76.5-31.5ZM214-281.5Q94-363 40-500q54-137 174-218.5T480-800q146 0 266 81.5T920-500q-54 137-174 218.5T480-200q-146 0-266-81.5ZM480-500Zm207.5 160.5Q782-399 832-500q-50-101-144.5-160.5T480-720q-113 0-207.5 59.5T128-500q50 101 144.5 160.5T480-280q113 0 207.5-59.5Z"/>
            </svg>
            `;

        } else {

            // ESCONDER SENHA
            input.type = "password";

            // OLHO CORTADO
            toggle.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg"
            height="24px"
            viewBox="0 -960 960 960"
            width="24px"
            fill="#7d78a8">

            <path d="m644-428-58-58q9-17 13.5-35.5T604-560q0-50-35-85t-85-35q-20 0-38.5 4.5T410-662l-58-58q29-16 61-24t66-8q83 0 141.5 58.5T679-552q0 34-8 66t-27 58ZM792-56 624-222q-35 11-71 16.5t-73 5.5q-146 0-266-81.5T40-500q32-81 96.5-145.5T284-742L56-968l56-56 736 736-56 56ZM480-280q11 0 20.5-.5T522-282L406-398q-8 8-13 18t-5 24q0 38 27 65t65 27Zm244-244q-15-37-41-70t-59-58L568-708q53 17 99 52t77 80q-14 29-34 57t-46 51ZM480-392Zm-151-75Zm307 307Z"/>
            </svg>
            `;
        }

    });

});