gsap.registerPlugin(ScrollTrigger);

const demoVideo1Info = {
  totalFrames: 308,
  totalTime: 6,
  images: [],
  currentFrame: 0,
  currentImage: (index) =>
    `./tmp/${index.toString().padStart(4, "0")}.png`,
  
};

animateOnScroll("demo_video1", demoVideo1Info);
