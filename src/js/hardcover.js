import { gsap } from 'gsap';

export function setupCover(place, volume, photo, onOpen) {
    const main = document.querySelector('main');
    const book = document.querySelector('#book');
    const pages = document.querySelector('#pages');
    const inside = document.querySelector('#inside');
    const front = document.querySelector('#front');
    const openButton = document.querySelector('#openBook');
    const closeButton = document.querySelector('#shut');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let animation;

    // 1. Fill in the cover once for this destination.
    const year = place.startDate.slice(0, 4);
    document.querySelector('#volume').textContent = 'Vol. ' + volume;
    document.querySelector('#coverName').textContent = place.name;
    document.querySelector('#origin').textContent = place.country + '  ·  ' + year;
    document.querySelector('#jacketPhoto').src = photo;
    front.setAttribute('aria-label', 'Open journal — ' + place.name);
    book.classList.toggle('long', place.name.length > 13);

    // 2. Restore the controls without changing the current page.
    function finish(open) {
        animation = null;
        main.dataset.state = open ? 'open' : 'closed';
        pages.inert = !open;
        inside.replaceChildren();
        closeButton.hidden = !open;
        closeButton.disabled = false;
        book.style.removeProperty('--progress');
        book.style.removeProperty('--light');

        if (open) onOpen();
        const button = open ? closeButton : openButton;
        button.focus({ preventScroll: true });
    }

    // 3. The same hinge moves both ways. Zero is closed and one is open.
    function move(open) {
        if (animation) return;
        if (!open && pages.inert) return; // A paper page is still turning.
        if (reduced.matches) return finish(open);

        // Copy the left page onto the inside of the moving board.
        if (!book.classList.contains('single')) {
            inside.replaceChildren(pages.firstElementChild.cloneNode(true));
        }
        main.dataset.state = 'moving';
        pages.inert = true;
        closeButton.disabled = true;

        const motion = { progress: open ? 0 : 1 };
        function draw() {
            book.style.setProperty('--progress', motion.progress);
            // The shadow is strongest halfway through the turn.
            book.style.setProperty('--light', Math.sin(motion.progress * Math.PI));
        }

        draw();
        animation = gsap.to(motion, {
            progress: open ? 1 : 0,
            duration: 1.05,
            ease: 'power2.inOut',
            onUpdate: draw,
            onComplete: () => finish(open)
        });
    }

    front.onclick = () => move(true);
    openButton.onclick = front.onclick;
    closeButton.onclick = () => move(false);

    // Finish the hinge before the gallery changes its page layout.
    window.addEventListener('resize', () => {
        if (animation) animation.progress(1);
    });
}
