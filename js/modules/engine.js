"use strict";

/*==================================================

    PROJECT SHIZ
    A.R.C.S.

    Version 3.7
    engine.js

==================================================*/


/*==================================================
    ENGINE
==================================================*/

var Engine = {
    async start() {
        if (App.isRunning || Ingest.isActive) return;

        if (App.entries.length === 0) {
            Terminal.warn("No entry data found. Please add at least one entry.");
            setSystemMessage("NO DATA");
            Sound.play("error");
            return;
        }

        if (Dominion.active && App.entries.length < 2) { Terminal.warn("DOMINION requires at least two entries."); return; }
        if (!Dominion.active && !TournamentArchive.pool().length) {
            Terminal.warn("DRAW SCOPE IS EMPTY — CLEAR OR CHANGE FILTER");
            setSystemMessage("NO ELIGIBLE ENTRIES");
            Sound.play("error");
            return;
        }
        Dominion.clear();
        App.selectedEntry = null; App.selectedIndex = -1;
        App.isRunning = true;
        Dominion.syncAbort(Dominion.active);
        Queen.resultMode = Dominion.active ? "DOMINION MODE" : Queen.enabled() ? "QUEEN MODE" : "JUSTICE MODE";
        Queen.sync();
        Terminal.system(`SELECTION MODE : ${Queen.resultMode}`);

        DOM.startButton.disabled = true;
        DOM.resetButton.disabled = true;

        resetResultPanel();
        resetCreatorCard();
        closeCreatorPanel();

        try {
            Terminal.system("Start command accepted.");

            await Scene.boot(); await Dominion.waitConfirmation();
            await Scene.auth(); await Dominion.waitConfirmation();
            await Scene.database(); await Dominion.waitConfirmation();
            if (Dominion.active) {
                const outcome=await Dominion.run();
                if(outcome?.transferMode){
                    await Dominion.waitConfirmation();
                    Sound.stopAll();
                    App.isRunning=false;
                    // Reuse the ordinary mode activation/reset path; the
                    // existing candidates and weights are retained.
                    if(!Queen.activateMode(outcome.transferMode))throw new Error("MODE TRANSFER FAILED");
                    return; // No stale DOMINION result or automatic redraw.
                }
            } else await Scene.scan();
            await Dominion.waitConfirmation();
            Dominion.syncAbort(false);
            await Scene.lock();
            await Scene.result();
        } catch (error) {
            if (error.message === "DOMINION_CEASEFIRE") {
                Sound.stopAll(); Dominion.clear(); App.isRunning = false;
                resetSystem(); Terminal.system("PAUSE CONFIRMED — TOURNAMENT TERMINATED");
                return;
            }
            console.error("[A.R.C.S. ENGINE ERROR]", error);
            Terminal.warn(`Engine stopped : ${error.message}`);
            setSystemMessage("ENGINE ERROR");
            Sound.stopAll();
            Dominion.clear();
        } finally {
            App.isRunning = false;
            Queen.sync();

            DOM.startButton.disabled = false;
            DOM.resetButton.disabled = false;

            if (window.Idle) {
                Idle.start();
            }
        }
    }
};

window.Engine = Engine;
