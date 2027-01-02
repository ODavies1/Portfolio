import { gsap } from 'gsap';

// Backward turns run the same paper motion in reverse.
export function turnPage(book, oldPages, newPages, forward, finish) {
    // 1. Identify the stationary pages and the two sides of the moving sheet.
    const before = forward ? oldPages : newPages;
    const after = forward ? newPages : oldPages;
    const single = before.length === 1;
    const width = book.clientWidth / before.length;
    const count = single ? 12 : 20;
    const step = width / count;

    // Leave the two stationary pages underneath the turning sheet.
    book.replaceChildren(...(single ? after : [before[0], after[1]]));
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.inert = true;
    book.append(sheet);

    // 2. Every strip shows a narrow slice of the same front and back pages.
    function surface(page, offset, side) {
        const face = document.createElement('div');
        face.className = 'face ' + side;
        if (page) {
            const copy = page.cloneNode(true);
            copy.style.width = width + 'px';
            copy.style.left = -offset + 'px';
            face.append(copy);
        }
        return face;
    }

    const strips = [];
    for (let i = 0; i < count; i++) {
        const strip = document.createElement('div');
        strip.className = 'strip';
        strip.style.width = step + 1.1 + 'px';
        strip.append(surface(before.at(-1), i * step, 'front'),
            surface(single ? null : after[0], width - (i + 1) * step, 'reverse'));
        sheet.append(strip);
        strips.push(strip);
    }

    // 3. Progress runs from 0 to 1, or 1 to 0 when going back.
    const motion = { t: forward ? 0 : 1 };
    function bend() {
        const rotation = Math.PI * motion.t;
        // Paper is flat at both ends and bends most halfway through.
        const lift = Math.sin(rotation);
        let x = single ? 0 : width;
        let z = 0;
        let y = 0;
        // Start each strip at the end of its neighbour, like a chain of hinges.
        strips.forEach((strip, i) => {
            const distance = (i + 0.5) / count;
            const curl = lift * (distance - 0.5) * 1.65;
            const angle = rotation + curl;
            const slope = -0.22 * lift * distance ** 3;
            strip.style.transform = `
                translate3d(${x}px, ${y}px, ${z}px)
                rotateY(${-angle}rad)
                skewY(${Math.atan(slope)}rad)
            `;
            strip.style.setProperty('--shade', lift * (0.06 + 0.2 * Math.sin(angle)));
            strip.style.setProperty('--shine', lift * Math.max(0, Math.cos(angle * 3)) * 0.26);
            x += step * Math.cos(angle);
            z += step * Math.sin(angle);
            y += step * slope;
        });
        sheet.style.setProperty('--shadow', lift * 0.35);
    }
    // 4. GSAP calls bend on each frame and finish once the page lands.
    bend();
    return gsap.to(motion, {
        t: forward ? 1 : 0, duration: 0.84, ease: 'sine.inOut',
        onUpdate: bend, onComplete: finish
    });
}

