/* ========================================
   STYLESHEETS
======================================== */

import './css/variables.css';
import './css/global.css';
import './css/intro.css';


/* ========================================
   LUCIDE ICONS
======================================== */

import {
    createIcons,
    Plane,
    ArrowRight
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
        Plane,
        ArrowRight
    }
});


/* ========================================
   INITIALISE PORTFOLIO
======================================== */

initIntro();