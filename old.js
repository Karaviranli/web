import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const scene = new THREE.Scene();

const ambientLight = new THREE.AmbientLight(0xffffff, 1); // 0.5 intensity for soft lighting
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(2,3,-5); // Işığın sahne üzerindeki pozisyonu
scene.add(directionalLight);


// Parent group for the model
const modelGroup = new THREE.Group();
scene.add(modelGroup);

const loader1 = new GLTFLoader();
let model;
loader.load('scene.gltf', function (gltf) {
    model = gltf.scene;
    modelGroup.add(model);  // Add the model to the parent group
    modelGroup.position.set(2,-1,-2); // Modeli sıfır eksenine yerleştir
    model.scale.set(1, 1, 1); // Modeli büyüt
    model.material.metalness = 0.5;
    }, undefined, function (error) {
    console.error(error);
});



const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0, 8); // Kamerayı modele yaklaştır ve hafif yukarıdan bak

// Renderer
const canvas = document.querySelector("canvas.threejs");
const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setAnimationLoop(animate);

// OrbitControls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; // Yumuşak kontrol
controls.dampingFactor = 0.05;

window.addEventListener("scroll", () => {
    // Get scroll position
    const scrollY = window.scrollY;

    model.position.y = scrollY * 0.01;

    model.rotation.x = scrollY * -0.00;
});

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Scroll Event Listener
window.addEventListener("scroll", () => {
    const scrollY = window.scrollY;
    const navbar = document.getElementById("navbar");

    if (scrollY < 800) {
        navbar.style.backgroundPosition = "top"; // Arka plan yukarıda başlar
    } else if (scrollY >= 800 && scrollY < 1000) {
        navbar.style.backgroundPosition = "bottom"; // Arka plan aşağıya iner
    } else {
        navbar.style.backgroundColor = "rgba(25, 25, 25, 1)"; // Bu noktada başka bir renk devreye girer
    }
});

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



// Animasyon fonksiyonu
function animate() {
    controls.update();
    renderer.render(scene, camera);

    if (model) {
        // Modelin kendini z ekseni etrafında roll yapması
        model.rotation.y += 0.03; // Roll hareketi
    }

    // Parent grubunu z ekseni etrafında 45 derece yatırmak
    modelGroup.rotation.z = Math.PI / 4; // 45 derece eğik
}
