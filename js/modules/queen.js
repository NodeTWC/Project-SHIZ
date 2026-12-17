"use strict";
window.Queen = {
    active: false,
    resultMode: "JUSTICE MODE",
    weight(entry) { return Number.isInteger(entry.weight) && entry.weight >= 1 && entry.weight <= 10 ? entry.weight : 1; },
    enabled() { return !!window.FEATURES.queen && this.active; },
    busy() { return App.isRunning || Ingest.isActive; },
    total(pool = TournamentArchive.pool()) { return pool.reduce((sum,e) => sum + this.weight(e), 0); },
    probability(entry) {
        const pool=TournamentArchive.pool();
        if(!pool.includes(entry))return 0;
        return this.enabled() ? 100 * this.weight(entry) / (this.total(pool) || 1) : Probability.uniform(pool.length);
    },
    pick(random = Math.random()) {
        const pool=TournamentArchive.pool();
        if(!pool.length)return -1;
        if(!this.enabled())return App.entries.indexOf(pool[Math.min(pool.length-1,Math.floor(random*pool.length))]);
        let target = random * this.total(pool);
        for (const e of pool) { target -= this.weight(e); if (target < 0) return App.entries.indexOf(e); }
        return App.entries.indexOf(pool[pool.length-1]);
    },
    sync() {
        document.body.classList.toggle("queen-mode", this.enabled());
        document.getElementById("modeControls").hidden = !window.FEATURES.queen && !window.FEATURES.dominion;
        document.getElementById("queenToggle").hidden = !window.FEATURES.queen;
        document.getElementById("dominionToggle").hidden = !window.FEATURES.dominion;
        document.body.classList.toggle("dominion-mode", Dominion.active);
        Dominion.sync();
        TournamentArchive.sync();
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
    activateMode(mode) {
        if(this.busy()||!["justice","queen","dominion"].includes(mode)||(mode!=="justice"&&!window.FEATURES[mode]))return false;
        resetSystem();
        this.active=mode==="queen";
        Dominion.active=mode==="dominion";
        if(Dominion.active)TournamentArchive.clearFilter(false);
        this.resultMode=mode.toUpperCase()+" MODE";
        this.sync();render();
        const name=this.resultMode;
        Terminal.system(name+" ACTIVATED");
        const banner=document.getElementById("modeAnnouncement");
        Emblems.decorate(banner,mode,name+" ACTIVATED",document.getElementById("modeCaption").textContent);
        banner.classList.remove("announce");void banner.offsetWidth;banner.classList.add("announce");
        return true;
    },
    bind() {
        for(const [id,mode] of [["justiceToggle","justice"],["queenToggle","queen"],["dominionToggle","dominion"]]){
            document.getElementById(id).addEventListener("click",()=>this.activateMode(mode));
        }
        document.getElementById("resetWeights").addEventListener("click", () => {
            if (this.busy() || !this.enabled()) return;
            App.entries.forEach(e => e.weight = 1); saveEntries(); render(); Terminal.system("QUEEN WEIGHTS RESET");
        });
        Dominion.bind();
        TournamentArchive.bind();
        this.sync();
    }
};
