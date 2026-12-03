import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';



export function loadModel1() {
    const canvas1 = document.querySelector('canvas.threejs-canvas');
    const scene1 = new THREE.Scene();
    const camera1 = new THREE.PerspectiveCamera(45, canvas1.width / canvas1.height, 0.1, 200);
    const renderer1 = new THREE.WebGLRenderer({ canvas: canvas1, antialias: true, alpha: true });

    renderer1.setSize(window.innerWidth, window.innerHeight);
    const controls1 = new OrbitControls(camera1, canvas1);
    controls1.enableDamping = true;
    controls1.dampingFactor = 0.05;

    const ambientLight1 = new THREE.AmbientLight(0xffffff, 1);
    scene1.add(ambientLight1);

    const directionalLight1 = new THREE.DirectionalLight(0xffffff, 8);
    directionalLight1.position.set( 2,4,2);
    scene1.add(directionalLight1);

    const modelGroup1 = new THREE.Group();
    scene1.add(modelGroup1);

    const loader1 = new GLTFLoader();
    let roket;
    loader1.load('roket.gltf', function (gltf) {
        roket = gltf.scene;
        modelGroup1.add(roket);
        modelGroup1.position.set(2,-1,-2);
        modelGroup1.rotation.z = Math.PI / 4;
        roket.scale.set(1, 1, 1);
    }, undefined, function (error) {
        console.error(error);
    });

    camera1.position.set(0, 0, 8);

    window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("scroll", () => {
    // Get scroll position
    const scrollY = window.scrollY;

    roket.position.y = scrollY * 0.01;

});


    function animate1() {
        controls1.update();
        renderer1.render(scene1, camera1);
        requestAnimationFrame(animate1);

        if (roket) {
            // Rocketin local ekseninde roll hareketi
            const rollAxis = new THREE.Vector3(0, 1, 0);  // Y ekseni etrafında roll yapıyoruz
            roket.rotateOnAxis(rollAxis, 0.03);  // Roll hareketi (y ekseni etrafında)
        }
        
    }
    animate1();
}