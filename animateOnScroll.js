function animateOnScroll(canvasID, videoInfo) {
  const canvas = document.getElementById(canvasID);
  const canvasContext = canvas.getContext("2d");
  canvas.height = window.innerHeight;
  canvas.width = window.innerWidth;
  let imagesLoaded = 0;

  const fps = 24;  // Kaç FPS'lik bir animasyon isteniyorsa buraya ekleyin
  const fpsInterval = 1000 / fps;  // scrollTrigger süresi hesaplamasında kullanılan değer

  // Tüm resimleri yükleyin ve yüklenme durumunu takip edin
  for (let i = 0; i <= videoInfo.totalFrames; i++) {
    const img = new Image();
    img.src = videoInfo.currentImage(i);
    img.onload = () => {
      imagesLoaded++;
      if (imagesLoaded === videoInfo.totalFrames + 1) {
        startAnimation(); // Tüm resimler yüklendiğinde animasyonu başlat
        const loadingScreen = document.getElementById('loading-screen');
        loadingScreen.classList.add('hidden');  // Yüklenme ekranını gizle
      }
    };
    img.onerror = () => {
      console.error(`Image failed to load: ${videoInfo.currentImage(i)}`);
    };
    videoInfo.images.push(img);
  }

  function startAnimation() {
    gsap.to(videoInfo, {
      currentFrame: videoInfo.totalFrames,
      snap: "currentFrame",
      ease: "none",
      scrollTrigger: {
        trigger: canvas,
        start: "top top",
        end: `+=${videoInfo.totalFrames * fpsInterval}`,
        scrub: 1,
        pin: true,
        //markers: true,  // Test aşamasında markerları görmek için açabilirsiniz
        onUpdate: render,
      },
    });
  }

  function render() {
    let frameIndex = Math.floor(videoInfo.currentFrame);
    if (videoInfo.images[frameIndex] && videoInfo.images[frameIndex].complete) {
      canvasContext.clearRect(0, 0, canvas.width, canvas.height); // Temizle
      canvasContext.drawImage(videoInfo.images[frameIndex], 0, 0, canvas.width, canvas.height); // Çiz
    } else {
      console.warn(`Frame ${frameIndex} not loaded yet.`);
    }
  }

  // Pencere boyutu değiştiğinde canvas ayarlarını güncelle
  window.addEventListener("resize", () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    render();  // Ekranı yeniden çizmek için render fonksiyonunu çağır
  });
}
