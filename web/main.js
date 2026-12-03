
// Initialize a new Lenis instance for smooth scrolling
const lenis = new Lenis();

// Synchronize Lenis scrolling with GSAP's ScrollTrigger plugin
lenis.on('scroll', ScrollTrigger.update);

// Add Lenis's requestAnimationFrame (raf) method to GSAP's ticker
// This ensures Lenis's smooth scroll animation updates on each GSAP tick
gsap.ticker.add((time) => {
  lenis.raf(time * 1000); // Convert time from seconds to milliseconds
});

// Disable lag smoothing in GSAP to prevent any delay in scroll animations
gsap.ticker.lagSmoothing(0);


document.addEventListener("DOMContentLoaded", function() {
    const scrollArrow = document.getElementById('scrollArrow');

    scrollArrow.addEventListener('click', function() {
        window.scrollBy({
            top: window.innerHeight, // Sayfanın yüksekliği kadar kaydırır
            behavior: 'smooth' // Akıcı bir kaydırma efekti sağlar
        });
    });
});

// Scroll event ve diğer genel işlevler burada kalabilir
window.addEventListener("scroll", () => {
    // Get scroll position
    const scrollY = window.scrollY;
    const navbar = document.getElementById("navbar");

    // Sayfa kaydırma aralığına göre arka plan rengini ayarla
    if (scrollY < 800) {
        // 100 pikselden az kaydırıldığında arka plan rengi şeffaf
        navbar.style.backgroundColor = "rgba(0, 0, 0, 0)";
    } else if (scrollY >= 800 && scrollY < 1000) {
        // 100-800 piksel aralığında siyah arka plan
        navbar.style.backgroundColor = "rgba(0, 0, 0, 1)";
    } else {
        // 800 pikselden fazla kaydırıldığında arka plan rengini başka bir renk yap
        navbar.style.backgroundColor = "rgba(0, 0, 0, 1)"; // Burada istediğiniz rengi kullanabilirsiniz
    }
});




const degiskenYazi = document.querySelector('.degisken');
const kelimeler = [
  'Teknolojiktir.',
  'Geliştiricidir.',
  'Sosyaldir.',
  'Ailedir.',
  'Kalitedir.',
  'Tanınır.'
];

let kelimeIndex = 0;

function degisenYazi() {
  degiskenYazi.innerHTML = `<span>${kelimeler[kelimeIndex]}</span>`;
  kelimeIndex = (kelimeIndex + 1) % kelimeler.length; // Sonsuz döngü
}

// Başlangıçta çalıştır ve her 2 saniyede bir değiştir
degisenYazi();
setInterval(degisenYazi, 2000);



  let lastScrollTop = 0;
const navbar = document.getElementById("navbar");

window.addEventListener("scroll", () => {
    const currentScrollTop = window.scrollY;

    if (currentScrollTop > lastScrollTop) {
        // Scrolling down
        navbar.classList.add("hidden");
    } else {
        // Scrolling up
        navbar.classList.remove("hidden");
    }

    lastScrollTop = currentScrollTop <= 0 ? 0 : currentScrollTop; // For Mobile or negative scrolling
});

function toggleMenu() {
  document.querySelector('.menu-dropdown').classList.toggle('menu-open');
}

function girisYap() {
  // Geri bildirim mesajını görünür yap
  const feedback = document.getElementById("feedback");
  feedback.style.display = "block";
  
  // Mesajı bir süre sonra kaybetmek için 3 saniye sonra gizle
  setTimeout(() => {
      feedback.style.display = "none";
  }, 3000);
}