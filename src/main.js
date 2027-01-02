/* ========================================
   STYLESHEETS
======================================== */

import './css/variables.css';
import './css/global.css';
import './css/intro.css';
import './css/globe.css';
import { initGlobe } from './js/globe.js';


/* ========================================
   LUCIDE ICONS
======================================== */

import {
    createIcons,
    ChevronRight, Plus, Minus, LocateFixed, RotateCcw
} from 'lucide';


/* ========================================
   MODULES
======================================== */

import { initIntro } from './js/intro.js';


/* ========================================
   INITIALISE ICONS
======================================== */

createIcons({
    icons: {
        ChevronRight, Plus, Minus, LocateFixed, RotateCcw
    }
});


/* ========================================
   INITIALISE PORTFOLIO
======================================== */

if (new URLSearchParams(location.search).has('atlas')) {
    document.querySelector('#intro').hidden = true;
    document.querySelector('#portfolio').hidden = false;
} else {
    initIntro();
}
initGlobe();