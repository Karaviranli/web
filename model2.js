import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RectAreaLightHelper } from 'three/examples/jsm/helpers/RectAreaLightHelper.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';


export function loadModel2() {
    const canvas2 = document.querySelector('canvas.threejs-canvas.second');
    const scene2 = new THREE.Scene();
    const camera2 = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
    const renderer2 = new THREE.WebGLRenderer({ canvas: canvas2, antialias: true, alpha: false });

    renderer2.setSize(window.innerWidth, window.innerHeight);

    // Kamera pozisyonu ve rotası
    camera2.position.set(0, 12, 15);
    // Y ekseninde 45 derece döndür
    const rotationAngle = Math.PI / -5; // 45 dereceyi radiana çeviriyoruz
    camera2.rotateX(rotationAngle);

    const cameraGroup = new THREE.Group();
    cameraGroup.add(camera2);  // Kamera bu grubun child'ı oluyor
    scene2.add(cameraGroup);   // Grup sahneye ekleniyor

    const pointLight = new THREE.PointLight(0xffffff, 180, 100);  // Renk, güç, menzil
    pointLight.position.set(0, 8, 15);  // Ortaya yerleştirildi
    scene2.add(pointLight);

    // RectAreaLight uniform'larını başlatma
    RectAreaLightUniformsLib.init();

    // Işık yoğunluğu ve boyutu
    const lightIntensity = 2;
    const lightWidth = 15;
    const lightHeight = 8;

    // Odanın dört bir yanına ışık yerleştirilmesi
    const rectLight1 = new THREE.RectAreaLight(0xffffff, lightIntensity, lightWidth, lightHeight);
    rectLight1.position.set(20, 3, 15);  // Sağ taraf (X pozitif)
    scene2.add(rectLight1);
    scene2.add(new RectAreaLightHelper(rectLight1));

    const rectLight2 = new THREE.RectAreaLight(0x0000cc, lightIntensity, lightWidth, lightHeight);
    rectLight2.position.set(-20, 3, 15);  // Sol taraf (X negatif)
    scene2.add(rectLight2);
    scene2.add(new RectAreaLightHelper(rectLight2));

    const rectLight3 = new THREE.RectAreaLight(0xffffff, lightIntensity, lightWidth, lightHeight);
    rectLight3.position.set(0, 3, 40);  // Ar-Ge
    scene2.add(rectLight3);
    scene2.add(new RectAreaLightHelper(rectLight3));

    const rectLight4 = new THREE.RectAreaLight(0xffffff, lightIntensity, lightWidth, lightHeight);
    rectLight4.position.set(0, 3, -10);  // İha
    scene2.add(rectLight4);
    scene2.add(new RectAreaLightHelper(rectLight4));

    // Işıkları kameraya doğru yönlendirme
    const lights = [rectLight1, rectLight2, rectLight3, rectLight4];
    lights.forEach(light => {
        light.lookAt(camera2.position);  // Işıkları kameraya bakacak şekilde yönlendir
    });

    // Zemin ekleme
    const geoFloor = new THREE.BoxGeometry(2000, 0.1, 2000);
    const matStdFloor = new THREE.MeshStandardMaterial({ color: 0xbcbcbc, roughness: 0.1, metalness: 0 });
    const mshStdFloor = new THREE.Mesh(geoFloor, matStdFloor);
    scene2.add(mshStdFloor);

    // Model ekleme ve animasyon ayarları
    const modelGroup2 = new THREE.Group();
    scene2.add(modelGroup2);

    const loader2 = new GLTFLoader();
    let mius;
    loader2.load('mıus.gltf', function (gltf) {
        mius = gltf.scene;
        modelGroup2.add(mius);
        
        const loadingScreen = document.getElementById('loading-screen');
        loadingScreen.classList.add('hidden');

        mius.position.set(0, 1, 0);
        modelGroup2.rotation.y = Math.PI / 2;
        mius.scale.set(1, 1, 1);
    }, undefined, function (error) {
        console.error(error);
    });

    const modelGroup1 = new THREE.Group();
    scene2.add(modelGroup1);

    let roket;
    loader2.load('roket.gltf', function (gltf) {
        roket = gltf.scene;
        modelGroup1.add(roket);
        modelGroup1.position.set(10, 1, 17);
        modelGroup1.rotation.z = Math.PI / 4;
        modelGroup1.rotation.y = -Math.PI / 2;
        roket.scale.set(2, 2, 2);
    }, undefined, function (error) {
        console.error(error);
    });

    // Pencere boyutu değiştiğinde kamera ve renderer ayarlarını güncelle
    window.addEventListener("resize", () => {
        camera2.aspect = window.innerWidth / window.innerHeight;
        camera2.updateProjectionMatrix();
        renderer2.setSize(window.innerWidth, window.innerHeight);
    });

    const targets = [
        new THREE.Vector3(0, 0, -8),  // Hedef 1
        new THREE.Vector3(20, -1, 15),  // Hedef 2
        new THREE.Vector3(0, 2, 30),  // Hedef 3
        new THREE.Vector3(-20, 0, 15)  // Hedef 4
    ];
    
    const models = ['mius', 'roket', 'uluslararası', 'Ar-ge']; // Modellerin isimleri
    let currentTargetIndex = 0;

    function updateCameraTarget() {
        camera2.lookAt(targets[currentTargetIndex]);
    }
    
    function updateText() {
        const model = getCurrentModel(); // Mevcut modeli al
        const item1h1 = document.querySelector('.item1 h1');
        const item2h1 = document.querySelector('.item2 h1');
        const item1p = document.querySelector('.item1 p');
        const item2p = document.querySelector('.item2 p');

    
        if (model === 'mius') {
            item1h1.textContent = ' SAVASAN IHA';
            item1p.textContent = "Savaşan İha, yazılım";
            item2h1.textContent = ' SERBEST IHA';
            item2p.textContent = "Serbest iha uçuş";
        } else if (model === 'roket') {
            item1h1.textContent = 'ROKET ';
            item1p.textContent = "İkarus R-7 Roket Takımı"
            } else if (model === 'uluslararası') {
            item1h1.textContent = 'ULUSLARARASI ';
            item2h1.textContent = 'ULUSLARARASI ';
        } else if (model === 'Ar-ge') {
            item1h1.textContent = 'AR-GE ';
            item2h1.textContent = '';
        }
    }
    
    function getCurrentModel() {
        return models[currentTargetIndex]; // Mevcut hedef indeksine göre modeli döndür
    }
    
    window.addEventListener('keydown', (event) => {
        if (event.code === 'ArrowLeft') {
            currentTargetIndex = (currentTargetIndex + 1) % targets.length;  // Sonraki hedef
        } else if (event.code === 'ArrowRight') {
            currentTargetIndex = (currentTargetIndex - 1 + targets.length) % targets.length;  // Önceki hedef
        }
        updateCameraTarget();
        updateText();
    });

    let resizeTimeout;
    window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        camera2.aspect = window.innerWidth / window.innerHeight;
        camera2.updateProjectionMatrix();
        renderer2.setSize(window.innerWidth, window.innerHeight);
    }, 200);  // 200ms bekleyerek optimize et
});

    

    function animate2(timestamp) {
        const time = timestamp * 0.002;  // Zaman faktörü
        const amplitude = 0.1;  // Salınım genişliği

        // Model salınım hareketi
        if (mius) {
            modelGroup2.position.y = Math.sin(time) * amplitude;  // Yukarı-aşağı salınım
            modelGroup2.position.x = Math.sin(time * 0.5) * amplitude;  // Sağ-sol salınım
            modelGroup2.rotation.x = Math.sin(time * 0.3) * 0.05;  // Hafif pitch hareketi
        }

        if (roket) {
            // Rocketin local ekseninde roll hareketi
            const rollAxis = new THREE.Vector3(0, 1, 0);  // Y ekseni etrafında roll yapıyoruz
            roket.rotateOnAxis(rollAxis, 0.03);  // Roll hareketi (y ekseni etrafında)
        }

        renderer2.render(scene2, camera2);
        requestAnimationFrame(animate2);
    }

    //requestAnimationFrame(animate2);
}
