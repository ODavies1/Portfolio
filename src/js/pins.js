import * as THREE from 'three';
import places from '../data/destinations.json';

// Use the same Greenwich meridian and north pole as the Earth texture.
function location(place) {
    const lat = THREE.MathUtils.degToRad(place.latitude);
    const lon = THREE.MathUtils.degToRad(place.longitude);
    return new THREE.Vector3(
        Math.cos(lat) * Math.cos(lon),
        Math.sin(lat),
        -Math.cos(lat) * Math.sin(lon)
    );
}

export function makePins(scene, earth, canvas, selectPlace) {
    const tooltip = document.querySelector('#pin-label');
    const ball = new THREE.SphereGeometry(1, 24, 16);
    const needle = new THREE.CylinderGeometry(0.7, 0.25, 1, 8);
    const silver = new THREE.MeshStandardMaterial({ color: 0xf0edf8 });
    const up = new THREE.Vector3(0, 1, 0);
    const pins = places.map(place => {
        const color = place.type === 'design' ? '#E5AF39' : '#C94C3E';
        const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.32 });
        const head = new THREE.Mesh(ball, paint);
        const stem = new THREE.Mesh(needle, silver);
        scene.add(head, stem);
        return { place, head, stem, anchor: location(place), tip: new THREE.Vector3() };
    });

    // Keep a label clear of other pin heads, especially around Amsterdam.
    function showLabel(pin, visible) {
        const x = innerWidth / 2 + pin.x;
        const y = innerHeight / 2 - pin.y;
        if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) {
            tooltip.hidden = true;
            return;
        }
        const place = pin.place;
        const label = place.type === 'design' ? 'Netherlands · Design' : place.name;
        if (tooltip.textContent !== label) tooltip.textContent = label;
        tooltip.hidden = false;
        const margin = tooltip.offsetWidth / 2 + 6;
        const centre = THREE.MathUtils.clamp(x, margin, innerWidth - margin);
        let top = y - 22 - tooltip.offsetHeight;
        for (const other of visible.slice().sort((a, b) => a.y - b.y)) {
            const otherY = innerHeight / 2 - other.y;
            if (Math.abs(innerWidth / 2 + other.x - centre) > margin + size) continue;
            if (otherY < top - size || otherY > top + tooltip.offsetHeight + size) continue;
            top = otherY - 22 - tooltip.offsetHeight;
        }
        tooltip.style.left = centre + 'px';
        tooltip.style.top = (top < 95 ? y + 22 : top) + 'px';
    }

    let hover = null;
    let selected = null;
    let size;

    function update(radius) {
        size = Math.min(12, Math.max(7, radius * 0.033));
        earth.updateMatrixWorld();
        const visible = [];
        for (const pin of pins) {
            pin.tip.copy(pin.anchor).applyMatrix4(earth.matrixWorld);
            pin.head.visible = pin.stem.visible = pin.tip.z > 0;
            if (!pin.head.visible) continue;

            // Work in screen pixels so the heads stay easy to tap at any zoom.
            pin.x = pin.tip.x * radius;
            pin.y = pin.tip.y * radius + size * 2;
            if (pin.place.id === 'wondr') pin.x -= 26;
            if (pin.place.id === 'de-haar') pin.x += 26;
            if (pin.place.type === 'design') pin.y += 22;
            visible.push(pin);
        }

        // Separate nearby heads while keeping the needle tips fixed.
        const spacing = Math.max(26, size * 2.5);
        for (let pass = 0; pass < 12; pass++) {
            for (const a of visible) {
                for (const b of visible) {
                    if (a === b) continue;
                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const distance = Math.hypot(dx, dy);
                    if (distance >= spacing) continue;
                    const push = (spacing - distance) / 2;
                    const x = distance ? push * dx / distance : push;
                    const y = distance ? push * dy / distance : 0;
                    a.x += x;
                    a.y += y;
                    b.x -= x;
                    b.y -= y;
                }
            }
        }

        tooltip.hidden = !visible.some(pin => pin.place === (hover || selected));
        for (const pin of visible) {
            const { head, stem, tip, place } = pin;
            const active = place === selected || place === hover;
            head.position.set(pin.x / radius, pin.y / radius, 1 + 15 / radius);
            head.scale.setScalar(size * (active ? 1.25 : 1) / radius);
            head.material.emissive.setHex(active ? 0x512112 : 0);
            const direction = head.position.clone().sub(tip);
            stem.position.copy(tip).lerp(head.position, 0.5);
            stem.scale.set(1.7 / radius, direction.length(), 1.7 / radius);
            stem.quaternion.setFromUnitVectors(up, direction.normalize());

            if (place === (hover || selected)) showLabel(pin, visible);
        }
    }

    // Pick the nearest visible head, with a little extra room for touch.
    function pick(event) {
        let closest = size + 7;
        let result = null;
        for (const pin of pins) {
            if (!pin.head.visible) continue;
            const distance = Math.hypot(event.clientX - innerWidth / 2 - pin.x,
                event.clientY - innerHeight / 2 + pin.y);
            if (distance < closest) {
                closest = distance;
                result = pin.place;
            }
        }
        return result;
    }

    let start;
    canvas.addEventListener('pointerdown', event => {
        start = event.isPrimary && event.button === 0 ? event : null;
    });
    canvas.addEventListener('pointerup', event => {
        if (start && start.pointerId === event.pointerId) {
            const place = pick(event);
            if (place && place === pick(start)) selectPlace(place);
        }
        start = null;
    });

    return {
        update,
        select(place) { selected = place; hover = null; },
        highlight(place) { hover = place; },
        listen(render) {
            function show(place) {
                canvas.style.cursor = place ? 'pointer' : '';
                if (hover === place) return;
                hover = place;
                render();
            }
            canvas.addEventListener('pointermove', event => {
                if (start && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 5) start = null;
                show(event.buttons ? null : pick(event));
            });
            canvas.addEventListener('pointerleave', () => show(null));
        }
    };
}
