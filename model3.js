import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function loadModel3() {
    const canvas3 = document.querySelector('canvas.threejs-canvas.three');
    const scene3 = new THREE.Scene();
    const camera3 = new THREE.PerspectiveCamera(45, canvas3.width / canvas3.height, 0.1, 200);
    const renderer3 = new THREE.WebGLRenderer({ canvas: canvas3, antialias: true, alpha: true });

    renderer3.setSize(window.innerWidth, window.innerHeight);
    const controls3 = new OrbitControls(camera3, canvas3);
    controls3.enableDamping = true;
    controls3.dampingFactor = 0.05;



    const ambientLight3 = new THREE.AmbientLight(0xffffff, 1);
    scene3.add(ambientLight3);

    const spotlight = new THREE.DirectionalLight(0xffffff, 10);
    spotlight.position.set(6, 8, 8);
    spotlight.penumbra = 0.2;
    spotlight.castShadow = true;
    scene3.add(spotlight);

    const modelGroup3 = new THREE.Group();
    scene3.add(modelGroup3);

    const loader3 = new GLTFLoader();
    let grvyk;
    loader3.load('grvyk.gltf', function (gltf) {
        grvyk = gltf.scene;
        modelGroup3.add(grvyk);
        grvyk.position.set(-4,-3, 0);
        grvyk.scale.set(1, 1, 1);
    }, undefined, function (error) {
        console.error(error);
    });

    camera3.position.set(0, 3, 8);

    window.addEventListener("resize", () => {
        camera3.aspect = window.innerWidth / window.innerHeight;
        camera3.updateProjectionMatrix();
        renderer3.setSize(window.innerWidth, window.innerHeight);
    });

    // Add mousemove event listener
    window.addEventListener('mousemove', (event) => {
        const mouseX = (event.clientX / window.innerWidth) * 2 - 1;
        const mouseY = -(event.clientY / window.innerHeight) * 2 + 1;

        if (grvyk) {
            modelGroup3.position.x = mouseX * 0.2; // Adjust the multiplier for sensitivity
            modelGroup3.position.y = mouseY * 0.2; // Adjust the multiplier for sensitivity
        }
    });

    function animate3() {
        controls3.update();
        if (grvyk) {
            modelGroup3.position.x = Math.sin(Date.now() * 0.001) * 0.1; // Adjust the multiplier for amplitude

            modelGroup3.rotation.y = Math.cos(Date.now() * 0.001) * 0.1;
        }
        renderer3.render(scene3, camera3);
        requestAnimationFrame(animate3);
    }
    animate3();
}
