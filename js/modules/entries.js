"use strict";

/*==================================================

    PROJECT SHIZ
    A.R.C.S.

    Version 3.4.0 Modular Edition

    entries.js

==================================================*/


/*==================================================
    DATABASE
==================================================*/

function addEntry() {
    if (App.isRunning || Ingest.isActive) return;
    const title = DOM.entryInput.value.trim();

    if (!title) {
        Terminal.warn("Empty entry rejected.");
        setSystemMessage("NO DATA");
        Sound.play("error");
        return;
    }

    App.entries.push({
        id: createId(),
        title,
        status: "READY"
    });

    saveEntries();

    DOM.entryInput.value = "";

    render();

    Terminal.database(`Record registered : ${title}`);
    setSystemMessage("ENTRY ADDED");

    Sound.play("add");
}

function removeEntry(id) {
    if (App.isRunning || Ingest.isActive) {
        Terminal.warn("Cannot remove entry during operation.");
        return;
    }

    const entry = App.entries.find(item => item.id === id);

    if (!entry) return;

    App.entries = App.entries.filter(item => item.id !== id);

    if (App.selectedEntry && App.selectedEntry.id === id) {
        App.selectedEntry = null;
        App.selectedIndex = -1;

        resetResultPanel();
        resetCreatorCard();
        closeCreatorPanel();

        setAppState("READY");
        setRingMode("idle");
        setSystemMessage("SYSTEM READY");
    }

    saveEntries();
    render();

    Terminal.database(`Record removed : ${entry.title}`);
    setSystemMessage("ENTRY REMOVED");

    Sound.play("delete");
}

function clearAllEntries() {
    if (App.isRunning || Ingest.isActive) return;

    if (App.entries.length === 0) {
        Terminal.warn("Archive already empty.");
        return;
    }

    if (!confirm("登録データをすべて削除しますか？")) {
        return;
    }

    App.entries = [];

    saveEntries();
    render();
    resetSystem();

    Terminal.database("All records cleared.");

    Sound.play("clear");
}

// Review-only checklist; never modifies entry weights or eligibility.
const CandidateList = {
    checked: new Map(),
    dialog: () => document.getElementById("candidateListDialog"),
    sync() {
        const live = new Map(App.entries.map(e => [e.id, e.title]));
        for (const [id, title] of this.checked) {
            if (!live.has(id) || live.get(id) !== title) this.checked.delete(id);
        }
        if (this.dialog().open) this.render();
    },
    count() {
        document.getElementById("candidateListCount").textContent = `CHECKED ${this.checked.size} / ${App.entries.length}`;
    },
    render() {
        const root = document.getElementById("candidateListItems");
        root.replaceChildren();
        if (!App.entries.length) root.textContent = "登録候補がありません。";
        App.entries.forEach((entry, index) => {
            const row = document.createElement("label");
            const check = document.createElement("input");
            check.type = "checkbox";
            check.checked = this.checked.has(entry.id);
            const number = document.createElement("span");
            number.className = "candidate-number";
            number.textContent = String(index + 1).padStart(2, "0");
            const title = document.createElement("span");
            title.textContent = entry.title;
            row.className = "candidate-item";
            row.classList.toggle("checked", check.checked);
            check.addEventListener("change", () => {
                if (check.checked) this.checked.set(entry.id, entry.title);
                else this.checked.delete(entry.id);
                row.classList.toggle("checked", check.checked);
                this.count();
            });
            row.append(check, number, title);
            root.append(row);
        });
        this.count();
    },
    bind() {
        document.getElementById("candidateListOpen").addEventListener("click", () => {
            if (App.isRunning || Ingest.isActive || this.dialog().open) return;
            this.sync(); this.render(); this.dialog().showModal();
            document.getElementById("candidateListTitle").focus();
        });
        document.getElementById("candidateListClose").addEventListener("click", () => this.dialog().close());
        document.getElementById("candidateListReset").addEventListener("click", () => { this.checked.clear(); this.render(); });
    }
};
