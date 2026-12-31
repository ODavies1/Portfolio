import * as THREE from 'three';

function buildPlane(scene) {
    const white = 0xfffaf7;
    const purple = 0x785da5;
    const silver = 0xe0dff1;
    const dark = 0x181831;

    // X moves a part left or right, Y moves it up or down, Z brings it closer.
    function addPart(shape, colour, x, y, z) {
        const material = new THREE.MeshStandardMaterial({ color: colour, side: THREE.DoubleSide });
        const part = new THREE.Mesh(shape, material);
        part.position.set(x, y, z);
        scene.add(part);
        return part;
    }

    // Stretch a ball to make a rounded nose or a window.
    function oval(colour, x, y, z, width, height, depth) {
        const ball = addPart(new THREE.SphereGeometry(1, 24, 16), colour, x, y, z);
        ball.scale.set(width, height, depth);
    }

    // The main body is a cylinder turned on its side.
    const body = addPart(new THREE.CylinderGeometry(0.57, 0.57, 6, 32), white, 0.4, 0, 0);
    body.rotation.z = Math.PI / 2;
    oval(white, 3.4, 0, 0, 1.55, 0.57, 0.57);

    const tail = addPart(new THREE.CylinderGeometry(0.13, 0.57, 2.3, 32), white, -3.75, 0, 0);
    tail.rotation.z = Math.PI / 2;

    // Purple upright tail fin
    const fin = new THREE.Shape();
    fin.moveTo(-4.6, 0);
    fin.lineTo(-5, 1.8);
    fin.lineTo(-4.4, 1.8);
    fin.lineTo(-2.8, 0);
    addPart(new THREE.ShapeGeometry(fin), purple, 0, 0, 0);

    // Passenger windows and cockpit
    for (let i = 0; i < 18; i++) {
        oval(dark, -2.35 + i / 3, 0.11, 0.55, 0.078, 0.12, 0.03);
    }
    oval(dark, 4.12, 0.18, 0.34, 0.39, 0.11, 0.21);

    // Draw the same wing on both sides, with a smaller copy near the tail.
    const wing = new THREE.Shape();
    wing.moveTo(-1, 0);
    wing.lineTo(1.2, 0);
    wing.lineTo(-1.85, 4.5);
    wing.lineTo(-2.4, 4.5);

    for (const side of [-1, 1]) {
        const mainWing = addPart(new THREE.ShapeGeometry(wing), silver, 0, -0.2, 0);
        mainWing.rotation.x = side * 1.48;

        const tailWing = addPart(new THREE.ShapeGeometry(wing), silver, -4, 0.1, 0);
        tailWing.rotation.x = mainWing.rotation.x;
        tailWing.scale.setScalar(0.4);

        const engine = addPart(new THREE.CylinderGeometry(0.36, 0.32, 1.2, 24),
            white, 0, -0.45, side * 1.65);
        engine.rotation.z = -Math.PI / 2;
        oval(dark, 0.6, -0.45, side * 1.65, 0.02, 0.28, 0.28);
    }
}

export function drawAircraft(canvas) {
    // Draw at double size so the edges stay smooth.
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = Math.round(canvas.width * 0.54);
    const ctx = canvas.getContext('2d');
    const surface = document.createElement('canvas');
    const context = surface.getContext('webgl2', { alpha: true, antialias: true });

    // A simple silhouette for browsers without 3D support.
    if (!context) {
        ctx.scale(canvas.width / 110, canvas.height / 50);
        ctx.fillStyle = '#493769';
        ctx.fill(new Path2D('M5 8H11L23 19H80Q94 19 102 26Q103 31 88 31H65L36 44H29L44 31H24L4 25L10 23Z'));
        return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-5.4, 5.4, 2.92, -2.92, 0.1, 100);
    camera.position.set(2, 9.5, 16);
    camera.lookAt(0, 0, 0);

    const sun = new THREE.DirectionalLight(0xfffaff, 2.65);
    sun.position.set(5, 8, 3);
    scene.add(sun, new THREE.HemisphereLight(0xfffaff, 0x957abb, 1.65));

    // GSAP moves the canvas, so Three.js only needs to draw once.
    const renderer = new THREE.WebGLRenderer({ canvas: surface, context, alpha: true });
    try {
        buildPlane(scene);
        scene.rotation.z = 0.17;
        renderer.setSize(canvas.width, canvas.height, false);
        renderer.render(scene, camera);
        ctx.drawImage(surface, 0, 0);
    } finally {
        for (const part of scene.children) {
            if (part.isMesh) {
                part.geometry.dispose();
                part.material.dispose();
            }
        }
        renderer.dispose();
        renderer.forceContextLoss();
    }
}
