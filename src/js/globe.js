import { setupAtlas } from './atlas.js';
import { makePins } from './pins.js';
import * as THREE from 'three';
import gsap from 'gsap';

// Natural Earth 1:50m Admin 0 Countries, public domain.
// https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/
// The local file contains polygon rings in longitude, latitude order.
function makeMap(countries, maxSize) {
    const map = document.createElement('canvas');
    const width = innerWidth < 650 ? 2048 : 4096;
    map.width = Math.min(width, maxSize);
    map.height = map.width / 2;
    const ctx = map.getContext('2d');

    // Draw in degrees so the texture wraps around the sphere at the date line.
    const scale = map.width / 360;
    ctx.translate(map.width / 2, map.height / 2);
    ctx.scale(scale, -scale); // North goes up on the canvas.

    // Ocean
    ctx.fillStyle = '#9297cc';
    ctx.fillRect(-180, -90, 360, 180);

    // Land and borders. A ring is a closed outline.
    ctx.fillStyle = '#dce4c9';
    ctx.strokeStyle = '#838e97';
    ctx.lineWidth = 0.135;
    ctx.lineJoin = 'round';
    for (const country of countries) {
        ctx.beginPath();
        for (const ring of country) {
            ctx.moveTo(ring[0][0], ring[0][1]);
            for (const [longitude, latitude] of ring) {
                ctx.lineTo(longitude, latitude);
            }
            ctx.closePath();
        }
        ctx.fill('evenodd');
        ctx.stroke();
    }

    // Grid lines every 15 degrees
    ctx.beginPath();
    for (let lon = -180; lon < 180; lon += 15) {
        ctx.moveTo(lon, -90);
        ctx.lineTo(lon, 90);
    }
    for (let lat = -75; lat <= 75; lat += 15) {
        ctx.moveTo(-180, lat);
        ctx.lineTo(180, lat);
    }
    ctx.lineWidth = 0.15;
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.stroke();
    return map;
}

function makeTexture(map, renderer) {
    const texture = new THREE.CanvasTexture(map);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    // Keep borders sharp near the poles.
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
}

function addLights(scene) {
    const sun = new THREE.DirectionalLight(0xf7fff4, 2.05);
    sun.position.set(-4, 5, 6);
    const rim = new THREE.DirectionalLight(0xd5d4ff, 1.15);
    rim.position.set(1, 2, -3);
    scene.add(sun, rim, new THREE.HemisphereLight(0xfaf6ff, 0xadaed6, 1.45));
}

// Mouse and touch share the same drag controls.
function setupDrag(canvas, rotate, zoomBy, closeMenu) {
    // Each finger or mouse has its own pointer ID.
    const pointers = new Map();
    function distance() {
        const [a, b] = pointers.values();
        return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }
    canvas.onpointerdown = event => {
        if (event.button !== 0 || pointers.size >= 2) return;
        closeMenu();
        canvas.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, event);
    };
    canvas.onpointermove = event => {
        const last = pointers.get(event.pointerId);
        if (!last) return;
        // Two fingers zoom according to the change in distance.
        if (pointers.size === 2) {
            const oldDistance = distance();
            pointers.set(event.pointerId, event);
            if (oldDistance > 0) zoomBy(distance() / oldDistance);
            return;
        }

        // One pointer rotates. Pass the movement in pixels.
        pointers.set(event.pointerId, event);
        rotate(event.clientX - last.clientX, event.clientY - last.clientY);
    };

    function stopDrag(event) {
        pointers.delete(event.pointerId);
    }
    canvas.onpointerup = stopDrag;
    canvas.onpointercancel = stopDrag;
    canvas.onlostpointercapture = stopDrag;
}

