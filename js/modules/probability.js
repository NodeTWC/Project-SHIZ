"use strict";

/* PROJECT SHIZ / A.R.C.S. v3.8.0 */
window.Probability = Object.freeze({
    uniform(count) {
        return Number.isInteger(count) && count > 0 ? 100 / count : 0;
    },
    format(value) {
        return value > 0 && value < 0.01 ? "<0.01%" : `${value.toFixed(2)}%`;
    }
});
