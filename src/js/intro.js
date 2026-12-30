import gsap from 'gsap';


/* ========================================
   INTRODUCTION INITIALISATION
======================================== */

export function initIntro() {

    const intro = document.querySelector('#intro');
    const airplane = document.querySelector('#airplane');
    const skipButton = document.querySelector('#skip-intro');
    const portfolio = document.querySelector('#portfolio');

    if (!intro || !airplane || !skipButton || !portfolio) {
        return;
    }

    let flightTimeline;
    let introFinished = false;

    const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;


    /* ========================================
       FINISH INTRODUCTION
    ======================================== */

    function finishIntro(immediate = false) {

        if (introFinished) {
            return;
        }

        introFinished = true;

        // Stop the airplane animation.
        flightTimeline?.kill();

        // Reveal the portfolio behind the intro.
        portfolio.hidden = false;

        const moveFocus = intro.contains(
            document.activeElement
        );

        // Fade out the introduction.
        gsap.to(intro, {
            opacity: 0,
            duration: immediate ? 0 : 1.4,
            ease: 'power2.inOut',

            onComplete: () => {

                intro.hidden = true;

                if (moveFocus) {
                    portfolio.focus({
                        preventScroll: true
                    });
                }
            }
        });
    }


    /* ========================================
       SKIP INTRO BUTTON
    ======================================== */

    skipButton.addEventListener('click', () => {
        finishIntro();
    });


    /* ========================================
       REDUCED MOTION PREFERENCE
    ======================================== */

    if (reducedMotion) {
        finishIntro(true);
        return;
    }


    /* ========================================
       AIRPLANE FLIGHT ANIMATION
    ======================================== */

    flightTimeline = gsap.timeline({

        onComplete: () => {
            finishIntro();
        }

    });

    flightTimeline.fromTo(

        airplane,

        {
            x: -airplane.offsetWidth - 50,
            y: 30,
            autoAlpha: 1
        },

        {
            x: window.innerWidth + 50,
            y: -60,
            duration: 5.5,
            delay: 0.8,
            ease: 'none'
        }

    );

}