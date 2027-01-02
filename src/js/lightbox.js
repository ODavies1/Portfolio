import { gsap } from 'gsap';

export function setupLightbox(pictures, photoURL) {
    const viewer = document.querySelector('#viewer');
    const image = viewer.querySelector('img');
    const counter = viewer.querySelector('p');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;

    function showPhoto(index) {
        // Loop from the last photograph to the first, and vice versa.
        current = index;
        if (current < 0) current = pictures.length - 1;
        if (current >= pictures.length) current = 0;

        const photo = pictures[current];
        image.src = photoURL(photo);
        image.alt = photo.alt;
        const number = String(current + 1).padStart(2, '0');
        counter.textContent = number + ' / ' + pictures.length;

        if (!viewer.open) viewer.showModal();
        if (!reduced.matches) {
            gsap.fromTo(image, { opacity: 0 }, { opacity: 1, duration: 0.3, overwrite: true });
        }
    }

    function previous() { showPhoto(current - 1); }
    function next() { showPhoto(current + 1); }

    document.querySelector('#older').onclick = previous;
    document.querySelector('#newer').onclick = next;
    document.querySelector('#close').onclick = () => viewer.close();

    // The browser handles Escape and restores focus when the dialog closes.
    viewer.onclose = () => image.removeAttribute('src');
    viewer.onkeydown = event => {
        if (event.key === 'ArrowLeft') previous();
        if (event.key === 'ArrowRight') next();
    };

    return showPhoto;
}