export async function initGlobe() {
    const canvas = document.querySelector('#earth');
    const status = document.querySelector('#map-status');
    const portfolio = document.querySelector('#portfolio');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const atlas = document.querySelector('#destinations');
    const explore = document.querySelector('#explore');
    document.querySelector('#replay').onclick = () => location.assign(import.meta.env.BASE_URL);

    // On small screens the destination list opens from the header.
    function showAtlas(open) {
        atlas.classList.toggle('open', open);
        explore.setAttribute('aria-expanded', String(open));
    }
    explore.onclick = () => {
        if (atlas.classList.contains('open') || atlas.offsetWidth === 0) {
            showAtlas(!atlas.classList.contains('open'));
            if (atlas.classList.contains('open')) {
                const current = atlas.querySelector('[aria-pressed="true"]');
                const list = document.querySelector('#trips');
                if (!current) list.scrollTop = 0;
                (current || atlas.querySelector('button')).focus();
            }
        } else {
            atlas.querySelector('button').focus();
        }
    };
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && atlas.classList.contains('open')) {
            showAtlas(false);
            explore.focus();
        }
    });

    // Vite includes the data in the build and resolves the GitHub Pages path.
    let countries;
    try {
        const data = await import('../data/countries.json');
        countries = data.default;
    } catch (error) {
        status.textContent = 'Map data unavailable. Reload or check that the full build was uploaded.';
        console.error(error);
        return;
    }

    // Three.js is the only renderer. The flat map supplies its surface colours.
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch (error) {
        status.textContent = 'WebGL 2 is unavailable. Check browser hardware acceleration or try another browser.';
        console.error(error);
        return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 4;

    const map = makeMap(countries, renderer.capabilities.maxTextureSize);
    const geometry = new THREE.SphereGeometry(1, 128, 96);
    const material = new THREE.MeshStandardMaterial({
        map: makeTexture(map, renderer),
        roughness: 0.92
    });
    const earth = new THREE.Mesh(geometry, material);
    scene.add(earth);
    addLights(scene);

    const home = { lat: 46, lon: 5.3, zoom: 1 };
    // GSAP moves the current view towards the requested target.
    const sort = document.querySelector('#sort-trips');
    const list = document.querySelector('#trips');
    let saved;
    if (new URLSearchParams(location.search).has('atlas')) {
        try {
            saved = JSON.parse(sessionStorage.getItem('transit-atlas'));
        } catch {
            // Private browsing may disable storage. Use the home view.
        }
    }
    const view = saved?.view || { ...home };
    const target = { ...view };
    portfolio.classList.toggle('close-up', view.zoom > 1.18);
    let radius;
    const pins = makePins(scene, earth, canvas, selectPlace);
    const setSelected = setupAtlas(selectPlace, place => {
        pins.highlight(place);
        render();
    });
    pins.listen(render);

    function render() {
        // SphereGeometry places Greenwich on +X. Turn it towards the camera.
        earth.rotation.x = THREE.MathUtils.degToRad(view.lat);
        earth.rotation.y = THREE.MathUtils.degToRad(-90 - view.lon);
        camera.zoom = view.zoom;
        camera.updateProjectionMatrix();
        pins.update(radius * view.zoom);
        renderer.render(scene, camera);
    }

    function resize() {
        const width = innerWidth;
        const height = innerHeight;
        const compact = matchMedia('(max-width: 900px), (max-aspect-ratio: 5/4)').matches;
        // Leave room for both side panels on desktop.
        const maxWidth = compact ? width * 0.86 : width * 0.36;
        const diameter = Math.min(maxWidth, height * 0.6);
        radius = diameter / 2;
        portfolio.style.setProperty('--diameter', diameter + 'px');


        // Limit the number of pixels drawn on high resolution screens.
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2200 / Math.max(width, height)));
        renderer.setSize(width, height, false);
        camera.left = -width / diameter;
        camera.right = -camera.left;
        camera.top = height / diameter;
        camera.bottom = -camera.top;
        render();
    }

    // Only draw frames while the view is changing.
    function move(changes, duration = 0.22) {
        Object.assign(target, changes);
        target.zoom = THREE.MathUtils.clamp(target.zoom, 0.65, 5);
        target.lat = THREE.MathUtils.clamp(target.lat, -90, 90);
        portfolio.classList.toggle('close-up', target.zoom > 1.18);
        gsap.to(view, {
            ...target,
            duration: reduced.matches ? 0 : duration,
            ease: 'power2.out',
            overwrite: true,
            onUpdate: render
        });
    }

    function focusPlace(lat, lon, zoom) {
        // Take the shortest route, even after several full rotations.
        const turns = Math.round((view.lon - lon) / 360);
        move({ lat, lon: lon + turns * 360, zoom }, 0.75);
        showAtlas(false);
    }

    // Returning from either destination keeps the current atlas view.
    function saveView() {
        const { lat, lon, zoom } = view;
        const state = { view: { lat, lon, zoom }, sort: sort.value, scroll: list.scrollTop };
        try {
            sessionStorage.setItem('transit-atlas', JSON.stringify(state));
        } catch {
            // Galleries still work when storage is disabled.
        }
        history.replaceState(null, '', '?atlas');
    }

    document.querySelector('.sections a').addEventListener('click', saveView);

    // Save the view before the pin animation so Back returns to the same spot.
    let openingGallery = false;
    window.addEventListener('pageshow', event => {
        if (event.persisted && openingGallery) location.reload();
    });

    function selectPlace(place) {
        if (openingGallery) return;
        if (place.type === 'photography') {
            openingGallery = true;
            saveView();
            gsap.delayedCall(reduced.matches ? 0 : 0.75, () => {
                location.assign('gallery.html?destination=' + encodeURIComponent(place.id));
            });
        }
        setSelected(place);
        pins.select(place);
        focusPlace(place.latitude, place.longitude, 1.15);
        canvas.focus({ preventScroll: true });
    }

    function reset() {
        setSelected(null);
        pins.select(null);
        focusPlace(home.lat, home.lon, home.zoom);
    }

    function zoomBy(factor) {
        move({ zoom: target.zoom * factor });
    }

    // Buttons and keyboard shortcuts use the same controls.
    document.querySelector('#in').onclick = () => zoomBy(1.3);
    document.querySelector('#out').onclick = () => zoomBy(1 / 1.3);
    document.querySelector('#reset').onclick = reset;
    const keys = {
        ArrowLeft: () => move({ lon: target.lon - 10 }),
        ArrowRight: () => move({ lon: target.lon + 10 }),
        ArrowUp: () => move({ lat: target.lat + 10 }),
        ArrowDown: () => move({ lat: target.lat - 10 }),
        '+': () => zoomBy(1.3), '=': () => zoomBy(1.3),
        '-': () => zoomBy(1 / 1.3), Home: reset
    };
    canvas.onkeydown = event => {
        if (!Object.hasOwn(keys, event.key)) return;
        event.preventDefault();
        keys[event.key]();
    };

    canvas.addEventListener('wheel', event => {
        event.preventDefault();
        // Some mice report lines instead of pixels. Limit large jumps.
        let pixels = event.deltaY;
        if (event.deltaMode !== 0) pixels *= 16;
        pixels = THREE.MathUtils.clamp(pixels, -200, 200);
        zoomBy(Math.exp(-pixels * 0.002));
    }, { passive: false });

    function rotate(dx, dy) {
        const degreesPerPixel = THREE.MathUtils.radToDeg(1 / (radius * target.zoom));
        move({
            lon: target.lon - dx * degreesPerPixel,
            lat: target.lat + dy * degreesPerPixel
        }, 0.12);
    }

    setupDrag(canvas, rotate, zoomBy, () => showAtlas(false));
    window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextrestored', resize);
    resize();
    if (saved) {
        sort.value = saved.sort;
        sort.dispatchEvent(new Event('change'));
        list.scrollTop = saved.scroll;
    }
    status.hidden = true;
}

