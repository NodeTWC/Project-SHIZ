"use strict";
window.Queen = {
    active: false,
    resultMode: "JUSTICE MODE",
    weight(entry) { return Number.isInteger(entry.weight) && entry.weight >= 1 && entry.weight <= 10 ? entry.weight : 1; },
    enabled() { return !!window.FEATURES.queen && this.active; },
    busy() { return App.isRunning || Ingest.isActive; },
    total() { return App.entries.reduce((sum,e) => sum + this.weight(e), 0); },
    probability(entry) { return this.enabled() ? 100 * this.weight(entry) / (this.total() || 1) : Probability.uniform(App.entries.length); },
    pick(random = Math.random()) {
        if (!this.enabled()) return Math.floor(random * App.entries.length);
        let target = random * this.total();
        for (let i=0;i<App.entries.length;i++) { target -= this.weight(App.entries[i]); if (target < 0) return i; }
        return App.entries.length - 1;
    },
    sync() {
        document.body.classList.toggle("queen-mode", this.enabled());
        document.getElementById("modeControls").hidden = !window.FEATURES.queen && !window.FEATURES.dominion;
        document.getElementById("queenToggle").hidden = !window.FEATURES.queen;
        document.getElementById("dominionToggle").hidden = !window.FEATURES.dominion;
        document.body.classList.toggle("dominion-mode", Dominion.active);
        Dominion.sync();
        document.getElementById("justiceToggle").setAttribute("aria-pressed", String(!this.enabled() && !Dominion.active));
        document.getElementById("dominionToggle").setAttribute("aria-pressed", String(Dominion.active));
        
        document.getElementById("queenToggle").setAttribute("aria-pressed", String(this.enabled()));
        document.getElementById("resetWeights").hidden = !this.enabled();
        document.getElementById("modeCaption").textContent = Dominion.active ? "頂点に立つのは、ただ一つ。" : this.enabled() ? "運命すらQUEENに従う。" : "ここに運命以外の介入はない。";
        document.querySelectorAll("#modeControls button, .queenWeight").forEach(el => el.disabled = this.busy());
    },
    refresh() {
        document.querySelectorAll(".movieCard").forEach(card => {
            const entry = App.entries.find(e => e.id === card.dataset.id);
            const label = card.querySelector(".movieProbability strong");
            if (entry && label) label.textContent = Probability.format(this.probability(entry));
            const value = card.querySelector(".weightValue");
            if (entry && value) value.textContent = this.weight(entry);
        });
    },
    bind() {
        for (const [id, mode] of [["justiceToggle","justice"],["queenToggle","queen"],["dominionToggle","dominion"]]) {
            document.getElementById(id).addEventListener("click", () => {
                if (this.busy() || (mode !== "justice" && !window.FEATURES[mode])) return;
                resetSystem();
                this.active = mode === "queen";
                Dominion.active = mode === "dominion";
                this.sync(); render();
                const name = mode.toUpperCase() + " MODE";
                Terminal.system(name + " ACTIVATED");
                const banner = document.getElementById("modeAnnouncement");
                Emblems.decorate(banner, mode, name + " ACTIVATED", document.getElementById("modeCaption").textContent);
                banner.classList.remove("announce"); void banner.offsetWidth; banner.classList.add("announce");
            });
        }
        document.getElementById("resetWeights").addEventListener("click", () => {
            if (this.busy() || !this.enabled()) return;
            App.entries.forEach(e => e.weight = 1); saveEntries(); render(); Terminal.system("QUEEN WEIGHTS RESET");
        });
        Dominion.bind();
        this.sync();
    }
};
