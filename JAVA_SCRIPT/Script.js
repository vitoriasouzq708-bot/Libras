
// const slides = document.querySelector('.slides');
// const cards = document.querySelectorAll('.card');

// let index = 0;
// const total = cards.length;

// function nextSlide(){

//     index++;

//     slides.style.transition = "transform 4s ease-in-out";
//     slides.style.transform = `translateX(-${index * 100}%)`;

//     // quando chegar no "clone do primeiro"
//     if(index === total - 1){

//         setTimeout(() => {

//             // tira transição pra resetar invisível
//             slides.style.transition = "none";
//             index = 0;
//             slides.style.transform = "translateX(0)";

//         }, 4000); // TEM QUE IGUALAR O TEMPO DA TRANSIÇÃO

//     }
// }

// setInterval(nextSlide, 10000); // MAIS DEVAGAR ENTRE CADA TROCA



const slides=document.querySelector(".slides");
const cards=document.querySelectorAll(".card");
const next=document.querySelector(".next");
const prev=document.querySelector(".prev");
const dotsContainer=document.querySelector(".dots");

let index=0;

cards.forEach((_,i)=>{
    const dot=document.createElement("div");
    dot.classList.add("dot");
    if(i===0) dot.classList.add("active");

    dot.addEventListener("click",()=>{
        index=i;
        atualizar();
    });

    dotsContainer.appendChild(dot);
});

const dots=document.querySelectorAll(".dot");

function atualizar(){
    slides.style.transform=`translateX(-${index*100}%)`;
    dots.forEach(dot=>dot.classList.remove("active"));
    dots[index].classList.add("active");
}

function proximo(){
    index++;
    if(index>=cards.length) index=0;
    atualizar();
}

function anterior(){
    index--;
    if(index<0) index=cards.length-1;
    atualizar();
}

next.addEventListener("click",proximo);
prev.addEventListener("click",anterior);