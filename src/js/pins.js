import * as THREE from 'three';
import places from '../data/destinations.json';

// Use the same Greenwich meridian and north pole as the Earth texture.
function getAnchor(place) {
    const lat = THREE.MathUtils.degToRad(place.latitude);
    const lon = THREE.MathUtils.degToRad(place.longitude);
    // The Earth has radius 1. Each point sits on its surface.
    return new THREE.Vector3(
        Math.cos(lat) * Math.cos(lon),
        Math.sin(lat),
        -Math.cos(lat) * Math.sin(lon)
    );
}

// 1. Build the pin heads and needles once.
function createPins(scene) {
    const ball = new THREE.SphereGeometry(1, 24, 16);
    const needle = new THREE.CylinderGeometry(0.7, 0.25, 1, 8);
    const silver = new THREE.MeshStandardMaterial({ color: 0xf0edf8 });
    const pins = [];
    for (const place of places) {
        const color = place.type === 'design' ? '#E5AF39' : '#C94C3E';
        const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.32 });
        const head = new THREE.Mesh(ball, paint);
        const stem = new THREE.Mesh(needle, silver);
        scene.add(head, stem);
        // The anchor stays on the map. The tip follows the rotating globe.
        const anchor = getAnchor(place);
        const tip = new THREE.Vector3();
        pins.push({ place, head, stem, anchor, tip });
    }
    return pins;
}

// 2. Find the pins on the front of the globe.
function getVisiblePins(pins, earth, radius, size) {
    earth.updateMatrixWorld();
    const visible = [];
    for (const pin of pins) {
        pin.tip.copy(pin.anchor).applyMatrix4(earth.matrixWorld);
        const facingUs = pin.tip.z > 0;
        pin.head.visible = facingUs;
        pin.stem.visible = facingUs;
        if (!facingUs) continue;

        // Work in screen pixels so the heads stay easy to tap at any zoom.
        pin.x = pin.tip.x * radius;
        pin.y = pin.tip.y * radius + size * 2;

        // Fan out the three Dutch pins without moving their tips.
        if (pin.place.id === 'wondr') pin.x -= 26;
        if (pin.place.id === 'de-haar') pin.x += 26;
        if (pin.place.type === 'design') pin.y += 22;
        visible.push(pin);
    }

    return visible;
}

// 3. Move two overlapping heads apart by half the gap each.
function separatePair(a, b, spacing) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= spacing) return;

    const push = (spacing - distance) / 2;
    // If both heads start at the same point, push them left and right.
    const x = distance ? push * dx / distance : push;
    const y = distance ? push * dy / distance : 0;
    a.x += x;
    a.y += y;
    b.x -= x;
    b.y -= y;
}

function spaceHeads(visible, size) {
    const spacing = Math.max(26, size * 2.5);
    // Repeat because moving one head can bring it closer to another.
    for (let pass = 0; pass < 12; pass++) {
        for (const a of visible) {
            for (const b of visible) {
                if (a !== b) separatePair(a, b, spacing);
            }
        }
    }
}

// 4. Convert the screen positions back into Three.js units.
const up = new THREE.Vector3(0, 1, 0);

function positionPin(pin, radius, size, active) {
    const { head, stem, tip } = pin;
    head.position.set(pin.x / radius, pin.y / radius, 1 + 15 / radius);
    head.scale.setScalar(size * (active ? 1.25 : 1) / radius);
    head.material.emissive.setHex(active ? 0x512112 : 0);

    // Centre the needle between the tip and head, then point it at the head.
    const direction = head.position.clone().sub(tip);
    stem.position.copy(tip).lerp(head.position, 0.5);
    stem.scale.set(1.7 / radius, direction.length(), 1.7 / radius);
    stem.quaternion.setFromUnitVectors(up, direction.normalize());
}

// Keep a label clear of other pin heads, especially around Amsterdam.
function showLabel(tooltip, pin, visible, size) {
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
    // Check nearby pins from bottom to top. Move the label up if it overlaps.
    const bottomFirst = visible.slice().sort((a, b) => a.y - b.y);
    for (const other of bottomFirst) {
        const otherY = innerHeight / 2 - other.y;
        const otherX = innerWidth / 2 + other.x;
        if (Math.abs(otherX - centre) > margin + size) continue;
        if (otherY < top - size || otherY > top + tooltip.offsetHeight + size) continue;
        top = otherY - 22 - tooltip.offsetHeight;
    }
    tooltip.style.left = centre + 'px';
    tooltip.style.top = (top < 95 ? y + 22 : top) + 'px';
}

// 5. Connect the pins to the globe and destination list.
export function makePins(scene, earth, canvas, selectPlace) {
    const tooltip = document.querySelector('#pin-label');
    const pins = createPins(scene);
    let hover = null;
    let selected = null;
    let size = 7;

    function update(radius) {
        size = THREE.MathUtils.clamp(radius * 0.033, 7, 12);
        const visible = getVisiblePins(pins, earth, radius, size);
        spaceHeads(visible, size);

        for (const pin of visible) {
            const active = pin.place === selected || pin.place === hover;
            positionPin(pin, radius, size, active);
        }

        // Hover temporarily takes priority over the selected label.
        const labelPin = visible.find(pin => pin.place === (hover || selected));
        if (labelPin) showLabel(tooltip, labelPin, visible, size);
        else tooltip.hidden = true;
    }

    // Pick the nearest visible head, with a little extra room for touch.
    function pick(event) {
        const x = event.clientX - innerWidth / 2;
        const y = innerHeight / 2 - event.clientY;
        let closest = size + 7;
        let result = null;
        for (const pin of pins) {
            if (!pin.head.visible) continue;
            const distance = Math.hypot(x - pin.x, y - pin.y);
            if (distance < closest) {
                closest = distance;
                result = pin.place;
            }
        }
        return result;
    }

    function listen(render) {
        let start = null;

        function showHover(place) {
            canvas.style.cursor = place ? 'pointer' : '';
            if (hover === place) return;
            hover = place;
            render();
        }

        canvas.addEventListener('pointerdown', event => {
            start = event.isPrimary && event.button === 0 ? event : null;
        });

        canvas.addEventListener('pointermove', event => {
            // Moving more than five pixels counts as dragging, not a click.
            if (start) {
                const dx = event.clientX - start.clientX;
                const dy = event.clientY - start.clientY;
                if (Math.hypot(dx, dy) > 5) start = null;
            }
            showHover(event.buttons ? null : pick(event));
        });

        canvas.addEventListener('pointerup', event => {
            if (start && start.pointerId === event.pointerId) {
                const place = pick(event);
                if (place && place === pick(start)) selectPlace(place);
            }
            start = null;
        });

        canvas.addEventListener('pointerleave', () => showHover(null));
    }

    function select(place) {
        selected = place;
        hover = null;
    }

    function highlight(place) {
        hover = place;
    }

    return { update, select, highlight, listen };
}
