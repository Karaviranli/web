import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// Sahneyi oluşturma
export function loadModel4() {
    const canvas4 = document.querySelector('canvas.threejs-canvas.four');
    const scene4 = new THREE.Scene();
    const camera4 = new THREE.PerspectiveCamera(45, canvas4.width / canvas4.height, 0.1, 2000); // Far clip'i artırdım
    const renderer4 = new THREE.WebGLRenderer({ canvas: canvas4, antialias: true, alpha: false });
    renderer4.setSize(window.innerWidth, window.innerHeight);

    // Kameranın bakacağı hedef noktayı ayarla (y ekseninde 100 noktasına odaklanacak)
    camera4.position.set(0, 350, 280); // Kamerayı y=100, z=280 konumuna koyuyoruz
    camera4.lookAt(new THREE.Vector3(0, 250, 0)); // Kamera y=100 noktasına bakıyor

    // OrbitControls ayarları
    const controls4 = new OrbitControls(camera4, canvas4);
    controls4.target.set(0, 250, 0); // OrbitControls'un da hedefi y=100, z=0
    controls4.update(); // Hedefi güncellemek için çağırdık
    controls4.autoRotate = true;

        // Işık ekleme
        const ambientLight4 = new THREE.AmbientLight(0xffffff, 0.8);
        scene4.add(ambientLight4);


        const pointLight4 = new THREE.PointLight(0xffffff, 1);
        pointLight4.position.set(5, 5, 5);
        scene4.add(pointLight4);

        // Küreyi noktalarla oluşturma (kıtalar iç noktalar dahil)
        const globeRadius = 200;
        const globe = new THREE.Group();
        scene4.add(globe);

        const pointMaterial = new THREE.PointsMaterial({
            color: 0xffffff, // Beyaz noktalar
            size: 1.5,       // Nokta büyüklüğü
            transparent: true,
            opacity: 0.8
        });

        // Kıtalar için noktaların yerleştirilmesi (iç noktalar dahil)
        fetch('https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json')
            .then(response => response.json())
            .then(data => {
                data.features.forEach(feature => {
                    const coordinates = feature.geometry.coordinates;
                    coordinates.forEach(polygon => {
                        polygon.forEach(pointSet => {
                            pointSet.forEach(point => {
                                const lat = point[1];
                                const lon = point[0];
                                const phi = (90 - lat) * (Math.PI / 180);
                                const theta = (lon + 180) * (Math.PI / 180);

                                const x = globeRadius * Math.sin(phi) * Math.cos(theta);
                                const y = globeRadius * Math.cos(phi);
                                const z = globeRadius * Math.sin(phi) * Math.sin(theta);

                                const pointGeometry = new THREE.BufferGeometry();
                                const positions = new Float32Array([x, y, z]);
                                pointGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

                                const pointMesh = new THREE.Points(pointGeometry, pointMaterial);
                                globe.add(pointMesh);
                            });
                        });
                    });
                });
            });

        // Wireframe (tel kafes) eklenmesi
        const wireframeMaterial = new THREE.MeshBasicMaterial({
            color: 0x0000dd, // Tel kafes rengi: mavi
            wireframe: true,
            transparent: true,
            opacity: 0.05    // Hafif şeffaflık
        });
        const sphereGeometry = new THREE.SphereGeometry(globeRadius, 32, 32);
        const wireframeMesh = new THREE.Mesh(sphereGeometry, wireframeMaterial);
        scene4.add(wireframeMesh); // Tel kafesi sahneye ekleme
    
        // Mouse hareketine bağlı dünya rotasyonu
        let mouseX = 0;
        const fullRotations = 0.3; // Tam 3 tur
        const rotationSpeed = fullRotations * Math.PI * 2; // 3 tur için gereken toplam açı
    
        document.addEventListener('mousemove', (event) => {
            mouseX = (event.clientX / window.innerWidth) * 2 - 1; // Ekran genişliğine göre normalleştirildi
        });
    
        function rotateGlobe() {
            const targetRotation = mouseX * rotationSpeed; // Mouse hareketine bağlı rotasyon hesaplanıyor
            globe.rotation.y += (targetRotation - globe.rotation.y) * 0.05; // Daha yumuşak geçiş
        }
    
        window.addEventListener('resize', () => {
            camera4.aspect = window.innerWidth / window.innerHeight;
            camera4.updateProjectionMatrix();
            renderer4.setSize(window.innerWidth, window.innerHeight);
        });
    
        function animate4() {
            requestAnimationFrame(animate4);
    
            rotateGlobe(); // Mouse hareketine göre küre döndürülüyor
            controls4.update();  // OrbitControls güncelleniyor
            renderer4.render(scene4, camera4);
        }
    
        animate4();
    }