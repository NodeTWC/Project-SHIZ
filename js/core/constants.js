"use strict";

/*==================================================

    PROJECT SHIZ
    A.R.C.S.

    Version 5.0.1

    constants.js

==================================================*/


/*==================================================
    SYSTEM
==================================================*/

const SYSTEM = {
    project: "PROJECT SHIZ",
    name: "A.R.C.S.",
    fullName: "Advanced Random Control System",
    version: "5.0.1"
};


/*==================================================
    STORAGE
==================================================*/

const WILD_CARD_MAX_STACK = 3;
const WILD_CARD_MAX_SELECTION = 2;
const RESERVE_STACK_MAX = 3;
const RESERVE_CHALLENGE_MAX = 2;

const STORAGE_KEY = "arcs_entries_v1";
const SETTINGS_KEY = "arcs_settings_v1";


/*==================================================
    AUDIO
==================================================*/

const AUDIO = {
    boot: "assets/sounds/boot.mp3",
    auth: "assets/sounds/auth.mp3",
    database: "assets/sounds/database.mp3",
    scanLoop: "assets/sounds/scan-loop.mp3",
    lock: "assets/sounds/lock.mp3",
    result: "assets/sounds/result.mp3",
    add: "assets/sounds/add.mp3",
    delete: "assets/sounds/delete.mp3",
    clear: "assets/sounds/clear.mp3",
    error: "assets/sounds/error.mp3"
};
/*==================================================
    FEATURES
==================================================*/

window.FEATURES = {
//    idle: true
    idle: false,
    probability: true,
    queen: true,
    dominion: true
};
