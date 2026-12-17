"use strict";

/*==================================================

    PROJECT SHIZ
    A.R.C.S.

    Version 3.4.0 Modular Edition

    renderer.js

==================================================*/


/*==================================================
    STATUS CLASS
==================================================*/

function getStatusClass(status) {
    switch (status) {
        case "CHECKING":
            return "is-checking";

        case "SCANNING":
            return "is-scanning";

        case "TARGET LOCK":
            return "is-locked";

        default:
            return "";
    }
}


/*==================================================
    RENDER
==================================================*/

function render() {
    renderCounters();
    renderEntryCards();
    CandidateList.sync();
    TournamentArchive.sync();
}

function renderCounters() {
    DOM.entryCount.textContent = App.entries.length;
}

function renderEntryCards() {
    DOM.entryCards.innerHTML = "";

    App.entries.forEach((entry, index) => {
        const card = createEntryCard(entry, index);

        DOM.entryCards.appendChild(card);
    });
}

function createEntryCard(entry, index) {
    const card = document.createElement("div");

    card.className = `movieCard ${getStatusClass(entry.status)}${TournamentArchive.excluded(entry)?" archive-excluded":""}`;
    card.dataset.id = entry.id;

    card.innerHTML = `
        <button
            class="delete-entry"
            type="button"
            title="Delete Entry"
            aria-label="Delete Entry"
        >
            ×
        </button>

        <div class="movieTitle">
            ◆ ${escapeHTML(entry.title)}
        </div>

        <div class="movieStatus">
            ID : ${formatId(index)}
            /
            STATUS : ${entry.status}
        </div>

        ${window.FEATURES.probability && !Dominion.active ? `
        <div class="movieProbability">
            <span>PROBABILITY</span>
            <strong>${escapeHTML(Probability.format(Queen.probability(entry)))}</strong>
        </div>` : ""}

        ${Queen.enabled() ? `<label class="weightControl">WEIGHT <input class="queenWeight" type="range" min="1" max="10" step="1" value="${Queen.weight(entry)}" ${Queen.busy() ? "disabled" : ""}><strong class="weightValue">${Queen.weight(entry)}</strong></label>` : ""}
        <div class="movieBar"></div>
    `;

    attachEntryEvents(card, entry);
    const weight = card.querySelector(".queenWeight");
    if (weight) {
        weight.addEventListener("dblclick", e => e.stopPropagation());
        weight.closest("label").addEventListener("dblclick", e => e.stopPropagation());
        weight.addEventListener("input", () => {
            if (Queen.busy() || !Queen.enabled()) { weight.value = Queen.weight(entry); return; }
            entry.weight = Number(weight.value); saveEntries(); Queen.refresh();
        });
    }

    return card;
}

function attachEntryEvents(card, entry) {
    const deleteButton = card.querySelector(".delete-entry");

    deleteButton.addEventListener("click", event => {
        event.stopPropagation();
        removeEntry(entry.id);
    });

    card.addEventListener("dblclick", () => {
        removeEntry(entry.id);
    });
}
